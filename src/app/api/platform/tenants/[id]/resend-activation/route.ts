import { NextRequest, NextResponse } from 'next/server';
import { platformPrisma } from '@/src/lib/platformPrisma';
import { getCurrentPlatformAdmin } from '@/src/lib/platformAuth';
import { requirePlatformPermission } from '@/src/lib/platformPermissions';
import { validatePlatformCsrf, csrfRejectResponse } from '@/src/lib/platformCsrf';
import { logPlatformAudit } from '@/src/lib/platformAuditService';
import { decryptSecret } from '@/src/lib/platformEncryption';
import {
  generateAdminActivationToken,
  invalidatePreviousAdminActivationTokens,
} from '@/src/lib/adminActivationService';
import { sendAdminActivationEmail } from '@/src/lib/emailService';
import { PrismaClient } from '@prisma/client';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!validatePlatformCsrf(req)) {
    return csrfRejectResponse();
  }

  try {
    const admin = await getCurrentPlatformAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    requirePlatformPermission(admin, 'tenant', 'update');

    const { id } = await params;
    const tenant = await platformPrisma.tenant.findUnique({
      where: { id },
      include: { deployment: true },
    });

    if (!tenant) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });
    }

    if (tenant.status !== 'ACTIVE' || tenant.deployment?.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'INVALID_TENANT_STATE: Cannot resend activation email for a tenant that is not ACTIVE.' },
        { status: 400 }
      );
    }

    if (!tenant.deployment?.dbUrlEncrypted) {
      return NextResponse.json(
        { error: 'DEPLOYMENT_CONNECTION_MISSING: Tenant database connection string is not available.' },
        { status: 400 }
      );
    }

    // Decrypt tenant database connection string
    const tenantDbUrl = decryptSecret(tenant.deployment.dbUrlEncrypted);
    const tenantPrisma = new PrismaClient({
      datasources: { db: { url: tenantDbUrl } },
    });

    let adminUser: { id: string; email: string; name: string; isActive: boolean } | null = null;

    try {
      // Query inactive admin user from tenant database
      const users = await tenantPrisma.user.findMany({
        where: {
          role: { name: 'Admin' },
        },
        select: { id: true, email: true, name: true, isActive: true },
      });

      const inactiveAdmin = users.find((u) => !u.isActive);
      if (inactiveAdmin) {
        adminUser = inactiveAdmin;
      } else if (users.length > 0 && users.every((u) => u.isActive)) {
        return NextResponse.json(
          { error: 'ADMIN_ALREADY_ACTIVE: The administrator for this tenant is already activated.' },
          { status: 400 }
        );
      }
    } finally {
      await tenantPrisma.$disconnect().catch(() => {});
    }

    if (!adminUser) {
      return NextResponse.json(
        { error: 'ADMIN_USER_NOT_FOUND: No unactivated administrator account found for this tenant.' },
        { status: 400 }
      );
    }

    // Invalidate previous unused activation tokens for this administrator
    await invalidatePreviousAdminActivationTokens(adminUser.email);

    // Generate fresh activation token
    const { rawToken } = await generateAdminActivationToken({
      userId: adminUser.id,
      userEmail: adminUser.email,
      tenantId: tenant.id,
    });

    const host = req.headers.get('host') || 'localhost:3000';
    const protocol = req.headers.get('x-forwarded-proto') || 'http';
    const activationUrl = `${protocol}://${host}/activate?token=${encodeURIComponent(rawToken)}`;

    // Dispatch activation email
    const emailRes = await sendAdminActivationEmail({
      to: adminUser.email,
      adminName: adminUser.name,
      companyName: tenant.name,
      activationUrl,
    });

    if (!emailRes.success) {
      return NextResponse.json(
        { error: 'EMAIL_DISPATCH_FAILED: Failed to deliver activation email. Please try again.' },
        { status: 500 }
      );
    }

    await logPlatformAudit({
      platformUserId: admin.id,
      tenantId: id,
      action: 'TENANT_ADMIN_ACTIVATION_RESENT',
      targetResource: 'Tenant',
      targetResourceId: id,
      outcome: 'SUCCESS',
      clientIp: req.headers.get('x-forwarded-for') || '127.0.0.1',
      payload: { adminUserId: adminUser.id, adminEmail: adminUser.email },
    });

    return NextResponse.json({
      success: true,
      message: `Fresh activation link successfully sent to ${adminUser.email}.`,
      tenantId: tenant.id,
      adminEmail: adminUser.email,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Failed to resend activation link' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { platformPrisma } from '@/src/lib/platformPrisma';
import { validateAndConsumeProofToken } from '@/src/lib/publicRegistrationService';
import { provisionTenant } from '@/src/lib/tenantProvisioner';
import { logPlatformAudit } from '@/src/lib/platformAuditService';
import { sendAdminActivationEmail } from '@/src/lib/emailService';

export async function POST(req: NextRequest) {
  const clientIp = req.headers.get('x-forwarded-for') || '127.0.0.1';

  try {
    const body = await req.json().catch(() => ({}));
    const {
      adminName,
      adminEmail,
      proofToken,
      companyName,
      tradingName,
      country,
      address,
      operatingMode = 'combined',
      planCode = 'starter-trial',
    } = body;

    if (!adminEmail || !adminName || !companyName) {
      return NextResponse.json({ error: 'Administrator name, email, and company name are required' }, { status: 400 });
    }

    // 1. Enforce single-use verified email proof token
    const isValidProof = await validateAndConsumeProofToken(adminEmail, proofToken);
    if (!proofToken || !isValidProof) {
      return NextResponse.json(
        { error: 'UNVERIFIED_EMAIL: Email verification proof is invalid, expired, or already redeemed. Please verify your email via OTP.' },
        { status: 400 }
      );
    }

    // 2. Generate slug and check unique constraint
    let slug = companyName.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!slug) slug = `org-${Date.now()}`;

    const existingSlug = await platformPrisma.tenant.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    // 3. Create Tenant & Subscription in Platform DB
    const tenant = await platformPrisma.tenant.create({
      data: {
        slug,
        name: companyName.trim(),
        status: 'REGISTERED',
      },
    });

    // Attach trial plan
    const plan = await platformPrisma.subscriptionPlan.findFirst({
      where: { isActive: true },
    });

    if (plan) {
      const now = new Date();
      const periodEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      await platformPrisma.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: plan.id,
          status: 'TRIAL',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      });
    }

    await logPlatformAudit({
      tenantId: tenant.id,
      action: 'PUBLIC_SELF_SERVICE_REGISTRATION_SUBMITTED',
      targetResource: 'Tenant',
      targetResourceId: tenant.id,
      outcome: 'SUCCESS',
      clientIp,
      payload: { slug, companyName, operatingMode, adminEmail },
    });

    // 4. Provision Tenant Database via Tenant Provisioning Engine
    const provisionResult = await provisionTenant({
      tenantId: tenant.id,
      mode: operatingMode,
      adminEmail,
      adminName,
      clientIp,
    });

    const host = req.headers.get('host') || 'localhost:3000';
    const protocol = req.headers.get('x-forwarded-proto') || 'http';
    const rawToken = provisionResult.rawActivationToken;

    // Full activation URL containing token parameter (passed EXCLUSIVELY to email delivery service)
    const emailActivationUrl = rawToken
      ? `${protocol}://${host}/activate?token=${encodeURIComponent(rawToken)}`
      : `${protocol}://${host}/activate`;

    // Send activation email containing complete activation URL with token parameter
    await sendAdminActivationEmail({
      to: adminEmail,
      adminName,
      companyName,
      activationUrl: emailActivationUrl,
    });

    // Clean public base activation URL without token parameter for browser response JSON
    const publicActivationUrl = `${protocol}://${host}/activate`;

    // Return public response without leaking raw activation tokens or ?token= parameters in response JSON
    return NextResponse.json({
      success: true,
      tenantId: tenant.id,
      slug: tenant.slug,
      status: provisionResult.status,
      operatingMode: provisionResult.operatingMode,
      activationUrl: publicActivationUrl,
      message: 'Self-service registration and tenant database provisioning completed successfully.',
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Registration failed' }, { status: 400 });
  }
}

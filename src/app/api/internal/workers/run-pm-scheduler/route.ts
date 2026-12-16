import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/src/lib/prisma';
import { processDueMaintenancePlans } from '@/src/lib/services/preventiveSchedulerService';
import { withSecurityContext } from '@/src/lib/services/securityContextService';
import { AuthenticatedUser } from '@/src/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const workerSecret = process.env.WORKER_SECRET;
    if (!workerSecret || workerSecret.length < 32) {
      return NextResponse.json({ error: 'Unauthorized: Worker secret is not configured in production environment.' }, { status: 401 });
    }

    const authHeader = req.headers.get('x-worker-secret') || req.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;

    if (!token || token !== workerSecret) {
      return NextResponse.json({ error: 'Unauthorized: Invalid or missing worker secret.' }, { status: 401 });
    }

    // Fetch an admin/system staff user to execute scheduler context
    const systemUser = await prisma.user.findFirst({
      where: { deletedAt: null, role: { name: { in: ['Admin', 'Manager', 'Platform Admin'] } } },
      include: { role: true, branch: true },
    });

    if (!systemUser) {
      return NextResponse.json({ error: 'SCHEDULER_ERROR: No authorized system user found for tenant context.' }, { status: 500 });
    }

    const authenticatedUser: AuthenticatedUser = {
      id: systemUser.id,
      name: systemUser.name,
      email: systemUser.email,
      roleId: systemUser.roleId,
      role: {
        id: systemUser.role.id,
        name: systemUser.role.name,
      },
      branchId: systemUser.branchId,
      branch: { id: systemUser.branch.id, name: systemUser.branch.name, code: systemUser.branch.code, type: systemUser.branch.type, path: systemUser.branch.path },
      departmentId: systemUser.departmentId,
      accessScope: 'Company',
      isActive: true,
      locale: 'en-GH',
    };

    const generatedWorkOrders = await withSecurityContext(
      {
        userId: authenticatedUser.id,
        branchId: authenticatedUser.branchId,
        branchPath: authenticatedUser.branch.path ?? '/',
        departmentId: authenticatedUser.departmentId ?? null,
        accessScope: 'Company',
        realm: 'STAFF',
      },
      async (tx) => {
        return await processDueMaintenancePlans(authenticatedUser, tx, new Date());
      }
    );

    return NextResponse.json({
      success: true,
      processedAt: new Date().toISOString(),
      generatedWorkOrdersCount: generatedWorkOrders.length,
      generatedWorkOrders: generatedWorkOrders.map((wo: any) => ({ id: wo.id, workOrderNumber: wo.workOrderNumber, maintenancePlanId: wo.maintenancePlanId })),
    }, { status: 200 });
  } catch (err: any) {
    console.error('Failed to run PM scheduler worker:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return NextResponse.json({ error: 'Method Not Allowed. Use POST with valid x-worker-secret.' }, { status: 405 });
}

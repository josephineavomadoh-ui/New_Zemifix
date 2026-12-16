import { NextRequest, NextResponse } from 'next/server';
import { getCurrentPlatformAdmin } from '@/src/lib/platformAuth';
import { requirePlatformPermission } from '@/src/lib/platformPermissions';
import { validatePlatformCsrf, csrfRejectResponse } from '@/src/lib/platformCsrf';
import { provisionTenant } from '@/src/lib/tenantProvisioner';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await validatePlatformCsrf(req))) {
    return csrfRejectResponse();
  }

  try {
    const admin = await getCurrentPlatformAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    requirePlatformPermission(admin, 'tenant', 'create');

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const clientIp = req.headers.get('x-forwarded-for') || '127.0.0.1';

    const result = await provisionTenant({
      tenantId: id,
      mode: body.mode ?? 'combined',
      adminEmail: body.adminEmail,
      adminName: body.adminName,
      adminPassword: body.adminPassword,
      clientIp,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    const status = err.message?.startsWith('FORBIDDEN:') ? 403 : 400;
    return NextResponse.json({ error: err.message ?? 'Provisioning failed' }, { status });
  }
}

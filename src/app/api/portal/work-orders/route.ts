import { NextRequest, NextResponse } from 'next/server';
import { getCurrentPortalContact } from '@/src/lib/portalAuth';
import { getPortalWorkOrders } from '@/src/lib/services/portalService';
import { verifyOperatingMode } from '@/src/lib/authWrapper';
import { prisma } from '@/src/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    await verifyOperatingMode(prisma as any, 'contractor');
    const contact = await getCurrentPortalContact(req);
    if (!contact) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const workOrders = await getPortalWorkOrders(contact);
    return NextResponse.json({ workOrders, count: workOrders.length });
  } catch (err: any) {
    const status = err.message?.startsWith('FORBIDDEN:') ? 403 : 500;
    return NextResponse.json({ error: err.message ?? 'Failed to fetch customer work orders' }, { status });
  }
}

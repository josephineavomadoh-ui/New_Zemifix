import { NextRequest, NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { batchAssignWorkOrders } from '@/src/lib/services/workOrderService';

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'work_order', action: 'update' },
  async (req, { user, tx }) => {
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });
    }

    const body = await req.json();
    const { workOrderIds, assignedUserId, notes } = body ?? {};

    if (!workOrderIds || !Array.isArray(workOrderIds) || workOrderIds.length === 0) {
      return NextResponse.json({ error: 'At least one work order ID is required' }, { status: 400 });
    }

    if (!assignedUserId) {
      return NextResponse.json({ error: 'Target technician assignedUserId is required' }, { status: 400 });
    }

    const result = await batchAssignWorkOrders(
      user,
      { workOrderIds, assignedUserId, notes },
      tx
    );

    return NextResponse.json({ success: true, ...result });
  }
);

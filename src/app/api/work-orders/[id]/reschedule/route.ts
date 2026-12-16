import { NextRequest, NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { rescheduleWorkOrder } from '@/src/lib/services/workOrderService';

export const PATCH = withApiSecurity(
  { realm: 'STAFF', resource: 'work_order', action: 'update' },
  async (req, { user, tx, params }) => {
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });
    }

    const { id } = params ?? {};
    if (!id) {
      return NextResponse.json({ error: 'Work order ID required' }, { status: 400 });
    }

    const body = await req.json();
    const { plannedStart, plannedEnd, estimatedHours, assignedUserId, notes } = body ?? {};

    const updated = await rescheduleWorkOrder(
      user,
      {
        workOrderId: id,
        plannedStart: plannedStart ? new Date(plannedStart) : undefined,
        plannedEnd: plannedEnd ? new Date(plannedEnd) : undefined,
        estimatedHours: estimatedHours !== undefined ? Number(estimatedHours) : undefined,
        assignedUserId: assignedUserId !== undefined ? assignedUserId : undefined,
        notes,
      },
      tx
    );

    return NextResponse.json({ success: true, workOrder: updated });
  }
);

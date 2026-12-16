import { NextRequest, NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { createWorkOrder } from '@/src/lib/services/workOrderService';

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'work_order', action: 'create' },
  async (req, { user, tx, params }) => {
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });
    }

    const { id } = params ?? {};
    if (!id) {
      return NextResponse.json({ error: 'Maintenance plan ID required' }, { status: 400 });
    }

    const plan = await tx.maintenancePlan.findUnique({
      where: { id, deletedAt: null },
      include: { asset: true },
    });

    if (!plan) {
      return NextResponse.json({ error: 'Maintenance plan not found' }, { status: 404 });
    }

    const now = new Date();
    const plannedStart = now;
    const plannedEnd = new Date(now.getTime() + (Number(plan.estimatedHours) || 2) * 60 * 60 * 1000);

    const newWo = await createWorkOrder(
      user,
      {
        title: `${plan.code}: ${plan.name}`,
        description: plan.description ?? `Generated preventive maintenance work order from plan ${plan.code}.`,
        type: 'PREVENTIVE',
        priority: plan.isOverdue ? 'HIGH' : 'MEDIUM',
        assetId: plan.assetId,
        branchId: plan.branchId,
        plannedStart,
        plannedEnd,
        estimatedHours: Number(plan.estimatedHours) || 2,
        maintenancePlanId: plan.id,
      },
      tx
    );

    // Update lastCompleted and nextDue on plan
    await tx.maintenancePlan.update({
      where: { id: plan.id },
      data: {
        lastCompleted: now,
        isOverdue: false,
      },
    });

    return NextResponse.json({ success: true, workOrder: newWo }, { status: 201 });
  }
);

import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../auth';
import { createWorkOrder } from './workOrderService';

/**
 * Calculates the next due date based on frequency string and current due date.
 * Handles catch-up for overdue plans so nextDue rolls forward beyond current time if needed.
 */
export function calculateNextDueDate(currentDue: Date, frequency: string, catchUp: boolean = true): Date {
  let d = new Date(currentDue.getTime());
  const freqLower = frequency.toLowerCase();
  const now = new Date();

  const addInterval = (date: Date) => {
    const res = new Date(date.getTime());
    if (freqLower.includes('day') || freqLower.includes('daily')) {
      res.setDate(res.getDate() + 1);
    } else if (freqLower.includes('bi-weekly') || freqLower.includes('2 weeks') || freqLower.includes('every 2 weeks')) {
      res.setDate(res.getDate() + 14);
    } else if (freqLower.includes('week') || freqLower.includes('weekly')) {
      res.setDate(res.getDate() + 7);
    } else if (freqLower.includes('month')) {
      const match = freqLower.match(/(\d+)\s*month/);
      const monthsToAdd = match ? parseInt(match[1], 10) : 1;
      res.setMonth(res.getMonth() + monthsToAdd);
    } else if (freqLower.includes('year') || freqLower.includes('annual')) {
      res.setFullYear(res.getFullYear() + 1);
    } else {
      res.setDate(res.getDate() + 30);
    }
    return res;
  };

  d = addInterval(d);

  // If catchUp is enabled and the calculated nextDue is still in the past, roll forward until future
  if (catchUp) {
    let safetyCounter = 0;
    while (d <= now && safetyCounter < 100) {
      d = addInterval(d);
      safetyCounter++;
    }
  }

  return d;
}

/**
 * Processes due preventive maintenance plans and generates work orders with row-level locking and duplicate prevention.
 */
export async function processDueMaintenancePlans(
  user: AuthenticatedUser,
  tx: Prisma.TransactionClient,
  targetDate: Date = new Date()
) {
  const duePlans = await tx.maintenancePlan.findMany({
    where: {
      deletedAt: null,
      status: 'ACTIVE',
      nextDue: { lte: targetDate },
    },
    include: { asset: true },
  });

  const generatedWorkOrders: any[] = [];

  for (const plan of duePlans) {
    // Concurrency Safety & Duplicate Prevention: Lock the maintenance plan row FOR UPDATE
    await tx.$executeRawUnsafe(
      `SELECT id FROM "maintenance_plans" WHERE id = '${plan.id}'::uuid FOR UPDATE`
    );

    // Re-verify active open work order under lock
    const activeWo = await tx.workOrder.findFirst({
      where: {
        maintenancePlanId: plan.id,
        deletedAt: null,
        status: { in: ['OPEN', 'IN_PROGRESS', 'ON_HOLD'] },
      },
    });

    if (activeWo) {
      // Skip generation to prevent duplicate work orders for the same active occurrence
      continue;
    }

    const plannedStart = targetDate;
    const plannedEnd = new Date(targetDate.getTime() + (Number(plan.estimatedHours) || 2) * 60 * 60 * 1000);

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

    // Update plan lastCompleted and mark overdue status
    await tx.maintenancePlan.update({
      where: { id: plan.id },
      data: {
        lastCompleted: targetDate,
        isOverdue: false,
      },
    });

    generatedWorkOrders.push(newWo);
  }

  return generatedWorkOrders;
}

/**
 * Automatically advances the nextDue date on a maintenance plan upon successful work order completion.
 */
export async function advancePmPlanOnCompletion(
  workOrderId: string,
  tx: Prisma.TransactionClient
) {
  const wo = await tx.workOrder.findUnique({
    where: { id: workOrderId },
    include: { maintenancePlan: true },
  });

  if (!wo || !wo.maintenancePlanId || !wo.maintenancePlan) {
    return null;
  }

  const plan = wo.maintenancePlan;

  // Calculate next due date with catch-up
  const nextDue = calculateNextDueDate(new Date(plan.nextDue), plan.frequency, true);

  const updatedPlan = await tx.maintenancePlan.update({
    where: { id: plan.id },
    data: {
      nextDue,
      lastCompleted: new Date(),
      isOverdue: false,
    },
  });

  return updatedPlan;
}

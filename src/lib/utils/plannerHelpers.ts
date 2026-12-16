import type {
  MaintenanceRequestItem,
  PreventivePlan,
  PriorityLevel,
  ScheduleConflict,
  TechnicianAvailability,
  TechnicianProfile,
  WorkOrderItem,
  WorkOrderStatus,
  MaintenanceType,
  PartsStatus,
} from '@/src/types/planner';

/**
 * Returns today's ISO date string (YYYY-MM-DD) based on current client/server date.
 */
export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Unscheduled';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeRange(startHour: number | null, durationHours: number): string {
  if (startHour === null) return 'Time TBD';
  const startWhole = Math.floor(startHour);
  const startMins = Math.round((startHour - startWhole) * 60);
  const endTotal = startHour + durationHours;
  const endWhole = Math.floor(endTotal);
  const endMins = Math.round((endTotal - endWhole) * 60);
  const fmt = (h: number, m: number) =>
    `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return `${fmt(startWhole, startMins)}–${fmt(endWhole, endMins)}`;
}

export function getSlaDeltaText(
  requiredDate: string,
  today: string = getTodayIsoDate()
): {
  text: string;
  tone: 'overdue' | 'soon' | 'normal';
} {
  const reqMs = new Date(`${requiredDate}T00:00:00`).getTime();
  const todayMs = new Date(`${today}T00:00:00`).getTime();
  const diffDays = Math.round((reqMs - todayMs) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      text: `${Math.abs(diffDays)}d overdue`,
      tone: 'overdue',
    };
  }
  if (diffDays === 0) {
    return { text: 'Due today', tone: 'soon' };
  }
  if (diffDays <= 2) {
    return { text: `Due in ${diffDays}d`, tone: 'soon' };
  }
  return { text: `In ${diffDays}d`, tone: 'normal' };
}

export function detectScheduleConflicts(
  workOrders: WorkOrderItem[],
  technicians: TechnicianProfile[]
): ScheduleConflict[] {
  const techMap = new Map(technicians.map((t) => [t.id, t]));
  const scheduled = workOrders.filter(
    (wo) =>
      wo.assignedTechId &&
      wo.scheduledDate &&
      wo.startHour !== null &&
      wo.status !== 'COMPLETED'
  );

  const conflicts: ScheduleConflict[] = [];
  for (let i = 0; i < scheduled.length; i++) {
    for (let j = i + 1; j < scheduled.length; j++) {
      const a = scheduled[i];
      const b = scheduled[j];
      if (a.assignedTechId !== b.assignedTechId || a.scheduledDate !== b.scheduledDate) {
        continue;
      }
      const aStart = a.startHour!;
      const aEnd = aStart + a.durationHours;
      const bStart = b.startHour!;
      const bEnd = bStart + b.durationHours;
      if (aStart < bEnd && bStart < aEnd) {
        const overlapStart = Math.max(aStart, bStart);
        const overlapEnd = Math.min(aEnd, bEnd);
        const tech = techMap.get(a.assignedTechId!);
        conflicts.push({
          id: `${a.id}-${b.id}`,
          technicianId: a.assignedTechId!,
          technicianName: tech?.name ?? 'Assigned Technician',
          date: a.scheduledDate!,
          woA: a,
          woB: b,
          overlapWindow: formatTimeRange(overlapStart, overlapEnd - overlapStart),
        });
      }
    }
  }
  return conflicts;
}

export function getTechnicianMetrics(
  tech: TechnicianProfile,
  workOrders: WorkOrderItem[],
  today: string = getTodayIsoDate()
) {
  const assigned = workOrders.filter(
    (wo) => wo.assignedTechId === tech.id && wo.status !== 'COMPLETED'
  );
  const todayJobs = assigned.filter((wo) => wo.scheduledDate === today);
  const todayHours = todayJobs.reduce((sum, wo) => sum + wo.durationHours, 0);
  const utilizationPct = tech.onShift
    ? Math.min(Math.round((todayHours / tech.shiftCapacityHours) * 100), 140)
    : 0;

  let availability: TechnicianAvailability = 'AVAILABLE';
  if (!tech.onShift) {
    availability = 'OFF_SHIFT';
  } else if (todayHours > tech.shiftCapacityHours || assigned.length >= 5) {
    availability = 'OVERLOADED';
  } else if (utilizationPct >= 80 || assigned.length >= 3) {
    availability = 'NEAR_CAPACITY';
  } else if (utilizationPct >= 35 || assigned.length >= 1) {
    availability = 'MODERATE';
  } else {
    availability = 'AVAILABLE';
  }

  return {
    activeCount: assigned.length,
    todayCount: todayJobs.length,
    todayHours,
    utilizationPct,
    availability,
    assignedWorkOrders: assigned,
  };
}

export function exportDispatchCsv(workOrders: WorkOrderItem[], branchLabel: string) {
  const headers = [
    'WO Number',
    'Title',
    'Type',
    'Priority',
    'Status',
    'Asset',
    'Asset Tag',
    'Branch',
    'Required Date',
    'Scheduled Date',
    'Parts Status',
  ];
  const rows = workOrders.map((wo) => [
    wo.number,
    `"${wo.title.replace(/"/g, '""')}"`,
    wo.type,
    wo.priority,
    wo.status,
    `"${wo.assetName.replace(/"/g, '""')}"`,
    wo.assetTag,
    `"${wo.branchName.replace(/"/g, '""')}"`,
    wo.requiredDate,
    wo.scheduledDate ?? 'Unscheduled',
    wo.partsStatus,
  ]);
  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `zemifix-planner-schedule-${branchLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/* API Data Adapters (Converts actual ZemiFix API json payloads -> Planner UI)  */
/* -------------------------------------------------------------------------- */

export function mapWorkOrderToItem(wo: any): WorkOrderItem {
  const pEnd = wo.plannedEnd ? new Date(wo.plannedEnd) : null;
  const pStart = wo.plannedStart ? new Date(wo.plannedStart) : null;
  const today = getTodayIsoDate();

  const reqDate = pEnd && !Number.isNaN(pEnd.getTime())
    ? pEnd.toISOString().slice(0, 10)
    : today;

  const schedDate = pStart && !Number.isNaN(pStart.getTime())
    ? pStart.toISOString().slice(0, 10)
    : null;

  const startHr = pStart && !Number.isNaN(pStart.getTime())
    ? pStart.getHours() + pStart.getMinutes() / 60
    : null;

  let duration = wo.estimatedHours ? Number(wo.estimatedHours) : 2;
  if (!wo.estimatedHours && pStart && pEnd && !Number.isNaN(pStart.getTime()) && !Number.isNaN(pEnd.getTime())) {
    duration = Math.max(0.5, (pEnd.getTime() - pStart.getTime()) / (1000 * 60 * 60));
  }

  return {
    id: wo.id,
    number: wo.workOrderNumber ?? wo.number ?? `WO-${wo.id.slice(0, 6)}`,
    title: wo.title ?? 'Untitled Work Order',
    description: wo.description ?? '',
    priority: (wo.priority ?? 'MEDIUM') as PriorityLevel,
    status: (wo.status ?? 'OPEN') as WorkOrderStatus,
    type: (wo.type ?? 'CORRECTIVE') as MaintenanceType,
    assetName: wo.asset?.name ?? 'General Facility Asset',
    assetTag: wo.asset?.assetTag ?? 'AST-GEN',
    location: wo.location?.name ?? 'Main Plant',
    branchId: wo.branchId ?? wo.branch?.id ?? 'br-hq',
    branchName: wo.branch?.name ?? 'Main Branch',
    requiredDate: reqDate,
    scheduledDate: schedDate,
    startHour: startHr,
    durationHours: Math.round(duration * 10) / 10,
    assignedTechId: wo.assignedUserId ?? wo.assignedUser?.id ?? null,
    partsStatus: (wo.partsStatus ?? (wo.parts?.length ? 'IN_STOCK' : 'NOT_REQUIRED')) as PartsStatus,
    partsSummary: wo.partsSummary ?? (wo.parts?.length ? `${wo.parts.length} part(s) cataloged` : 'Standard store stock check'),
    estimatedCostGhs: wo.estimatedCost ? Number(wo.estimatedCost) : 1200,
    pmPlanCode: wo.maintenancePlan?.code,
    sourceRequestRef: wo.sourceWorkRequests?.[0]?.requestNumber,
    customerId: wo.customerId ?? wo.customer?.id ?? undefined,
    customerName: wo.customer?.name ?? undefined,
    customerCode: wo.customer?.customerNumber ?? undefined,
    siteId: wo.siteId ?? wo.site?.id ?? undefined,
    siteName: wo.site?.name ?? undefined,
    contractId: wo.contractId ?? wo.contract?.id ?? undefined,
    contractNumber: wo.contract?.contractNumber ?? undefined,
    slaPolicyId: wo.slaPolicyId ?? wo.slaPolicy?.id ?? undefined,
    slaPolicyName: wo.slaPolicy?.name ?? undefined,
    slaResponseTargetMinutes: wo.slaResponseTargetMinutes ? Number(wo.slaResponseTargetMinutes) : undefined,
    slaResolutionTargetMinutes: wo.slaResolutionTargetMinutes ? Number(wo.slaResolutionTargetMinutes) : undefined,
  };
}

export function mapTechnicianToProfile(tech: any): TechnicianProfile {
  const name = tech.name ?? 'Field Technician';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'TECH';

  return {
    id: tech.id,
    name,
    initials,
    email: tech.email ?? '',
    trade: tech.role ?? tech.trade ?? 'Maintenance Technician',
    branchId: tech.branchId ?? 'br-hq',
    branchName: tech.branchName ?? 'Main Branch',
    shiftWindow: tech.shiftWindow ?? '07:00 – 16:00',
    shiftCapacityHours: tech.shiftCapacityHours ?? 8,
    weeklyCapacityHours: tech.weeklyCapacityHours ?? 40,
    weeklyBookedHours: tech.weeklyBookedHours ?? (tech.activeWorkOrdersCount ? tech.activeWorkOrdersCount * 3 : 16),
    onShift: tech.onShift ?? true,
    certifications: tech.certifications ?? ['General Maintenance', 'Safety Protocol'],
    phone: tech.phone ?? '+233 24 000 0000',
  };
}

export function mapPmPlanToPreventivePlan(plan: any): PreventivePlan {
  const nextDueDate = plan.nextDue ? new Date(plan.nextDue).toISOString().slice(0, 10) : getTodayIsoDate();
  const lastCompDate = plan.lastCompleted ? new Date(plan.lastCompleted).toISOString().slice(0, 10) : getTodayIsoDate();

  let complianceStatus: 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE' = 'ON_TRACK';
  if (plan.isOverdue) {
    complianceStatus = 'OVERDUE';
  } else {
    const diff = (new Date(`${nextDueDate}T00:00:00`).getTime() - new Date(`${getTodayIsoDate()}T00:00:00`).getTime()) / (1000 * 60 * 60 * 24);
    if (diff < 0) complianceStatus = 'OVERDUE';
    else if (diff <= 7) complianceStatus = 'DUE_SOON';
  }

  return {
    id: plan.id,
    code: plan.code ?? `PM-${plan.id.slice(0, 4)}`,
    title: plan.name ?? plan.title ?? 'Preventive Maintenance Plan',
    assetName: plan.asset?.name ?? 'Equipment Asset',
    assetTag: plan.asset?.assetTag ?? 'AST-PM',
    branchId: plan.branchId ?? 'br-hq',
    branchName: plan.branch?.name ?? 'Main Branch',
    frequency: plan.frequency ?? 'Monthly',
    lastServicedDate: lastCompDate,
    nextServicingDate: nextDueDate,
    assignedTechId: plan.assignedTeam ?? 'tech-lead',
    complianceStatus,
    complianceRate: plan.compliancePercent ?? 95,
    estimatedHours: plan.estimatedHours ? Number(plan.estimatedHours) : 2.5,
    checklist: Array.isArray(plan.checklist) ? plan.checklist : ['Perform standard PM inspection checklist'],
  };
}

export function mapRequestToMaintenanceRequestItem(req: any): MaintenanceRequestItem {
  const statusMap: Record<string, 'SUBMITTED' | 'UNDER_REVIEW' | 'CONVERTED' | 'DEFERRED'> = {
    SUBMITTED: 'SUBMITTED',
    UNDER_REVIEW: 'UNDER_REVIEW',
    CONVERTED: 'CONVERTED',
    REJECTED: 'DEFERRED',
  };

  return {
    id: req.id,
    reference: req.requestNumber ?? req.reference ?? `REQ-${req.id.slice(0, 6)}`,
    description: req.description ?? req.title ?? 'Maintenance Fault Report',
    location: req.location?.name ?? req.location ?? 'Facility Main Area',
    assetName: req.asset?.name ?? 'General Asset',
    assetTag: req.asset?.assetTag ?? 'AST-REQ',
    branchId: req.branchId ?? 'br-hq',
    branchName: req.branch?.name ?? 'Main Branch',
    priority: (req.priority ?? 'MEDIUM') as PriorityLevel,
    submittedAt: req.createdAt ?? new Date().toISOString(),
    submittedBy: req.requesterUser?.name ?? req.submittedBy ?? 'Facility Staff',
    source: req.source ?? 'Staff Portal',
    reviewStatus: statusMap[req.status] ?? 'SUBMITTED',
    convertedWoNumber: req.convertedWorkOrder?.workOrderNumber,
    triageNotes: req.rejectionReason,
  };
}

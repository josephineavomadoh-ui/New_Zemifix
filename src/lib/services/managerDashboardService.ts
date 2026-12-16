import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { type AuthenticatedUser, hasPermission } from '../auth';
import { getScopedAssetFilter } from './assetService';
import { getScopedWorkOrderFilter } from './workOrderService';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ManagerWorkOrderSummary {
  total: number;
  open: number;
  assigned: number;
  inProgress: number;
  onHold: number;
  completed: number;
  overdue: number;
  pendingRequests: number;
  criticalOpen: number;
  unassigned: number;
}

export interface TechnicianWorkload {
  userId: string;
  name: string;
  assignedCount: number;
  inProgressCount: number;
  completedCount: number;
  overdueCount: number;
}

export interface PendingApprovalItem {
  id: string;
  targetId: string;
  entityId: string;
  entityType: string;
  requestAmount: string;
  currentStepOrder: number;
  totalSteps: number;
  createdAt: string;
  makerName: string;
  stepName: string;
}

export interface OperationalAlert {
  id: string;
  type: 'overdue' | 'critical' | 'unassigned' | 'pending_request';
  workOrderNumber: string;
  title: string;
  priority: string;
  status: string;
  assetName?: string;
  locationName?: string;
  customerName?: string;
  customerSiteName?: string;
  contractNumber?: string;
  plannedEnd?: string;
  createdAt: string;
  href: string;
}

export interface PreventiveMaintenanceSummary {
  total: number;
  active: number;
  overdueCount: number;
  dueSoonCount: number;
}

export interface AssetConditionSummary {
  total: number;
  down: number;
  inMaintenance: number;
}

export interface BacklogAgeingSummary {
  days0_7: number;
  days8_14: number;
  days15_30: number;
  days31_60: number;
  over60: number;
}

export interface SlaPerformanceSummary {
  totalTracked: number;
  activeBreaches: number;
  complianceRate: number;
}

export interface RecentActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: 'work_order' | 'request' | 'asset' | 'approval';
  referenceNumber: string;
}

export interface OperatingModeMeta {
  facility: boolean;
  contractor: boolean;
  activeMode: 'facility' | 'contractor' | 'combined';
}

export interface CustomerWorkloadDistributionItem {
  customerId: string;
  customerName: string;
  customerNumber: string;
  activeCount: number;
  overdueCount: number;
  completedCount: number;
}

export interface ExpiringContractItem {
  id: string;
  contractNumber: string;
  title: string;
  customerName: string;
  endDate: string;
  daysRemaining: number;
}

export interface ContractorSummaryMetrics {
  activeCustomersCount: number;
  activeContractsCount: number;
  expiringContractsCount: number;
  activeContractorWosCount: number;
  overdueContractorWosCount: number;
  pendingCustomerQuotesCount: number | null;
  outstandingReceivables: string | null;
  overdueReceivables: string | null;
  totalPaidRevenue: string | null;
}

export interface ManagerDashboardMetrics {
  source: 'database';
  operatingMode: OperatingModeMeta;
  summary: ManagerWorkOrderSummary;
  workOrders: ManagerWorkOrderSummary;
  technicians: TechnicianWorkload[];
  technicianWorkload: TechnicianWorkload[];
  pendingApprovals: PendingApprovalItem[];
  alerts: OperationalAlert[];
  operationalAlerts: OperationalAlert[];
  pmSummary: PreventiveMaintenanceSummary;
  maintenancePlans: PreventiveMaintenanceSummary;
  assetSummary: AssetConditionSummary;
  backlogAgeing: BacklogAgeingSummary;
  slaMetrics: SlaPerformanceSummary;
  recentActivity: RecentActivityItem[];
  contractorSummary?: ContractorSummaryMetrics;
  customerWorkloadDistribution?: CustomerWorkloadDistributionItem[];
  expiringContractsList?: ExpiringContractItem[];
}

// ─── Helper Functions ───────────────────────────────────────────────────────

async function isApprovalInUserScope(
  approval: any,
  user: AuthenticatedUser,
  db: Prisma.TransactionClient,
): Promise<boolean> {
  const type = approval.entityType as string;
  let targetId: string | undefined = approval.entityId;
  if (!targetId) return false;

  let target: { branchId?: string | null; departmentId?: string | null; branch?: { path: string } | null } | null = null;
  switch (type) {
    case 'WORK_ORDER':
      target = await db.workOrder.findUnique({
        where: { id: targetId },
        select: { branchId: true, departmentId: true, branch: { select: { path: true } } },
      });
      break;
    case 'PURCHASE_ORDER':
      target = await db.purchaseOrder.findUnique({
        where: { id: targetId },
        select: { branchId: true, departmentId: true, branch: { select: { path: true } } },
      });
      break;
    case 'PURCHASE_REQUISITION':
    case 'REQUISITION':
      target = await db.purchaseRequisition.findUnique({
        where: { id: targetId },
        select: { branchId: true, departmentId: true, branch: { select: { path: true } } },
      });
      break;
  }
  if (!target) return false;

  const access = user.accessScope;
  const userBranch = user.branchId ? await db.branch.findUnique({
    where: { id: user.branchId },
    select: { path: true },
  }) : null;

  if (access === 'Company') {
    if (!userBranch?.path || !target.branch?.path) return true;
    const userRoot = `/${userBranch.path.split('/').filter(Boolean)[0]}/`;
    const targetRoot = `/${target.branch.path.split('/').filter(Boolean)[0]}/`;
    return userRoot === targetRoot;
  }
  if (access === 'Branch') {
    return !!target.branchId && target.branchId === user.branchId;
  }
  if (access === 'BranchAndBelow') {
    if (!userBranch?.path || !target.branch?.path) return false;
    const prefix = userBranch.path.endsWith('/') ? userBranch.path : `${userBranch.path}/`;
    if (target.branch.path.startsWith(prefix)) return true;
    return false;
  }
  if (access === 'Department') {
    return !!target.departmentId && target.departmentId === user.departmentId;
  }
  return false;
}

// ─── Service Functions ───────────────────────────────────────────────────────

export async function getManagerDashboardMetrics(
  user: AuthenticatedUser,
  tx?: Prisma.TransactionClient
): Promise<ManagerDashboardMetrics> {
  let db: any = tx;
  if (!db) {
    db = prisma;
  }

  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // 0. Query Company Operating Mode
  const companyRecord = await db.company.findFirst({
    select: { modes: true },
  });

  const modesObj =
    companyRecord?.modes && typeof companyRecord.modes === 'object' && !Array.isArray(companyRecord.modes)
      ? (companyRecord.modes as Record<string, unknown>)
      : {};

  const isFacilityEnabled = modesObj.facility === true;
  const isContractorEnabled = modesObj.contractor === true;

  const activeMode: 'facility' | 'contractor' | 'combined' =
    isFacilityEnabled && isContractorEnabled
      ? 'combined'
      : isContractorEnabled
      ? 'contractor'
      : 'facility';

  const operatingModeMeta: OperatingModeMeta = {
    facility: isFacilityEnabled,
    contractor: isContractorEnabled,
    activeMode,
  };

  const woScopeWhere = await getScopedWorkOrderFilter(user, db);

  const baseWoWhere = { ...woScopeWhere, deletedAt: null };
  const overdueWhere = {
    ...baseWoWhere,
    status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'] as const },
    plannedEnd: { lt: now },
  };

  const [
    woCounts,
    overdueCount,
    pendingRequests,
    criticalOpenCount,
    unassignedCount,
    overdueAlerts,
    criticalAlerts,
    unassignedAlerts,
    pendingRequestAlerts,
    techWorkload,
    pendingApprovals,
    pmPlans,
    assetCounts,
    unresolvedWorkOrders,
    slaTrackedWosCount,
    activeBreachesCount,
    recentWorkOrders,
  ] = await Promise.all([
    // 1. Work order status distribution
    db.workOrder.groupBy({
      by: ['status'],
      where: baseWoWhere,
      _count: { _all: true },
    }),

    // 2. Overdue count
    db.workOrder.count({ where: overdueWhere }),

    // 3. Pending service requests
    db.workRequest.count({ where: { status: 'SUBMITTED' } }),

    // 4. Critical open WOs
    db.workOrder.count({
      where: {
        ...baseWoWhere,
        status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
        priority: { in: ['CRITICAL', 'URGENT'] },
      },
    }),

    // 5. Unassigned open WOs
    db.workOrder.count({
      where: { ...baseWoWhere, status: 'OPEN', assignedUserId: null },
    }),

    // 6. Overdue alerts (top 5)
    db.workOrder.findMany({
      where: overdueWhere,
      take: 5,
      orderBy: { plannedEnd: 'asc' },
      select: {
        id: true,
        workOrderNumber: true,
        title: true,
        status: true,
        priority: true,
        plannedEnd: true,
        createdAt: true,
        asset: { select: { name: true } },
        location: { select: { name: true } },
        customer: { select: { name: true } },
        site: { select: { name: true } },
        contract: { select: { contractNumber: true } },
      },
    }),

    // 7. Critical open alerts (top 5)
    db.workOrder.findMany({
      where: {
        ...baseWoWhere,
        status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
        priority: { in: ['CRITICAL', 'URGENT'] },
      },
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        workOrderNumber: true,
        title: true,
        status: true,
        priority: true,
        plannedEnd: true,
        createdAt: true,
        asset: { select: { name: true } },
        location: { select: { name: true } },
        customer: { select: { name: true } },
        site: { select: { name: true } },
        contract: { select: { contractNumber: true } },
      },
    }),

    // 8. Unassigned alerts (top 5)
    db.workOrder.findMany({
      where: { ...baseWoWhere, status: 'OPEN', assignedUserId: null },
      take: 5,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        workOrderNumber: true,
        title: true,
        status: true,
        priority: true,
        plannedEnd: true,
        createdAt: true,
        asset: { select: { name: true } },
        location: { select: { name: true } },
        customer: { select: { name: true } },
        site: { select: { name: true } },
        contract: { select: { contractNumber: true } },
      },
    }),

    // 9. Pending service request alerts (top 5)
    db.workRequest.findMany({
      where: { status: 'SUBMITTED' },
      take: 5,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        requestNumber: true,
        title: true,
        priority: true,
        status: true,
        createdAt: true,
      },
    }),

    // 10. Technician workload — users with assigned work orders in scope
    db.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        assignedWorkOrders: {
          some: { ...baseWoWhere },
        },
      },
      take: 20,
      select: {
        id: true,
        name: true,
        assignedWorkOrders: {
          where: baseWoWhere,
          select: {
            status: true,
            plannedEnd: true,
          },
        },
      },
    }),

    // 11. Pending approvals where this user could be a checker — scoped correctly
    (async () => {
      const raw = await db.approvalRequest.findMany({
        where: { status: 'PENDING', makerUserId: { not: user.id } },
        take: 30,
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          entityType: true,
          entityId: true,
          requestAmount: true,
          currentStepOrder: true,
          totalSteps: true,
          createdAt: true,
          makerUser: { select: { name: true } },
          steps: {
            where: { isSatisfied: false },
            take: 1,
            orderBy: { stepOrder: 'asc' },
            select: { id: true, name: true, stepOrder: true, requiredRoleId: true },
          },
        },
      });
      const filtered: any[] = [];
      for (const appr of raw) {
        if (await isApprovalInUserScope(appr, user, db)) {
          filtered.push(appr);
          if (filtered.length >= 10) break;
        }
      }
      return filtered;
    })(),

    // 12. PM plans summary (scoped by branch if applicable)
    (async () => {
      const branchFilter = await (async () => {
        const accessScope = user.accessScope;
        if (accessScope === 'Company') {
          return {};
        }
        if (accessScope === 'Branch' && user.branchId) {
          return { branchId: user.branchId };
        }
        if (accessScope === 'BranchAndBelow' && user.branchId) {
          const userBranch = await db.branch.findUnique({
            where: { id: user.branchId },
            select: { path: true },
          });
          if (!userBranch?.path) {
            return { branchId: user.branchId };
          }
          const prefix = userBranch.path.endsWith('/') ? userBranch.path : `${userBranch.path}/`;
          const grants = await db.userScopeGrant.findMany({
            where: { userId: user.id },
            select: { branchId: true },
          });
          const grantedIds = grants.map((g: any) => g.branchId).filter((id): id is string => Boolean(id));
          const orConditions: any[] = [{ branch: { path: { startsWith: prefix } } }];
          if (grantedIds.length > 0) {
            const grantedBranches = await db.branch.findMany({
              where: { id: { in: grantedIds } },
              select: { path: true },
            });
            for (const b of grantedBranches) {
              if (b.path) {
                const p = b.path.endsWith('/') ? b.path : `${b.path}/`;
                orConditions.push({ branch: { path: { startsWith: p } } });
              }
            }
          }
          return { OR: orConditions };
        }
        if (accessScope === 'Department') {
          const grants = await db.userScopeGrant.findMany({
            where: { userId: user.id },
            select: { departmentId: true },
          });
          const grantedDeptIds = grants.map((g: any) => g.departmentId).filter((id): id is string => Boolean(id));
          const deptIds = [user.departmentId, ...grantedDeptIds].filter((id): id is string => Boolean(id));
          if (deptIds.length === 0) {
            return { id: '00000000-0000-0000-0000-000000000000' };
          }
          return { departmentId: { in: deptIds } };
        }
        if (accessScope === 'Own') {
          return { id: '00000000-0000-0000-0000-000000000000' };
        }
        return { id: '00000000-0000-0000-0000-000000000000' };
      })();
      const [total, active, overduepm, dueSoon] = await Promise.all([
        db.maintenancePlan.count({ where: { deletedAt: null, ...branchFilter } }),
        db.maintenancePlan.count({ where: { deletedAt: null, status: 'ACTIVE', ...branchFilter } }),
        db.maintenancePlan.count({ where: { deletedAt: null, status: 'ACTIVE', nextDue: { lt: now }, ...branchFilter } }),
        db.maintenancePlan.count({ where: { deletedAt: null, status: 'ACTIVE', nextDue: { gte: now, lte: sevenDaysFromNow }, ...branchFilter } }),
      ]);
      return { total, active, overdueCount: overduepm, dueSoonCount: dueSoon };
    })(),

    // 13. Asset condition summary (scoped)
    (async () => {
      const assetScopeWhere = await getScopedAssetFilter(user, db);
      return db.asset.groupBy({
        by: ['status'],
        where: assetScopeWhere,
        _count: { _all: true },
      });
    })(),

    // 14. Unresolved work orders for Backlog Ageing calculation
    db.workOrder.findMany({
      where: {
        ...baseWoWhere,
        status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'] },
      },
      select: { createdAt: true },
    }),

    // 15. Tracked SLA Work Orders and Active SLA Breaches Count
    db.workOrder.count({
      where: { ...baseWoWhere, slaPolicyId: { not: null } },
    }),
    db.slaBreachLog.count({
      where: {
        workOrder: { ...baseWoWhere },
      },
    }),

    // 16. Recent Activity (Recent WOs)
    db.workOrder.findMany({
      where: baseWoWhere,
      take: 8,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        workOrderNumber: true,
        title: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  // ── Compute Backlog Ageing ────────────────────────────────────────────────
  let days0_7 = 0;
  let days8_14 = 0;
  let days15_30 = 0;
  let days31_60 = 0;
  let over60 = 0;

  for (const wo of unresolvedWorkOrders) {
    const ageDays = Math.floor((now.getTime() - new Date(wo.createdAt).getTime()) / (1000 * 60 * 60 * 24));
    if (ageDays <= 7) days0_7++;
    else if (ageDays <= 14) days8_14++;
    else if (ageDays <= 30) days15_30++;
    else if (ageDays <= 60) days31_60++;
    else over60++;
  }

  // ── Compute SLA Performance ───────────────────────────────────────────────
  const totalSlaTracked = slaTrackedWosCount > 0 ? slaTrackedWosCount : woCounts.reduce((sum: number, g: any) => sum + g._count._all, 0);
  const complianceRate = totalSlaTracked > 0
    ? Math.max(0, Math.min(100, Math.round(((totalSlaTracked - Math.min(activeBreachesCount, totalSlaTracked)) / totalSlaTracked) * 100)))
    : 100;

  // ── Compute Recent Activity ───────────────────────────────────────────────
  const recentActivity: RecentActivityItem[] = recentWorkOrders.map((wo: any) => ({
    id: wo.id,
    title: wo.title,
    description: `Work order ${wo.status.toLowerCase().replace('_', ' ')}`,
    timestamp: wo.createdAt.toISOString(),
    type: 'work_order' as const,
    referenceNumber: wo.workOrderNumber,
  }));

  // ── Compute work order summary ────────────────────────────────────────────
  const woStatusMap: Record<string, number> = {};
  let totalWos = 0;
  woCounts.forEach((group: any) => {
    woStatusMap[group.status] = group._count._all;
    totalWos += group._count._all;
  });

  // ── Compute technician workload ───────────────────────────────────────────
  const technicianWorkload: TechnicianWorkload[] = techWorkload.map((u: any) => {
    const assigned = u.assignedWorkOrders;
    return {
      userId: u.id,
      name: u.name,
      assignedCount: assigned.length,
      inProgressCount: assigned.filter((w: any) => w.status === 'IN_PROGRESS').length,
      completedCount: assigned.filter((w: any) => w.status === 'COMPLETED').length,
      overdueCount: assigned.filter(
        (w: any) =>
          ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(w.status) &&
          w.plannedEnd != null &&
          w.plannedEnd < now
      ).length,
    };
  });

  // ── Compute pending approvals ─────────────────────────────────────────────
  const pendingApprovalItems: PendingApprovalItem[] = pendingApprovals
    .filter((req: any) => req.steps.length > 0)
    .map((req: any) => ({
      id: req.id,
      targetId: req.entityId,
      entityId: req.entityId,
      entityType: req.entityType.replace(/_/g, ' ').toLowerCase(),
      requestAmount: req.requestAmount.toString(),
      currentStepOrder: req.currentStepOrder,
      totalSteps: req.totalSteps,
      createdAt: req.createdAt.toISOString(),
      makerName: req.makerUser.name,
      stepName: req.steps[0]?.name ?? 'Review',
    }));

  // ── Compute operational alerts (deduplicated by WO id) ───────────────────
  const alertMap = new Map<string, OperationalAlert>();

  const addAlert = (
    wo: {
      id: string;
      workOrderNumber: string;
      title: string;
      status: string;
      priority: string;
      plannedEnd?: Date | null;
      createdAt: Date;
      asset?: { name: string } | null;
      location?: { name: string } | null;
      customer?: { name: string } | null;
      site?: { name: string } | null;
      contract?: { contractNumber: string } | null;
    },
    type: OperationalAlert['type']
  ) => {
    if (!alertMap.has(wo.id)) {
      alertMap.set(wo.id, {
        id: wo.id,
        type,
        workOrderNumber: wo.workOrderNumber,
        title: wo.title,
        priority: wo.priority,
        status: wo.status,
        assetName: wo.asset?.name,
        locationName: wo.location?.name,
        customerName: wo.customer?.name,
        customerSiteName: wo.site?.name,
        contractNumber: wo.contract?.contractNumber,
        plannedEnd: wo.plannedEnd?.toISOString(),
        createdAt: wo.createdAt.toISOString(),
        href: `/work-orders/${wo.id}`,
      });
    }
  };

  overdueAlerts.forEach((wo: any) => addAlert(wo, 'overdue'));
  criticalAlerts.forEach((wo: any) => addAlert(wo, 'critical'));
  unassignedAlerts.forEach((wo: any) => addAlert(wo, 'unassigned'));

  pendingRequestAlerts.forEach((req: any) => {
    if (!alertMap.has(req.id)) {
      alertMap.set(req.id, {
        id: req.id,
        type: 'pending_request',
        workOrderNumber: req.requestNumber,
        title: req.title,
        priority: req.priority ?? 'NORMAL',
        status: req.status,
        createdAt: req.createdAt.toISOString(),
        href: '/requests',
      });
    }
  });

  const operationalAlerts = Array.from(alertMap.values()).slice(0, 15);

  // ── Asset summary ─────────────────────────────────────────────────────────
  let totalAssets = 0;
  let downAssets = 0;
  let inMaintAssets = 0;
  assetCounts.forEach((g: any) => {
    totalAssets += g._count._all;
    if (g.status === 'DOWN') downAssets += g._count._all;
    if (g.status === 'IN_MAINTENANCE') inMaintAssets += g._count._all;
  });

  const summaryObj: ManagerWorkOrderSummary = {
    total: totalWos,
    open: woStatusMap['OPEN'] ?? 0,
    assigned: woStatusMap['ASSIGNED'] ?? 0,
    inProgress: woStatusMap['IN_PROGRESS'] ?? 0,
    onHold: woStatusMap['ON_HOLD'] ?? 0,
    completed: woStatusMap['COMPLETED'] ?? 0,
    overdue: overdueCount,
    pendingRequests,
    criticalOpen: criticalOpenCount,
    unassigned: unassignedCount,
  };

  // ── Contractor summary & customer workload metrics ──────────────────────────
  let contractorSummary: ContractorSummaryMetrics | undefined = undefined;
  let customerWorkloadDistribution: CustomerWorkloadDistributionItem[] | undefined = undefined;
  let expiringContractsList: ExpiringContractItem[] | undefined = undefined;

  if (isContractorEnabled) {
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const canReadFinance = hasPermission(user, 'invoice', 'read');

    const [
      activeCustomersCount,
      activeContractsCount,
      expiringContractsCount,
      expiringContractsRaw,
      activeContractorWosCount,
      overdueContractorWosCount,
      customerWos,
      pendingQuotesCount,
      outstandingReceivablesAgg,
      overdueReceivablesAgg,
      paidRevenueAgg,
    ] = await Promise.all([
      db.customer.count({ where: { isActive: true, deletedAt: null } }),
      db.customerContract.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      db.customerContract.count({
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          endDate: { gte: now, lte: thirtyDaysFromNow },
        },
      }),
      db.customerContract.findMany({
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          endDate: { gte: now, lte: thirtyDaysFromNow },
        },
        take: 5,
        orderBy: { endDate: 'asc' },
        select: {
          id: true,
          contractNumber: true,
          title: true,
          endDate: true,
          customer: { select: { name: true } },
        },
      }),
      db.workOrder.count({
        where: {
          ...baseWoWhere,
          customerId: { not: null },
          status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'] },
        },
      }),
      db.workOrder.count({
        where: {
          ...baseWoWhere,
          customerId: { not: null },
          status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'] },
          plannedEnd: { lt: now },
        },
      }),
      db.workOrder.findMany({
        where: {
          ...baseWoWhere,
          customerId: { not: null },
        },
        select: {
          status: true,
          plannedEnd: true,
          customer: { select: { id: true, name: true, customerNumber: true } },
        },
      }),
      canReadFinance ? db.quote.count({ where: { status: 'SENT', deletedAt: null } }) : Promise.resolve(null),
      canReadFinance
        ? db.invoice.aggregate({
            _sum: { balanceDue: true },
            where: { deletedAt: null, status: { in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] } },
          })
        : Promise.resolve(null),
      canReadFinance
        ? db.invoice.aggregate({
            _sum: { balanceDue: true },
            where: {
              deletedAt: null,
              status: { in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] },
              dueDate: { lt: now },
            },
          })
        : Promise.resolve(null),
      canReadFinance
        ? db.invoice.aggregate({
            _sum: { paidAmount: true },
            where: { deletedAt: null },
          })
        : Promise.resolve(null),
    ]);

    contractorSummary = {
      activeCustomersCount,
      activeContractsCount,
      expiringContractsCount,
      activeContractorWosCount,
      overdueContractorWosCount,
      pendingCustomerQuotesCount: pendingQuotesCount,
      outstandingReceivables: outstandingReceivablesAgg?._sum?.balanceDue?.toString() ?? (canReadFinance ? '0.00' : null),
      overdueReceivables: overdueReceivablesAgg?._sum?.balanceDue?.toString() ?? (canReadFinance ? '0.00' : null),
      totalPaidRevenue: paidRevenueAgg?._sum?.paidAmount?.toString() ?? (canReadFinance ? '0.00' : null),
    };

    expiringContractsList = expiringContractsRaw.map((c: any) => {
      const days = Math.ceil((new Date(c.endDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: c.id,
        contractNumber: c.contractNumber,
        title: c.title,
        customerName: c.customer.name,
        endDate: new Date(c.endDate).toISOString().split('T')[0],
        daysRemaining: Math.max(0, days),
      };
    });

    const custMap = new Map<string, CustomerWorkloadDistributionItem>();
    for (const wo of customerWos) {
      if (!wo.customer) continue;
      const cId = wo.customer.id;
      if (!custMap.has(cId)) {
        custMap.set(cId, {
          customerId: cId,
          customerName: wo.customer.name,
          customerNumber: wo.customer.customerNumber,
          activeCount: 0,
          overdueCount: 0,
          completedCount: 0,
        });
      }
      const item = custMap.get(cId)!;
      if (['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(wo.status)) {
        item.activeCount++;
        if (wo.plannedEnd != null && wo.plannedEnd < now) {
          item.overdueCount++;
        }
      } else if (wo.status === 'COMPLETED') {
        item.completedCount++;
      }
    }

    customerWorkloadDistribution = Array.from(custMap.values())
      .sort((a, b) => b.activeCount - a.activeCount)
      .slice(0, 5);
  }

  return {
    source: 'database',
    operatingMode: operatingModeMeta,
    summary: summaryObj,
    workOrders: summaryObj,
    technicians: technicianWorkload,
    technicianWorkload,
    pendingApprovals: pendingApprovalItems,
    alerts: operationalAlerts,
    operationalAlerts,
    pmSummary: isFacilityEnabled ? pmPlans : { total: 0, active: 0, overdueCount: 0, dueSoonCount: 0 },
    maintenancePlans: isFacilityEnabled ? pmPlans : { total: 0, active: 0, overdueCount: 0, dueSoonCount: 0 },
    assetSummary: {
      total: totalAssets,
      down: downAssets,
      inMaintenance: inMaintAssets,
    },
    backlogAgeing: {
      days0_7,
      days8_14,
      days15_30,
      days31_60,
      over60,
    },
    slaMetrics: isContractorEnabled ? {
      totalTracked: totalSlaTracked,
      activeBreaches: activeBreachesCount,
      complianceRate,
    } : {
      totalTracked: 0,
      activeBreaches: 0,
      complianceRate: 100,
    },
    recentActivity,
    contractorSummary,
    customerWorkloadDistribution,
    expiringContractsList,
  };
}

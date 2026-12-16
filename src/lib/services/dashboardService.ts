import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { AuthenticatedUser } from '../auth';
import { getScopedWorkOrderFilter } from './workOrderService';
import { getScopedAssetFilter } from './assetService';
import { getCompany } from './organizationService';
import { resolveTenantPrismaClient } from '../tenantClientFactory';

export interface LiveDashboardMetrics {
  organization: {
    companyName: string;
    baseCurrency: string;
    accessScope: string;
    totalBranches: number;
    totalDepartments: number;
    totalStaff: number;
    branchesList: { id: string; name: string; code: string; type: string }[];
    departmentsList: { id: string; name: string; code: string }[];
  };
  source: 'database' | 'demonstration_mode';
  isDemoData: boolean;
  operationalReadiness?: any;
  workOrders: {
    total: number;
    open: number;
    assigned: number;
    inProgress: number;
    onHold: number;
    completed: number;
    overdue: number;
    pendingRequests: number;
  };
  assets: {
    total: number;
    operational: number;
    down: number;
    inMaintenance: number;
    availabilityPercentage: number;
    totalDowntimeMinutes: number;
  };
  inventory: {
    totalPartCount: number;
    totalStockValue: number;
    lowStockCount: number;
  };
  procurement: {
    pendingRequisitions: number;
    issuedPurchaseOrders: number;
    totalProcurementSpend: number;
  };
  slaAndContracts: {
    activeContracts: number;
    slaBreachCount: number;
  };
  finance: {
    totalInvoicedAmount: number;
    paidAmount: number;
    outstandingReceivables: number;
    internalRechargesCount: number;
    totalInternalRechargeAmount: number;
  };
  contractor?: {
    activeCustomers: number;
    pendingQuotes: number;
    overdueReceivables: number;
  };
  recentWorkOrders: Array<{
    id: string;
    workOrderNumber: string;
    title: string;
    status: string;
    priority: string;
    assetName?: string;
    locationName?: string;
    createdAt: string;
  }>;
}

const readinessBaseline = {
  identityAndOrganization: { status: 'operational', message: 'Branches, Departments, Roles & Users Live' },
  workOrdersAndMaintenance: { status: 'operational', metricDisplay: 'Live Operations', note: 'Work Orders & Maintenance Live' },
  inventoryAndStockLedger: { status: 'operational', metricDisplay: 'Live Stock Ledger', note: 'Inventory & WAC Stock Ledger Live' },
};

export type DashboardStatistics = LiveDashboardMetrics;

export async function getDashboardMetrics(user?: AuthenticatedUser): Promise<LiveDashboardMetrics> {
  const userObj = user as any;
  let targetClient: any = prisma;

  if (userObj?.dbName && userObj?.tenantId) {
    const tenantClient = await resolveTenantPrismaClient({
      tenantId: userObj.tenantId,
      tenantSlug: userObj.tenantSlug,
      dbName: userObj.dbName,
    });
    if (!tenantClient) {
      throw new Error('FORBIDDEN: Tenant database is inaccessible or deactivated.');
    }
    targetClient = tenantClient;
  }

  const compRecord = await targetClient.company.findFirst();
  const companyName = compRecord?.name ?? (userObj?.tenantSlug ? userObj.tenantSlug.toUpperCase() : 'ZemiFix CMMS');
  const baseCurrency = compRecord?.baseCurrency ?? 'GHS';

  const { resolveCompanyOperatingMode } = await import('../operatingMode');
  const modeObj = resolveCompanyOperatingMode(compRecord?.modes);

  const now = new Date();
  let woScopeWhere: any = user ? await getScopedWorkOrderFilter(user, targetClient) : { deletedAt: null };
  let assetScopeWhere: any = user ? await getScopedAssetFilter(user, targetClient) : { deletedAt: null };

  // Database-level mode isolation filters
  if (!modeObj.contractor) {
    // Facility Mode: scope queries strictly to internal facility work orders and company-owned assets
    woScopeWhere = { ...woScopeWhere, customerId: null };
    assetScopeWhere = { ...assetScopeWhere, ownershipType: 'COMPANY_OWNED', ownerCustomerId: null, siteId: null };
  } else if (!modeObj.facility) {
    // Contractor Mode: scope queries strictly to customer work orders and customer assets
    woScopeWhere = { ...woScopeWhere, customerId: { not: null } };
    assetScopeWhere = { ...assetScopeWhere, OR: [{ ownershipType: { not: 'COMPANY_OWNED' } }, { ownerCustomerId: { not: null } }, { siteId: { not: null } }] };
  }

  // Parallel batch execution across all dashboard metric domains against targetClient
  const [
    woCounts,
    pendingRequests,
    overdueWos,
    assetStatusCounts,
    downtimeLogSums,
    activeDowntimeLogs,
    parts,
    stocks,
    pendingReqs,
    issuedPos,
    spendAggregate,
    activeContracts,
    slaBreaches,
    invoiceAgg,
    receivablesAgg,
    rechargesAgg,
    rechargesCount,
    activeCustomersCount,
    pendingQuotesCount,
    overdueReceivablesAgg,
    recentWos,
    branches,
    departments,
    totalStaff,
  ] = await Promise.all([
    // Work order domain
    targetClient.workOrder.groupBy({ by: ['status'], where: woScopeWhere, _count: { _all: true } }),
    targetClient.workRequest.count({ where: { status: 'SUBMITTED' } }),
    targetClient.workOrder.count({ where: { ...woScopeWhere, status: { in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'] }, plannedEnd: { lt: now } } }),

    // Asset domain
    targetClient.asset.groupBy({ by: ['status'], where: assetScopeWhere, _count: { _all: true } }),
    targetClient.assetDowntimeLog.aggregate({ where: { asset: assetScopeWhere, endedAt: { not: null } }, _sum: { durationMinutes: true } }),
    targetClient.assetDowntimeLog.findMany({ where: { asset: assetScopeWhere, endedAt: null }, select: { startedAt: true } }),

    // Inventory domain
    targetClient.part.findMany({ where: { deletedAt: null, isActive: true }, select: { id: true, reorderLevel: true, stocks: { select: { quantityOnHand: true } } } }),
    targetClient.stock.findMany({ select: { totalValue: true } }),

    // Procurement domain
    targetClient.purchaseRequisition.count({ where: { status: { in: ['SUBMITTED', 'PENDING_APPROVAL'] }, deletedAt: null } }),
    targetClient.purchaseOrder.count({ where: { status: { in: ['ISSUED', 'PARTIALLY_RECEIVED'] }, deletedAt: null } }),
    targetClient.purchaseOrder.aggregate({ where: { status: { in: ['ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] }, deletedAt: null }, _sum: { totalAmount: true } }),

    // SLA & Contracts domain
    targetClient.customerContract.count({ where: { status: 'ACTIVE', deletedAt: null } }),
    targetClient.slaBreachLog.count(),

    // Finance domain — Commercial Invoices (Excluding DRAFT and CANCELLED)
    targetClient.invoice.aggregate({ where: { status: { notIn: ['DRAFT', 'CANCELLED'] }, deletedAt: null }, _sum: { totalAmount: true, paidAmount: true } }),
    targetClient.invoice.aggregate({ where: { status: { in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, deletedAt: null }, _sum: { balanceDue: true } }),
    targetClient.internalRecharge.aggregate({ _sum: { amount: true } }),
    targetClient.internalRecharge.count(),

    // Contractor extra queries
    modeObj.contractor ? targetClient.customer.count({ where: { isActive: true, deletedAt: null } }) : Promise.resolve(0),
    modeObj.contractor ? targetClient.quote.count({ where: { status: 'SENT', deletedAt: null } }) : Promise.resolve(0),
    modeObj.contractor
      ? targetClient.invoice.aggregate({
          where: { deletedAt: null, status: { in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE'] }, dueDate: { lt: now } },
          _sum: { balanceDue: true },
        })
      : Promise.resolve(null),

    // Recent work orders
    targetClient.workOrder.findMany({
      where: woScopeWhere,
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        workOrderNumber: true,
        title: true,
        status: true,
        priority: true,
        createdAt: true,
        asset: { select: { name: true } },
        location: { select: { name: true } },
      },
    }),

    // Organization lists
    targetClient.branch.findMany({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true, code: true, type: true } }),
    targetClient.department.findMany({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true, code: true } }),
    targetClient.user.count({ where: { isActive: true, deletedAt: null } }),
  ]);

  // Compute work order totals
  const woStatusMap: Record<string, number> = {};
  let totalWos = 0;
  woCounts.forEach((group) => {
    const cnt = group._count._all;
    woStatusMap[group.status] = cnt;
    totalWos += cnt;
  });

  // Compute asset availability totals
  let totalAssets = 0;
  let operationalAssets = 0;
  let downAssets = 0;
  let inMaintAssets = 0;
  assetStatusCounts.forEach((group) => {
    const cnt = group._count._all;
    totalAssets += cnt;
    if (group.status === 'OPERATIONAL') operationalAssets += cnt;
    if (group.status === 'DOWN') downAssets += cnt;
    if (group.status === 'IN_MAINTENANCE') inMaintAssets += cnt;
  });

  const availabilityPercentage = totalAssets > 0
    ? Math.round(((totalAssets - downAssets) / totalAssets) * 100)
    : 100;

  // Compute stock valuations
  let totalStockVal = 0;
  stocks.forEach((s) => {
    totalStockVal += parseFloat(s.totalValue.toString());
  });

  let lowStockCount = 0;
  parts.forEach((p) => {
    const reorderLevel = parseFloat(p.reorderLevel.toString());
    if (reorderLevel > 0) {
      const totalAvail = p.stocks.reduce((sum, s) => sum + parseFloat(s.quantityOnHand.toString()), 0);
      if (totalAvail <= reorderLevel) lowStockCount++;
    }
  });

  // Calculate cumulative equipment downtime including completed and active ongoing events
  let activeDowntimeMinutes = 0;
  if (Array.isArray(activeDowntimeLogs)) {
    activeDowntimeLogs.forEach((log) => {
      if (log.startedAt) {
        const elapsed = Math.max(0, Math.floor((now.getTime() - new Date(log.startedAt).getTime()) / (1000 * 60)));
        activeDowntimeMinutes += elapsed;
      }
    });
  }
  const totalDowntimeCombined = (downtimeLogSums._sum.durationMinutes ?? 0) + activeDowntimeMinutes;

  const operatingMode = user?.operatingMode ?? modeObj;
  const isFacility = operatingMode.facility === true;
  const isContractor = operatingMode.contractor === true;

  // Apply server-side operating mode domain filtering to response metrics payload
  const filteredActiveContracts = isContractor ? activeContracts : 0;
  const filteredSlaBreaches = isContractor ? slaBreaches : 0;
  const filteredTotalInvoiced = isContractor ? parseFloat(invoiceAgg._sum.totalAmount?.toString() ?? '0') : 0;
  const filteredPaidAmount = isContractor ? parseFloat(invoiceAgg._sum.paidAmount?.toString() ?? '0') : 0;
  const filteredOutstanding = isContractor ? parseFloat(receivablesAgg._sum.balanceDue?.toString() ?? '0') : 0;

  const filteredDowntimeMinutes = isFacility ? totalDowntimeCombined : 0;
  const filteredRechargesCount = isFacility ? rechargesCount : 0;
  const filteredRechargesAmount = isFacility ? parseFloat(rechargesAgg._sum.amount?.toString() ?? '0') : 0;

  return {
    organization: {
      companyName,
      baseCurrency,
      accessScope: user?.accessScope ?? 'Company',
      totalBranches: branches.length,
      totalDepartments: departments.length,
      totalStaff,
      branchesList: branches,
      departmentsList: departments,
    },
    source: 'database',
    isDemoData: false,
    operationalReadiness: readinessBaseline,
    workOrders: {
      total: totalWos,
      open: woStatusMap['OPEN'] ?? 0,
      assigned: woStatusMap['ASSIGNED'] ?? 0,
      inProgress: woStatusMap['IN_PROGRESS'] ?? 0,
      onHold: woStatusMap['ON_HOLD'] ?? 0,
      completed: woStatusMap['COMPLETED'] ?? 0,
      overdue: overdueWos,
      pendingRequests,
    },
    assets: {
      total: totalAssets,
      operational: operationalAssets,
      down: downAssets,
      inMaintenance: inMaintAssets,
      availabilityPercentage,
      totalDowntimeMinutes: filteredDowntimeMinutes,
    },
    inventory: {
      totalPartCount: parts.length,
      totalStockValue: totalStockVal,
      lowStockCount,
    },
    procurement: {
      pendingRequisitions: pendingReqs,
      issuedPurchaseOrders: issuedPos,
      totalProcurementSpend: parseFloat(spendAggregate._sum.totalAmount?.toString() ?? '0'),
    },
    slaAndContracts: {
      activeContracts: filteredActiveContracts,
      slaBreachCount: filteredSlaBreaches,
    },
    finance: {
      totalInvoicedAmount: filteredTotalInvoiced,
      paidAmount: filteredPaidAmount,
      outstandingReceivables: filteredOutstanding,
      internalRechargesCount: filteredRechargesCount,
      totalInternalRechargeAmount: filteredRechargesAmount,
    },
    contractor: isContractor ? {
      activeCustomers: activeCustomersCount,
      pendingQuotes: pendingQuotesCount,
      overdueReceivables: parseFloat(overdueReceivablesAgg?._sum?.balanceDue?.toString() ?? '0'),
    } : undefined,
    recentWorkOrders: recentWos.map((w) => ({
      id: w.id,
      workOrderNumber: w.workOrderNumber,
      title: w.title,
      status: w.status,
      priority: w.priority,
      assetName: w.asset?.name,
      locationName: w.location?.name,
      createdAt: w.createdAt.toISOString(),
    })),
  };
}

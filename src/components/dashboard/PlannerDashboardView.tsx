import React, { useEffect, useState, useMemo, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '@/src/lib/auth-context';
import { useDashboardSubNav, FallbackSubNav } from '@/src/lib/dashboard-subnav-context';
import {
  AlertTriangle,
  Building2,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Filter,
  Inbox,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { OverviewWorkbench } from '@/src/components/planner/OverviewWorkbench';
import { DispatchWorkbench, type DispatchScope } from '@/src/components/planner/DispatchWorkbench';
import { CalendarWorkbench } from '@/src/components/planner/CalendarWorkbench';
import { TechnicianWorkloadWorkbench } from '@/src/components/planner/TechnicianWorkloadWorkbench';
import { PreventiveWorkbench } from '@/src/components/planner/PreventiveWorkbench';
import { RequestTriageWorkbench } from '@/src/components/planner/RequestTriageWorkbench';
import {
  AssignDispatchModal,
  NewWorkOrderModal,
  PmPlanDrawer,
  RequestTriageModal,
  TechnicianScheduleDrawer,
  WorkOrderDetailDrawer,
} from '@/src/components/planner/PlannerModalsAndDrawers';
import {
  detectScheduleConflicts,
  exportDispatchCsv,
  mapPmPlanToPreventivePlan,
  mapRequestToMaintenanceRequestItem,
  mapTechnicianToProfile,
  mapWorkOrderToItem,
} from '@/src/lib/utils/plannerHelpers';
import type {
  BranchOption,
  MaintenanceRequestItem,
  MaintenanceType,
  PreventivePlan,
  PriorityLevel,
  TechnicianProfile,
  WorkOrderItem,
  WorkOrderStatus,
  WorkbenchId,
} from '@/src/types/planner';

const WORKBENCH_TITLES: Record<WorkbenchId, string> = {
  overview: 'Planner Overview',
  dispatch: 'Dispatch Queue',
  calendar: 'Planning Calendar',
  technicians: 'Technician Workload',
  pm: 'Preventive Maintenance',
  requests: 'Maintenance Request Triage',
};

/**
 * Enterprise Planner & Dispatcher Command Workspace.
 * Integrated with ZemiFix's single-sidebar application shell,
 * providing a sleek vertical sidebar sub-navigation across all 6 planning workbenches.
 */
export const PlannerDashboardView: React.FC = () => {
  const { user, loading, selectedBranch } = useAuth();
  const [data, setData] = useState<any>(null);
  const [workOrdersList, setWorkOrdersList] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  // Active workbench tab state
  const [activeWorkbench, setActiveWorkbench] = useState<WorkbenchId>('overview');
  const [dispatchPresetScope, setDispatchPresetScope] = useState<DispatchScope>('ALL');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [realmFilter, setRealmFilter] = useState<'ALL' | 'FACILITY' | 'CONTRACTOR'>('ALL');

  // Modals & Drawers state
  const [assignModalState, setAssignModalState] = useState<{
    wo: WorkOrderItem | null;
    presetDate?: string;
    presetHour?: number;
  }>({ wo: null });
  const [inspectWo, setInspectWo] = useState<WorkOrderItem | null>(null);
  const [inspectTech, setInspectTech] = useState<TechnicianProfile | null>(null);
  const [inspectPm, setInspectPm] = useState<PreventivePlan | null>(null);
  const [triageRequest, setTriageRequest] = useState<MaintenanceRequestItem | null>(null);
  const [newWoOpen, setNewWoOpen] = useState(false);

  // Subtle Confirmation Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const fetchData = async () => {
    try {
      setLoadingData(true);
      setError(null);
      const [kpiResp, woResp] = await Promise.all([
        fetch('/api/dashboard/planner/kpis'),
        fetch('/api/work-orders'),
      ]);

      if (!kpiResp.ok) {
        if (kpiResp.status === 403) {
          setError('Access to Planner KPI metrics is restricted for your user account (403 Forbidden).');
          return;
        }
        throw new Error('Failed to load planner metrics');
      }
      const kpiJson = await kpiResp.json();
      setData(kpiJson);

      if (woResp.ok) {
        const woJson = await woResp.json();
        setWorkOrdersList(woJson.workOrders ?? []);
      } else {
        setWorkOrdersList(kpiJson.unassignedWorkOrders ?? []);
      }
    } catch (e: any) {
      console.error(e);
      setError(e.message ?? 'Failed to load planner data');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (loading || !user) return;
    fetchData();
  }, [loading, user]);

  // Transformed Domain Models
  const mappedWorkOrders: WorkOrderItem[] = useMemo(() => {
    const rawList = workOrdersList.length > 0 ? workOrdersList : (data?.unassignedWorkOrders ?? []);
    return rawList.map(mapWorkOrderToItem);
  }, [workOrdersList, data]);

  const filteredWorkOrders: WorkOrderItem[] = useMemo(() => {
    return mappedWorkOrders.filter((wo) => {
      if (realmFilter === 'FACILITY' && wo.customerId) return false;
      if (realmFilter === 'CONTRACTOR' && !wo.customerId) return false;
      return true;
    });
  }, [mappedWorkOrders, realmFilter]);

  const mappedTechnicians: TechnicianProfile[] = useMemo(() => {
    return (data?.techniciansWorkload ?? []).map(mapTechnicianToProfile);
  }, [data]);

  const mappedPmPlans: PreventivePlan[] = useMemo(() => {
    return (data?.maintenancePlans ?? []).map(mapPmPlanToPreventivePlan);
  }, [data]);

  const mappedRequests: MaintenanceRequestItem[] = useMemo(() => {
    return (data?.maintenanceRequests ?? []).map(mapRequestToMaintenanceRequestItem);
  }, [data]);

  const conflicts = useMemo(() => {
    return detectScheduleConflicts(filteredWorkOrders, mappedTechnicians);
  }, [filteredWorkOrders, mappedTechnicians]);

  const unassignedCount = useMemo(() => {
    return filteredWorkOrders.filter((w) => !w.assignedTechId && w.status !== 'COMPLETED').length;
  }, [filteredWorkOrders]);

  const overduePmCount = useMemo(() => {
    return mappedPmPlans.filter((p) => p.complianceStatus === 'OVERDUE').length;
  }, [mappedPmPlans]);

function PlannerWorkspaceSync({ onWorkspaceChange }: { onWorkspaceChange: (id: WorkbenchId) => void }) {
  const searchParams = useSearchParams();
  const paramWorkspace = searchParams?.get('workspace') as WorkbenchId | null;

  useEffect(() => {
    if (paramWorkspace && WORKBENCH_TITLES[paramWorkspace]) {
      onWorkspaceChange(paramWorkspace);
    }
  }, [paramWorkspace, onWorkspaceChange]);

  return null;
}

  const handleNavigate = useCallback((tab: WorkbenchId, presetFilter?: string) => {
    if (tab === 'dispatch' && presetFilter) {
      setDispatchPresetScope(presetFilter as DispatchScope);
    }
    setActiveWorkbench(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('workspace', tab);
      window.history.pushState({}, '', url.toString());
    }
  }, []);

  const plannerNavItems: Array<{
    id: WorkbenchId;
    label: string;
    icon: React.ElementType;
    count?: number;
    urgent?: boolean;
  }> = useMemo(
    () => [
      { id: 'overview', label: 'Planner Overview', icon: LayoutDashboard },
      {
        id: 'dispatch',
        label: 'Dispatch Queue',
        icon: ClipboardList,
        count: unassignedCount,
        urgent: unassignedCount > 0,
      },
      {
        id: 'calendar',
        label: 'Planning Calendar',
        icon: CalendarDays,
        count: conflicts.length > 0 ? conflicts.length : undefined,
        urgent: conflicts.length > 0,
      },
      { id: 'technicians', label: 'Technician Workload', icon: Users },
      {
        id: 'pm',
        label: 'Preventive Maintenance',
        icon: CalendarCheck2,
        count: overduePmCount > 0 ? overduePmCount : undefined,
        urgent: overduePmCount > 0,
      },
      {
        id: 'requests',
        label: 'Request Triage',
        icon: Inbox,
        count: mappedRequests.length > 0 ? mappedRequests.length : undefined,
        urgent: mappedRequests.length > 0,
      },
    ],
    [unassignedCount, conflicts.length, overduePmCount, mappedRequests.length]
  );

  const { setSubNavConfig } = useDashboardSubNav();

  useEffect(() => {
    setSubNavConfig({
      navAriaLabel: 'Planner workbenches sub-navigation',
      sectionTitle: 'PLANNER WORKBENCHES',
      items: plannerNavItems,
      activeId: activeWorkbench,
      onSelect: (id) => handleNavigate(id as WorkbenchId),
    });
  }, [activeWorkbench, plannerNavItems, handleNavigate, setSubNavConfig]);

  /* -------------------- Interactive Action Handlers -------------------- */

  const handleConfirmAssign = async (payload: {
    woId: string;
    techId: string;
    scheduledDate: string;
    startHour: number;
    notes: string;
  }) => {
    const tech = mappedTechnicians.find((t) => t.id === payload.techId);
    try {
      const resp = await fetch(`/api/work-orders/${payload.woId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedUserId: payload.techId }),
      });
      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? errJson.message ?? 'Failed to assign technician');
      }

      const startDt = new Date(`${payload.scheduledDate}T${String(payload.startHour).padStart(2, '0')}:00:00Z`);
      const targetWo = mappedWorkOrders.find((w) => w.id === payload.woId);
      const dur = targetWo?.durationHours ?? 2;
      const endDt = new Date(startDt.getTime() + dur * 60 * 60 * 1000);

      await fetch(`/api/work-orders/${payload.woId}/reschedule`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plannedStart: startDt.toISOString(),
          plannedEnd: endDt.toISOString(),
          assignedUserId: payload.techId,
          notes: payload.notes,
        }),
      });

      const woNum = targetWo?.number ?? 'Work order';
      setAssignModalState({ wo: null });
      showToast(`${woNum} dispatched to ${tech?.name ?? 'Technician'} for ${payload.scheduledDate}`);
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleBulkAssign = async (woIds: string[], techId: string) => {
    const tech = mappedTechnicians.find((t) => t.id === techId);
    try {
      const resp = await fetch('/api/work-orders/batch-assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workOrderIds: woIds, assignedUserId: techId }),
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? 'Failed to batch assign work orders');
      }

      showToast(`${woIds.length} work order(s) assigned to ${tech?.name ?? 'Technician'}`);
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleStatusUpdate = async (woId: string, status: WorkOrderStatus) => {
    try {
      const resp = await fetch(`/api/work-orders/${woId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newStatus: status, reason: 'Status updated from Planner Command' }),
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? 'Failed to update work order status');
      }

      setInspectWo((prev) => (prev && prev.id === woId ? { ...prev, status } : prev));
      showToast(`Work order status updated to ${status.replace('_', ' ')}`);
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleGeneratePmWorkOrder = async (plan: PreventivePlan) => {
    try {
      const resp = await fetch(`/api/preventive/plans/${plan.id}/generate-wo`, {
        method: 'POST',
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? 'Failed to generate work order from PM plan');
      }

      const resJson = await resp.json();
      const newWoNum = resJson.workOrder?.workOrderNumber ?? 'WO';
      showToast(`Generated ${newWoNum} from ${plan.code} and added to schedule`);
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleConvertRequest = async (payload: {
    requestId: string;
    priority: PriorityLevel;
    techId: string;
    requiredDate: string;
    notes: string;
  }) => {
    try {
      const resp = await fetch(`/api/requests/${payload.requestId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CONVERT',
          priority: payload.priority,
          rejectionReason: payload.notes,
        }),
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? 'Failed to convert request to work order');
      }

      const resJson = await resp.json();
      const woNum = resJson.result?.convertedWorkOrder?.workOrderNumber ?? 'Work order';

      if (payload.techId && resJson.result?.convertedWorkOrder?.id) {
        await fetch(`/api/work-orders/${resJson.result.convertedWorkOrder.id}/assign`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assignedUserId: payload.techId }),
        });
      }

      setTriageRequest(null);
      showToast(`Request converted to ${woNum}`);
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDeferRequest = async (reqId: string, notes: string) => {
    try {
      const resp = await fetch(`/api/requests/${reqId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REJECT',
          rejectionReason: notes || 'Deferred by maintenance planner',
        }),
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? 'Failed to defer maintenance request');
      }

      setTriageRequest(null);
      showToast('Maintenance request deferred');
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleCreateWorkOrder = async (payload: {
    title: string;
    description: string;
    priority: PriorityLevel;
    type: MaintenanceType;
    assetName: string;
    assetTag: string;
    branchId: string;
    requiredDate: string;
    durationHours: number;
    assignedTechId: string | null;
  }) => {
    try {
      const startDt = new Date(`${payload.requiredDate}T09:00:00Z`);
      const endDt = new Date(startDt.getTime() + payload.durationHours * 60 * 60 * 1000);

      const resp = await fetch('/api/work-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: payload.title,
          description: payload.description,
          priority: payload.priority,
          type: payload.type,
          branchId: payload.branchId || user?.branch?.id,
          plannedStart: startDt.toISOString(),
          plannedEnd: endDt.toISOString(),
          estimatedHours: payload.durationHours,
          assignedUserId: payload.assignedTechId || undefined,
        }),
      });

      if (!resp.ok) {
        const errJson = await resp.json();
        throw new Error(errJson.error ?? 'Failed to create work order');
      }

      const resJson = await resp.json();
      const woNum = resJson.workOrder?.workOrderNumber ?? 'New Work Order';
      showToast(`Created ${woNum} and added to ${payload.assignedTechId ? 'Schedule' : 'Dispatch Queue'}`);
      await fetchData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  if (loading || loadingData) {
    return (
      <div className="space-y-6 animate-pulse p-2">
        <div className="h-28 bg-slate-200 rounded-xl" />
        <div className="h-96 bg-slate-200 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
        <AlertTriangle className="mx-auto h-8 w-8 mb-2 text-red-500" />
        <h3 className="text-sm font-bold">Planner Dashboard Error</h3>
        <p className="mt-1 text-xs">{error}</p>
        <button
          type="button"
          onClick={fetchData}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const branchOptions: BranchOption[] = [
    { id: 'ALL', name: 'All Branches', code: 'ALL', region: 'Enterprise Scope' },
  ];





  return (
    <div className="space-y-4 pb-12">
      <Suspense fallback={null}>
        <PlannerWorkspaceSync onWorkspaceChange={setActiveWorkbench} />
      </Suspense>
      <FallbackSubNav
        navAriaLabel="Planner workbenches sub-navigation"
        items={plannerNavItems}
        activeId={activeWorkbench}
        onSelect={(id) => handleNavigate(id as WorkbenchId)}
      />

      {/* Topbar Command Header */}
      <header className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-[#080E29] px-6 py-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="font-bold text-[#FF5B00]">ZemiFix CMMS</span>
              <span aria-hidden="true">/</span>
              <span>Planner Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-white">
                {WORKBENCH_TITLES[activeWorkbench]}
              </span>
            </nav>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-white sm:text-2xl">
              {WORKBENCH_TITLES[activeWorkbench]}
            </h1>
            {data?.operatingMode && (
              <span className="rounded bg-white/10 px-2.5 py-0.5 text-[10px] text-slate-300 font-semibold border border-white/10">
                {data.operatingMode.activeMode.toUpperCase()} MODE
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-[#FF5B00]" />
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#FF5B00]" />
              {selectedBranch ?? 'Enterprise Scope'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (e.target.value.trim() && activeWorkbench === 'overview') {
                  setActiveWorkbench('dispatch');
                }
              }}
              placeholder="Search WO #, asset, tech..."
              className="h-9 w-48 lg:w-56 rounded-md border border-white/20 bg-white/10 pl-8 pr-7 text-xs text-white placeholder:text-slate-300 focus:bg-white focus:text-[#0F172A] focus:outline-none"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-2 top-2.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={fetchData}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white shadow-sm hover:bg-white/20 transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FF5B00]" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setNewWoOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-4 text-xs font-bold text-white shadow-md hover:bg-[#E65200] transition cursor-pointer"
          >
            <Plus className="h-4 w-4" /> New Work Order
          </button>
        </div>
      </header>

      {/* Operating Mode Realm Filter (Combined Mode Only) */}
      {data?.operatingMode?.activeMode === 'combined' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#FF5B00]" />
            <span className="text-xs font-bold text-[#0B1336]">Operational Realm Filter:</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'ALL', label: 'All Work' },
              { id: 'FACILITY', label: 'Facility Internal' },
              { id: 'CONTRACTOR', label: 'Customer Jobs' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRealmFilter(tab.id as any)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  realmFilter === tab.id
                    ? 'bg-[#0B1336] text-white shadow-xs'
                    : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Action Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 shadow-sm"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Workbench Content Viewport */}
      <main className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeWorkbench}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            {activeWorkbench === 'overview' && (
              <OverviewWorkbench
                branchLabel={selectedBranch ?? 'Enterprise Scope'}
                workOrders={filteredWorkOrders}
                technicians={mappedTechnicians}
                pmPlans={mappedPmPlans}
                requests={mappedRequests}
                conflicts={conflicts}
                onNavigate={handleNavigate}
                onAssignWorkOrder={(wo) => setAssignModalState({ wo })}
                onInspectWorkOrder={(wo) => setInspectWo(wo)}
                onInspectRequest={(req) => setTriageRequest(req)}
                onInspectTechnician={(tech) => setInspectTech(tech)}
                onExportCsv={() =>
                  exportDispatchCsv(filteredWorkOrders, selectedBranch ?? 'Enterprise')
                }
              />
            )}

            {activeWorkbench === 'dispatch' && (
              <DispatchWorkbench
                workOrders={filteredWorkOrders}
                technicians={mappedTechnicians}
                initialScope={dispatchPresetScope}
                globalSearch={globalSearch}
                onAssignWorkOrder={(wo) => setAssignModalState({ wo })}
                onInspectWorkOrder={(wo) => setInspectWo(wo)}
                onBulkAssign={handleBulkAssign}
              />
            )}

            {activeWorkbench === 'calendar' && (
              <CalendarWorkbench
                workOrders={filteredWorkOrders}
                technicians={mappedTechnicians}
                conflicts={conflicts}
                onInspectWorkOrder={(wo) => setInspectWo(wo)}
                onAssignWorkOrder={(wo, presetDate, presetHour) =>
                  setAssignModalState({ wo, presetDate, presetHour })
                }
              />
            )}

            {activeWorkbench === 'technicians' && (
              <TechnicianWorkloadWorkbench
                technicians={mappedTechnicians}
                workOrders={filteredWorkOrders}
                onInspectTechnician={(tech) => setInspectTech(tech)}
              />
            )}

            {activeWorkbench === 'pm' && (
              <PreventiveWorkbench
                pmPlans={mappedPmPlans}
                technicians={mappedTechnicians}
                onGenerateWorkOrder={handleGeneratePmWorkOrder}
                onInspectPlan={(plan) => setInspectPm(plan)}
              />
            )}

            {activeWorkbench === 'requests' && (
              <RequestTriageWorkbench
                requests={mappedRequests}
                onOpenTriageModal={(req) => setTriageRequest(req)}
                onQuickStatusChange={async (reqId, status) => {
                  if (status === 'UNDER_REVIEW') {
                    await handleDeferRequest(reqId, 'Marked as under review by planner');
                  }
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Interactive Modals & Slide-Over Drawers */}
      <AssignDispatchModal
        workOrder={assignModalState.wo}
        technicians={mappedTechnicians}
        allWorkOrders={filteredWorkOrders}
        presetDate={assignModalState.presetDate}
        presetHour={assignModalState.presetHour}
        onClose={() => setAssignModalState({ wo: null })}
        onConfirm={handleConfirmAssign}
      />

      <WorkOrderDetailDrawer
        workOrder={inspectWo}
        technicians={mappedTechnicians}
        onClose={() => setInspectWo(null)}
        onAssignClick={(wo) => setAssignModalState({ wo })}
        onStatusUpdate={handleStatusUpdate}
      />

      <TechnicianScheduleDrawer
        technician={inspectTech}
        workOrders={filteredWorkOrders}
        onClose={() => setInspectTech(null)}
        onInspectWorkOrder={(wo) => setInspectWo(wo)}
      />

      <PmPlanDrawer
        plan={inspectPm}
        technicians={mappedTechnicians}
        onClose={() => setInspectPm(null)}
        onGenerateWo={handleGeneratePmWorkOrder}
      />

      <RequestTriageModal
        request={triageRequest}
        technicians={mappedTechnicians}
        onClose={() => setTriageRequest(null)}
        onConvert={handleConvertRequest}
        onDefer={handleDeferRequest}
      />

      <NewWorkOrderModal
        open={newWoOpen}
        branches={branchOptions}
        technicians={mappedTechnicians}
        onClose={() => setNewWoOpen(false)}
        onCreate={handleCreateWorkOrder}
      />
    </div>
  );
};

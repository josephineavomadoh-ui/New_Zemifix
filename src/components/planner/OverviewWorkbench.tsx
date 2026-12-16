'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Clock,
  Download,
  Inbox,
  ShieldAlert,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import {
  formatShortDate,
  formatTimeRange,
  getSlaDeltaText,
  getTechnicianMetrics,
  getTodayIsoDate,
} from '@/src/lib/utils/plannerHelpers';
import {
  AvailabilityTag,
  PartsReadinessText,
  PmComplianceTag,
  PriorityTag,
} from '@/src/components/planner/uiPrimitives';
import type {
  MaintenanceRequestItem,
  PreventivePlan,
  ScheduleConflict,
  TechnicianProfile,
  WorkOrderItem,
  WorkbenchId,
} from '@/src/types/planner';

interface OverviewWorkbenchProps {
  branchLabel: string;
  workOrders: WorkOrderItem[];
  technicians: TechnicianProfile[];
  pmPlans: PreventivePlan[];
  requests: MaintenanceRequestItem[];
  conflicts: ScheduleConflict[];
  onNavigate: (tab: WorkbenchId, presetFilter?: string) => void;
  onAssignWorkOrder: (wo: WorkOrderItem) => void;
  onInspectWorkOrder: (wo: WorkOrderItem) => void;
  onInspectRequest: (req: MaintenanceRequestItem) => void;
  onInspectTechnician: (tech: TechnicianProfile) => void;
  onExportCsv: () => void;
}

export const OverviewWorkbench: React.FC<OverviewWorkbenchProps> = ({
  branchLabel,
  workOrders,
  technicians,
  pmPlans,
  requests,
  conflicts,
  onNavigate,
  onAssignWorkOrder,
  onInspectWorkOrder,
  onInspectRequest,
  onInspectTechnician,
  onExportCsv,
}) => {
  const todayIso = getTodayIsoDate();
  const openOrders = workOrders.filter((w) => w.status !== 'COMPLETED');
  const unassignedOrders = openOrders.filter((w) => !w.assignedTechId);
  const overdueOrders = openOrders.filter((w) => w.requiredDate < todayIso);
  const dueSoonOrders = openOrders.filter((w) => {
    const diff =
      (new Date(`${w.requiredDate}T00:00:00`).getTime() -
        new Date(`${todayIso}T00:00:00`).getTime()) /
      (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 2;
  });
  const scheduledTodayOrders = openOrders.filter(
    (w) => w.scheduledDate === todayIso
  );
  const pendingRequests = requests.filter(
    (r) => r.reviewStatus === 'SUBMITTED' || r.reviewStatus === 'UNDER_REVIEW'
  );
  const availableTechs = technicians.filter((t) => {
    if (!t.onShift) return false;
    const m = getTechnicianMetrics(t, workOrders, todayIso);
    return m.availability !== 'OVERLOADED';
  });

  const pmCompliantCount = pmPlans.filter(
    (p) => p.complianceStatus !== 'OVERDUE'
  ).length;
  const pmComplianceAvg =
    pmPlans.length > 0
      ? Math.round(
          pmPlans.reduce((acc, p) => acc + p.complianceRate, 0) / pmPlans.length
        )
      : 100;

  // Priority mix counts
  const priorityCounts = {
    EMERGENCY: openOrders.filter((w) => w.priority === 'EMERGENCY').length,
    HIGH: openOrders.filter((w) => w.priority === 'HIGH').length,
    MEDIUM: openOrders.filter((w) => w.priority === 'MEDIUM').length,
    LOW: openOrders.filter((w) => w.priority === 'LOW').length,
  };
  const correctiveCount = openOrders.filter(
    (w) => w.type === 'CORRECTIVE'
  ).length;
  const preventiveCount = openOrders.filter(
    (w) => w.type === 'PREVENTIVE'
  ).length;

  // Top urgent queue items for overview snapshot
  const urgentSnapshot = [...unassignedOrders]
    .sort((a, b) => {
      const rank = { EMERGENCY: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
      return rank[a.priority] - rank[b.priority];
    })
    .slice(0, 5);

  // KPI definitions (8 core operational metrics)
  const kpis: Array<{
    label: string;
    value: number;
    context: string;
    icon: React.ElementType;
    tone: 'navy' | 'rose' | 'amber' | 'orange' | 'emerald';
    onClick: () => void;
  }> = [
    {
      label: 'Maintenance Backlog',
      value: openOrders.length,
      context: `${correctiveCount} corrective · ${preventiveCount} PM`,
      icon: ClipboardList,
      tone: 'navy',
      onClick: () => onNavigate('dispatch', 'ALL'),
    },
    {
      label: 'Unassigned Work Orders',
      value: unassignedOrders.length,
      context: `${unassignedOrders.filter((w) => w.priority === 'EMERGENCY' || w.priority === 'HIGH').length} high/emergency awaiting`,
      icon: UserPlus,
      tone: unassignedOrders.length > 0 ? 'orange' : 'emerald',
      onClick: () => onNavigate('dispatch', 'UNASSIGNED'),
    },
    {
      label: 'Overdue Work Orders',
      value: overdueOrders.length,
      context: overdueOrders.length > 0 ? 'Past target completion date' : 'All work orders on schedule',
      icon: ShieldAlert,
      tone: overdueOrders.length > 0 ? 'rose' : 'emerald',
      onClick: () => onNavigate('dispatch', 'OVERDUE'),
    },
    {
      label: 'Due Soon (48h)',
      value: dueSoonOrders.length,
      context: 'Target date within 48 hours',
      icon: Clock,
      tone: dueSoonOrders.length > 0 ? 'amber' : 'navy',
      onClick: () => onNavigate('dispatch', 'DUE_SOON'),
    },
    {
      label: 'Scheduled Today',
      value: scheduledTodayOrders.length,
      context: `${conflicts.length} schedule conflict${conflicts.length === 1 ? '' : 's'} detected`,
      icon: Calendar,
      tone: conflicts.length > 0 ? 'amber' : 'navy',
      onClick: () => onNavigate('calendar'),
    },
    {
      label: 'Pending Requests',
      value: pendingRequests.length,
      context: 'QR & portal triage queue',
      icon: Inbox,
      tone: pendingRequests.length > 0 ? 'amber' : 'emerald',
      onClick: () => onNavigate('requests'),
    },
    {
      label: 'Active PM Plans',
      value: pmPlans.length,
      context: `${pmComplianceAvg}% compliance · ${pmCompliantCount}/${pmPlans.length} on track`,
      icon: CalendarCheck2,
      tone: pmPlans.some((p) => p.complianceStatus === 'OVERDUE') ? 'amber' : 'emerald',
      onClick: () => onNavigate('pm'),
    },
    {
      label: 'Available Technicians',
      value: availableTechs.length,
      context: `Of ${technicians.length} technicians in scope`,
      icon: Users,
      tone: 'navy',
      onClick: () => onNavigate('technicians'),
    },
  ];

  const iconToneMap = {
    navy: 'bg-slate-100 text-[#0B1336]',
    orange: 'bg-orange-50 text-[#FF5B00]',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  };

  const formattedDate = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Compact Command Header Strip */}
      <section className="flex flex-col gap-4 rounded-lg border border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
            Maintenance Planning & Dispatch Command
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
            <span className="font-mono tabular-nums text-slate-200">
              {formattedDate}
            </span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>{branchLabel}</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>Day Shift 07:00–17:00 GMT</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 bg-white/10 px-3 text-xs font-medium text-white transition hover:bg-white/15 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Dispatch CSV
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 text-xs font-semibold text-white transition hover:bg-[#E65200] whitespace-nowrap cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Open Schedule Grid
          </button>
        </div>
      </section>

      {/* Schedule Conflict Alert Strip (rendered when real overlap exists) */}
      {conflicts.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">
                {conflicts.length} Technician Schedule Conflict Detected:
              </span>{' '}
              <span>
                {conflicts[0].technicianName} is double-booked on{' '}
                <span className="font-mono tabular-nums">
                  {formatShortDate(conflicts[0].date)}
                </span>{' '}
                ({conflicts[0].overlapWindow}) between{' '}
                <span className="font-mono font-semibold">
                  {conflicts[0].woA.number}
                </span>{' '}
                and{' '}
                <span className="font-mono font-semibold">
                  {conflicts[0].woB.number}
                </span>
                .
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Resolve in Calendar
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 8-Metric Operational KPI Grid */}
      <section aria-label="Planner operational metrics">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.onClick}
                className="group flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-4 text-left transition hover:border-slate-300 hover:bg-slate-50/40 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {kpi.label}
                  </span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${iconToneMap[kpi.tone]}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                    {kpi.value}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF5B00]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 truncate text-[11px] text-slate-500">
                  {kpi.context}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split Operational Command Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Primary Column (8 cols): Priority Dispatch Snapshot & Today's Schedule */}
        <div className="space-y-6 xl:col-span-8">
          {/* Unassigned Priority Dispatch Snapshot */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-[#0B1336]">
                  Priority Dispatch Queue
                </h2>
                <p className="text-xs text-slate-500">
                  Unassigned work orders prioritized by SLA urgency and severity
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('dispatch', 'UNASSIGNED')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:text-[#D94D00] cursor-pointer"
              >
                View all ({unassignedOrders.length})
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {urgentSnapshot.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                All work orders in this branch scope are currently assigned.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {urgentSnapshot.map((wo) => {
                  const sla = getSlaDeltaText(wo.requiredDate, todayIso);
                  return (
                    <div
                      key={wo.id}
                      className="flex flex-col gap-3 px-5 py-3.5 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectWorkOrder(wo)}
                            className="font-mono text-xs font-bold text-[#0B1336] hover:text-[#FF5B00] cursor-pointer tabular-nums"
                          >
                            {wo.number}
                          </button>
                          <PriorityTag priority={wo.priority} />
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              sla.tone === 'overdue'
                                ? 'font-semibold text-rose-700'
                                : sla.tone === 'soon'
                                ? 'font-semibold text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {sla.text}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold text-[#0F172A]">
                          {wo.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          {wo.customerName && (
                            <span className="font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.2">
                              {wo.customerName} {wo.siteName ? `(${wo.siteName})` : ''}
                            </span>
                          )}
                          <span>{wo.assetName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{wo.branchName}</span>
                          <span aria-hidden="true">·</span>
                          <PartsReadinessText status={wo.partsStatus} />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onInspectWorkOrder(wo)}
                          className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onAssignWorkOrder(wo)}
                          className="inline-flex h-8 items-center gap-1 rounded-md bg-[#FF5B00] px-3 text-xs font-semibold text-white transition hover:bg-[#E65200] whitespace-nowrap cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          Dispatch
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Execution Timeline */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-[#0B1336]">
                  Today&apos;s Scheduled Execution ({scheduledTodayOrders.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Corrective and preventive tasks scheduled for today
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:text-[#D94D00] cursor-pointer"
              >
                Day Schedule
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {scheduledTodayOrders.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                No jobs scheduled for today in this branch scope.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {scheduledTodayOrders
                  .slice()
                  .sort((a, b) => (a.startHour ?? 9) - (b.startHour ?? 9))
                  .slice(0, 6)
                  .map((wo) => {
                    const tech = technicians.find(
                      (t) => t.id === wo.assignedTechId
                    );
                    const hasConflict = conflicts.some(
                      (c) => c.woA.id === wo.id || c.woB.id === wo.id
                    );
                    return (
                      <div
                        key={wo.id}
                        onClick={() => onInspectWorkOrder(wo)}
                        className="flex flex-col gap-2 px-5 py-3 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="mt-0.5 w-24 shrink-0 font-mono text-[11px] font-semibold text-[#0B1336] tabular-nums">
                            {formatTimeRange(wo.startHour, wo.durationHours)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                {wo.number}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500">
                                {wo.type === 'PREVENTIVE' ? 'PM' : 'Corrective'}
                              </span>
                              {hasConflict && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                  <AlertTriangle className="h-3 w-3" />
                                  Time Overlap
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs font-medium text-[#0F172A]">
                              {wo.title}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 pl-27 sm:pl-0">
                          <span className="text-xs text-slate-600">
                            {tech?.name ?? 'Unassigned'}
                          </span>
                          <PriorityTag priority={wo.priority} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        </div>

        {/* Right Rail (4 cols): Priority Mix, Technician Capacity, Triage & PM Alerts */}
        <div className="space-y-6 xl:col-span-4">
          {/* Backlog Priority Breakdown */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
            <h2 className="text-sm font-bold text-[#0B1336]">
              Open Backlog by Priority
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Distribution across {openOrders.length} active work orders
            </p>

            {/* Stacked Proportional Bar */}
            <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-sm bg-slate-100">
              {openOrders.length > 0 && (
                <>
                  <div
                    style={{
                      width: `${(priorityCounts.EMERGENCY / openOrders.length) * 100}%`,
                    }}
                    className="bg-rose-600"
                    title={`Emergency: ${priorityCounts.EMERGENCY}`}
                  />
                  <div
                    style={{
                      width: `${(priorityCounts.HIGH / openOrders.length) * 100}%`,
                    }}
                    className="bg-[#FF5B00]"
                    title={`High: ${priorityCounts.HIGH}`}
                  />
                  <div
                    style={{
                      width: `${(priorityCounts.MEDIUM / openOrders.length) * 100}%`,
                    }}
                    className="bg-amber-500"
                    title={`Medium: ${priorityCounts.MEDIUM}`}
                  />
                  <div
                    style={{
                      width: `${(priorityCounts.LOW / openOrders.length) * 100}%`,
                    }}
                    className="bg-slate-400"
                    title={`Low: ${priorityCounts.LOW}`}
                  />
                </>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Emergency', count: priorityCounts.EMERGENCY, dot: 'bg-rose-600' },
                { label: 'High', count: priorityCounts.HIGH, dot: 'bg-[#FF5B00]' },
                { label: 'Medium', count: priorityCounts.MEDIUM, dot: 'bg-amber-500' },
                { label: 'Low', count: priorityCounts.LOW, dot: 'bg-slate-400' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                >
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`h-2 w-2 rounded-xs ${item.dot}`} />
                    {item.label}
                  </span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Technician Capacity Snapshot */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-[#0B1336]">
                  Technician Load
                </h2>
                <p className="text-xs text-slate-500">
                  Today&apos;s shift allocation
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('technicians')}
                className="text-xs font-semibold text-[#FF5B00] hover:text-[#D94D00] cursor-pointer"
              >
                All ({technicians.length})
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {technicians.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No active technicians in scope.
                </div>
              ) : (
                technicians.slice(0, 5).map((tech) => {
                  const m = getTechnicianMetrics(tech, workOrders, todayIso);
                  const barColor =
                    m.utilizationPct >= 95
                      ? 'bg-rose-600'
                      : m.utilizationPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-600';
                  return (
                    <button
                      key={tech.id}
                      type="button"
                      onClick={() => onInspectTechnician(tech)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-slate-50/70 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[#0F172A]">
                            {tech.name}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                            {m.activeCount} WOs · {m.todayHours}h/{tech.shiftCapacityHours}h
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              style={{ width: `${Math.min(m.utilizationPct, 100)}%` }}
                              className={`h-full ${barColor}`}
                            />
                          </div>
                          <AvailabilityTag availability={m.availability} />
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Pending Triage & Overdue PM Alerts */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#0B1336]">
                Triage & PM Attention
              </h2>
              <Wrench className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>

            <div className="divide-y divide-slate-100">
              {pendingRequests.length === 0 && pmPlans.filter((p) => p.complianceStatus === 'OVERDUE').length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No urgent requests or overdue PM plans requiring immediate triage.
                </div>
              ) : (
                <>
                  {pendingRequests.slice(0, 2).map((req) => (
                    <div
                      key={req.id}
                      onClick={() => onInspectRequest(req)}
                      className="px-5 py-3 transition hover:bg-slate-50/70 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#0B1336] tabular-nums">
                          {req.reference}
                        </span>
                        <PriorityTag priority={req.priority} />
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-[#0F172A]">
                        {req.description}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {req.assetName} · {req.source}
                      </p>
                    </div>
                  ))}

                  {pmPlans
                    .filter((p) => p.complianceStatus === 'OVERDUE')
                    .slice(0, 2)
                    .map((pm) => (
                      <div
                        key={pm.id}
                        onClick={() => onNavigate('pm')}
                        className="px-5 py-3 transition hover:bg-slate-50/70 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#0B1336] tabular-nums">
                            {pm.code}
                          </span>
                          <PmComplianceTag status={pm.complianceStatus} />
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-[#0F172A]">
                          {pm.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-rose-700 tabular-nums">
                          Due {formatShortDate(pm.nextServicingDate)}
                        </p>
                      </div>
                    ))}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

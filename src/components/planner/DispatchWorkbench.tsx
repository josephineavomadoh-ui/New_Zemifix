'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  Calendar,
  CheckCircle2,
  Eye,
  Filter,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import {
  formatShortDate,
  getSlaDeltaText,
  getTodayIsoDate,
} from '@/src/lib/utils/plannerHelpers';
import {
  PartsReadinessText,
  PriorityTag,
  WorkOrderStatusTag,
} from '@/src/components/planner/uiPrimitives';
import type {
  PriorityLevel,
  TechnicianProfile,
  WorkOrderItem,
  WorkOrderStatus,
} from '@/src/types/planner';

export type DispatchScope =
  | 'ALL'
  | 'UNASSIGNED'
  | 'OVERDUE'
  | 'URGENT'
  | 'DUE_SOON';

interface DispatchWorkbenchProps {
  workOrders: WorkOrderItem[];
  technicians: TechnicianProfile[];
  initialScope?: DispatchScope;
  globalSearch?: string;
  onAssignWorkOrder: (wo: WorkOrderItem) => void;
  onInspectWorkOrder: (wo: WorkOrderItem) => void;
  onBulkAssign: (woIds: string[], techId: string) => void;
}

export const DispatchWorkbench: React.FC<DispatchWorkbenchProps> = ({
  workOrders,
  technicians,
  initialScope = 'ALL',
  globalSearch = '',
  onAssignWorkOrder,
  onInspectWorkOrder,
  onBulkAssign,
}) => {
  const [scope, setScope] = useState<DispatchScope>(initialScope);
  const [localSearch, setLocalSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkOrderStatus>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTechId, setBulkTechId] = useState('');

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  const techMap = useMemo(
    () => new Map(technicians.map((t) => [t.id, t])),
    [technicians]
  );

  const todayIso = getTodayIsoDate();

  const openOrders = useMemo(
    () => workOrders.filter((w) => w.status !== 'COMPLETED'),
    [workOrders]
  );

  const scopeCounts = useMemo(() => {
    const isDueSoon = (d: string) => {
      const diff =
        (new Date(`${d}T00:00:00`).getTime() -
          new Date(`${todayIso}T00:00:00`).getTime()) /
        (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 2;
    };
    return {
      ALL: openOrders.length,
      UNASSIGNED: openOrders.filter((w) => !w.assignedTechId).length,
      OVERDUE: openOrders.filter((w) => w.requiredDate < todayIso).length,
      URGENT: openOrders.filter(
        (w) => w.priority === 'EMERGENCY' || w.priority === 'HIGH'
      ).length,
      DUE_SOON: openOrders.filter((w) => isDueSoon(w.requiredDate)).length,
    };
  }, [openOrders, todayIso]);

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    return openOrders
      .filter((wo) => {
        if (scope === 'UNASSIGNED' && wo.assignedTechId) return false;
        if (scope === 'OVERDUE' && wo.requiredDate >= todayIso) return false;
        if (
          scope === 'URGENT' &&
          wo.priority !== 'EMERGENCY' &&
          wo.priority !== 'HIGH'
        ) {
          return false;
        }
        if (scope === 'DUE_SOON') {
          const diff =
            (new Date(`${wo.requiredDate}T00:00:00`).getTime() -
              new Date(`${todayIso}T00:00:00`).getTime()) /
            (1000 * 60 * 60 * 24);
          if (diff < 0 || diff > 2) return false;
        }
        if (priorityFilter !== 'ALL' && wo.priority !== priorityFilter) {
          return false;
        }
        if (statusFilter !== 'ALL' && wo.status !== statusFilter) {
          return false;
        }
        if (q) {
          const tech = wo.assignedTechId ? techMap.get(wo.assignedTechId) : null;
          const haystack = [
            wo.number,
            wo.title,
            wo.assetName,
            wo.assetTag,
            wo.branchName,
            tech?.name ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aUnassigned = a.assignedTechId ? 1 : 0;
        const bUnassigned = b.assignedTechId ? 1 : 0;
        if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
        const rank: Record<PriorityLevel, number> = {
          EMERGENCY: 0,
          HIGH: 1,
          MEDIUM: 2,
          LOW: 3,
        };
        if (rank[a.priority] !== rank[b.priority]) {
          return rank[a.priority] - rank[b.priority];
        }
        return a.requiredDate.localeCompare(b.requiredDate);
      });
  }, [openOrders, scope, priorityFilter, statusFilter, localSearch, globalSearch, techMap, todayIso]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length && filtered.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((w) => w.id));
    }
  };

  const handleBulkSubmit = () => {
    if (!bulkTechId || selectedIds.length === 0) return;
    onBulkAssign(selectedIds, bulkTechId);
    setSelectedIds([]);
    setBulkTechId('');
  };

  const resetFilters = () => {
    setScope('ALL');
    setLocalSearch('');
    setPriorityFilter('ALL');
    setStatusFilter('ALL');
  };

  const scopeTabs: Array<{ id: DispatchScope; label: string }> = [
    { id: 'ALL', label: 'All Open' },
    { id: 'UNASSIGNED', label: 'Unassigned' },
    { id: 'OVERDUE', label: 'Overdue' },
    { id: 'URGENT', label: 'Emergency & High' },
    { id: 'DUE_SOON', label: 'Due Soon (48h)' },
  ];

  return (
    <div className="space-y-4">
      {/* Segmented Queue Scope + Filter Toolbar */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented Scope Buttons */}
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#F1F5F9] p-1">
            {scopeTabs.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B1336] font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {scopeCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Filter by WO #, title, asset..."
                aria-label="Filter dispatch queue"
                className="h-9 w-full sm:w-52 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#FF5B00] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)
              }
              aria-label="Filter by priority"
              className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
            >
              <option value="ALL">Priority: All</option>
              <option value="EMERGENCY">Emergency</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | WorkOrderStatus)
              }
              aria-label="Filter by status"
              className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
            >
              <option value="ALL">Status: All</option>
              <option value="OPEN">Open</option>
              <option value="APPROVED">Approved</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="ON_HOLD">On Hold</option>
            </select>

            {(scope !== 'ALL' ||
              priorityFilter !== 'ALL' ||
              statusFilter !== 'ALL' ||
              localSearch) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E2E8F0] px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Bulk Dispatch Action Bar (visible when rows selected) */}
        {selectedIds.length > 0 && (
          <div className="flex flex-col gap-2.5 rounded-md border border-[#0B1336]/15 bg-[#F8FAFC] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1336]">
              <Filter className="h-3.5 w-3.5 text-[#FF5B00]" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {selectedIds.length}
              </span>{' '}
              work order{selectedIds.length === 1 ? '' : 's'} selected for batch dispatch
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkTechId}
                onChange={(e) => setBulkTechId(e.target.value)}
                aria-label="Select technician for bulk assignment"
                className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs text-slate-800 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
              >
                <option value="">Assign technician...</option>
                {technicians
                  .filter((t) => t.onShift)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.trade})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!bulkTechId}
                onClick={handleBulkSubmit}
                className="h-8 rounded-md bg-[#FF5B00] px-3 text-xs font-semibold text-white transition hover:bg-[#E65200] disabled:opacity-40 cursor-pointer"
              >
                Dispatch Selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Queue Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[#E2E8F0] bg-white px-6 py-14 text-center">
          <CheckCircle2
            className="mx-auto h-9 w-9 text-emerald-600"
            aria-hidden="true"
          />
          <h3 className="mt-3 text-sm font-bold text-[#0B1336]">
            No matching work orders in queue
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Adjust active scope tabs or clear search filters to inspect all open work orders.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0B1336] px-4 text-xs font-semibold text-white hover:bg-[#16204E] cursor-pointer"
          >
            Show All Open Work Orders
          </button>
        </div>
      ) : (
        <>
          {/* Desktop High-Density Operational Table (>= md) */}
          <div className="hidden md:block overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-600">
                    <th className="w-10 px-3.5 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Select all visible work orders"
                        checked={
                          selectedIds.length === filtered.length &&
                          filtered.length > 0
                        }
                        onChange={toggleSelectAll}
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-[#FF5B00] cursor-pointer"
                      />
                    </th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Work Order</th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Priority</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Asset</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Branch</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Required Date</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Technician</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      Dispatch Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((wo) => {
                    const tech = wo.assignedTechId
                      ? techMap.get(wo.assignedTechId)
                      : null;
                    const sla = getSlaDeltaText(wo.requiredDate, todayIso);
                    const isSelected = selectedIds.includes(wo.id);
                    return (
                      <tr
                        key={wo.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-orange-50/40'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="px-3.5 py-3 align-top">
                          <input
                            type="checkbox"
                            aria-label={`Select ${wo.number}`}
                            checked={isSelected}
                            onChange={() => toggleSelect(wo.id)}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-[#FF5B00] cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectWorkOrder(wo)}
                            className="font-mono text-xs font-bold text-[#0B1336] hover:text-[#FF5B00] tabular-nums cursor-pointer"
                          >
                            {wo.number}
                          </button>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {wo.type === 'PREVENTIVE' ? 'Preventive' : 'Corrective'}
                          </p>
                        </td>
                        <td className="max-w-[260px] px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => onInspectWorkOrder(wo)}
                            className="line-clamp-1 text-left text-xs font-semibold text-[#0F172A] hover:text-[#FF5B00] cursor-pointer"
                            title={wo.title}
                          >
                            {wo.title}
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            {wo.customerName && (
                              <span className="inline-flex items-center rounded bg-blue-50 px-1.5 py-0.2 text-[10px] font-semibold text-blue-800 border border-blue-200">
                                {wo.customerName}
                                {wo.siteName ? ` (${wo.siteName})` : ''}
                              </span>
                            )}
                            <PartsReadinessText status={wo.partsStatus} />
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {wo.durationHours}h est
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <PriorityTag priority={wo.priority} />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="font-medium text-[#0F172A] whitespace-nowrap">
                            {wo.assetName}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {wo.assetTag}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top text-slate-600 whitespace-nowrap">
                          {wo.branchName}
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <p className="font-mono text-xs text-[#0F172A] tabular-nums">
                            {formatShortDate(wo.requiredDate)}
                          </p>
                          <p
                            className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                              sla.tone === 'overdue'
                                ? 'font-semibold text-rose-700'
                                : sla.tone === 'soon'
                                ? 'font-semibold text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {sla.text}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          {tech ? (
                            <div>
                              <p className="font-medium text-[#0F172A]">
                                {tech.name}
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                                {wo.scheduledDate
                                  ? formatShortDate(wo.scheduledDate)
                                  : 'Date TBD'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-700">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <WorkOrderStatusTag status={wo.status} />
                        </td>
                        <td className="px-3.5 py-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onInspectWorkOrder(wo)}
                              aria-label={`Inspect ${wo.number}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0B1336] cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onAssignWorkOrder(wo)}
                              className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                                wo.assignedTechId
                                  ? 'border border-[#E2E8F0] bg-white text-[#0B1336] hover:bg-slate-50'
                                  : 'bg-[#FF5B00] text-white hover:bg-[#E65200]'
                              }`}
                            >
                              {wo.assignedTechId ? (
                                <>
                                  <Calendar
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Reassign
                                </>
                              ) : (
                                <>
                                  <UserPlus
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Assign Tech
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Adaptive Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {filtered.map((wo) => {
              const tech = wo.assignedTechId
                ? techMap.get(wo.assignedTechId)
                : null;
              const sla = getSlaDeltaText(wo.requiredDate, todayIso);
              return (
                <article
                  key={wo.id}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => onInspectWorkOrder(wo)}
                        className="font-mono text-xs font-bold text-[#0B1336] tabular-nums"
                      >
                        {wo.number}
                      </button>
                      <span className="ml-2 text-[11px] text-slate-500">
                        {wo.type === 'PREVENTIVE' ? 'PM' : 'Corrective'}
                      </span>
                    </div>
                    <PriorityTag priority={wo.priority} />
                  </div>

                  <p className="text-sm font-semibold text-[#0F172A] leading-snug">
                    {wo.title}
                  </p>

                  {wo.customerName && (
                    <p className="text-xs text-blue-800 font-semibold bg-blue-50 border border-blue-200 px-2 py-0.5 rounded w-fit">
                      {wo.customerName} {wo.siteName ? `· ${wo.siteName}` : ''}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-500">Asset</p>
                      <p className="font-medium text-[#0F172A] truncate">
                        {wo.assetName}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Branch</p>
                      <p className="font-medium text-[#0F172A] truncate">
                        {wo.branchName}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Required Date</p>
                      <p className="font-mono text-xs text-[#0F172A] tabular-nums">
                        {formatShortDate(wo.requiredDate)}{' '}
                        <span
                          className={
                            sla.tone === 'overdue'
                              ? 'text-rose-700 font-semibold'
                              : sla.tone === 'soon'
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-500'
                          }
                        >
                          ({sla.text})
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Technician</p>
                      <p className="font-medium text-[#0F172A] truncate">
                        {tech?.name ?? 'Unassigned'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <WorkOrderStatusTag status={wo.status} />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectWorkOrder(wo)}
                        className="h-9 rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onAssignWorkOrder(wo)}
                        className="h-9 rounded-md bg-[#FF5B00] px-3.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        {wo.assignedTechId ? 'Reassign' : 'Assign'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

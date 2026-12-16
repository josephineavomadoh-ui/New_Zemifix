'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  Phone,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { getTechnicianMetrics } from '@/src/lib/utils/plannerHelpers';
import { AvailabilityTag } from '@/src/components/planner/uiPrimitives';
import type {
  TechnicianAvailability,
  TechnicianProfile,
  WorkOrderItem,
} from '@/src/types/planner';

interface TechnicianWorkloadWorkbenchProps {
  technicians: TechnicianProfile[];
  workOrders: WorkOrderItem[];
  onInspectTechnician: (tech: TechnicianProfile) => void;
}

export const TechnicianWorkloadWorkbench: React.FC<
  TechnicianWorkloadWorkbenchProps
> = ({ technicians, workOrders, onInspectTechnician }) => {
  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<
    'ALL' | TechnicianAvailability
  >('ALL');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'table'>('grid');

  const enriched = useMemo(() => {
    return technicians
      .map((tech) => ({
        tech,
        metrics: getTechnicianMetrics(tech, workOrders),
      }))
      .filter(({ tech, metrics }) => {
        if (
          availabilityFilter !== 'ALL' &&
          metrics.availability !== availabilityFilter
        ) {
          return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          const hay = `${tech.name} ${tech.trade} ${tech.branchName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.metrics.utilizationPct - a.metrics.utilizationPct);
  }, [technicians, workOrders, search, availabilityFilter]);

  const summary = useMemo(() => {
    const all = technicians.map((t) => ({
      t,
      m: getTechnicianMetrics(t, workOrders),
    }));
    const onShift = all.filter((x) => x.t.onShift);
    const totalCapacity = onShift.reduce(
      (s, x) => s + x.t.shiftCapacityHours,
      0
    );
    const totalScheduled = onShift.reduce((s, x) => s + x.m.todayHours, 0);
    const overloadedCount = all.filter(
      (x) => x.m.availability === 'OVERLOADED'
    ).length;
    const availableCount = all.filter(
      (x) =>
        x.m.availability === 'AVAILABLE' || x.m.availability === 'MODERATE'
    ).length;

    return {
      total: technicians.length,
      onShiftCount: onShift.length,
      availableCount,
      overloadedCount,
      avgUtil:
        totalCapacity > 0
          ? Math.round((totalScheduled / totalCapacity) * 100)
          : 0,
      totalScheduled,
      totalCapacity,
    };
  }, [technicians, workOrders]);

  return (
    <div className="space-y-4">
      {/* Capacity Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>On-Shift Roster</span>
            <UserCheck className="h-4 w-4 text-[#0B1336]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.onShiftCount}
            <span className="text-sm font-normal text-slate-400">
              /{summary.total}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Active field technicians
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Ready for Dispatch</span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-600"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.availableCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Capacity below 80% today
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Shift Utilization</span>
            <Clock className="h-4 w-4 text-[#FF5B00]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.avgUtil}%
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
            {summary.totalScheduled}h / {summary.totalCapacity}h scheduled
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Overallocated</span>
            <ShieldAlert
              className={`h-4 w-4 ${
                summary.overloadedCount > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.overloadedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Exceeding 8h daily shift cap
          </p>
        </div>
      </div>

      {/* Filter & Layout Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, trade, branch..."
              aria-label="Search technicians"
              className="h-9 w-56 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={availabilityFilter}
            onChange={(e) =>
              setAvailabilityFilter(
                e.target.value as 'ALL' | TechnicianAvailability
              )
            }
            aria-label="Filter by technician availability"
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
          >
            <option value="ALL">Availability: All</option>
            <option value="AVAILABLE">Available</option>
            <option value="MODERATE">Moderate Load</option>
            <option value="NEAR_CAPACITY">Near Capacity</option>
            <option value="OVERLOADED">Overloaded</option>
            <option value="OFF_SHIFT">Off Shift</option>
          </select>
        </div>

        <div className="flex items-center gap-1 self-start rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 sm:self-auto">
          <button
            type="button"
            onClick={() => setLayoutMode('grid')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              layoutMode === 'grid'
                ? 'bg-[#080E29] text-white'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('table')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              layoutMode === 'table'
                ? 'bg-[#080E29] text-white'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            Table
          </button>
        </div>
      </div>

      {/* Cards View */}
      {layoutMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {enriched.map(({ tech, metrics }) => {
            const barColor =
              metrics.utilizationPct >= 95
                ? 'bg-rose-600'
                : metrics.utilizationPct >= 75
                ? 'bg-amber-500'
                : 'bg-emerald-600';
            return (
              <article
                key={tech.id}
                className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-5 transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#080E29] text-xs font-bold text-white">
                        {tech.initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-[#0B1336]">
                          {tech.name}
                        </h3>
                        <p className="truncate text-xs text-slate-600">
                          {tech.trade}
                        </p>
                      </div>
                    </div>
                    <AvailabilityTag availability={metrics.availability} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                    <span>{tech.branchName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Shift {tech.shiftWindow}
                    </span>
                  </div>

                  {/* Workload Progress */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600">
                        Today&apos;s Scheduled Load
                      </span>
                      <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                        {metrics.todayHours}h / {tech.shiftCapacityHours}h (
                        {metrics.utilizationPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{
                          width: `${Math.min(metrics.utilizationPct, 100)}%`,
                        }}
                        className={`h-full transition-all ${barColor}`}
                      />
                    </div>
                  </div>

                  {/* Active Work Orders Breakdown */}
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                    <div>
                      <p className="text-[11px] text-slate-500">Active WOs</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1336] tabular-nums">
                        {metrics.activeCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Today</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1336] tabular-nums">
                        {metrics.todayCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Week Hours</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1336] tabular-nums">
                        {tech.weeklyBookedHours}/{tech.weeklyCapacityHours}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums">
                    <Phone className="h-3 w-3" aria-hidden="true" />
                    {tech.phone}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectTechnician(tech)}
                    className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0B1336] transition hover:border-[#FF5B00] hover:bg-[#FF5B00] hover:text-white cursor-pointer"
                  >
                    View Assignments
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Capacity Table View */
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Technician</th>
                  <th className="px-3 py-2.5">Branch & Shift</th>
                  <th className="px-3 py-2.5 text-right">Active WOs</th>
                  <th className="px-3 py-2.5 text-right">Scheduled Today</th>
                  <th className="px-3 py-2.5 w-44">Capacity Load</th>
                  <th className="px-3 py-2.5">Availability</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enriched.map(({ tech, metrics }) => {
                  const barColor =
                    metrics.utilizationPct >= 95
                      ? 'bg-rose-600'
                      : metrics.utilizationPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-600';
                  return (
                    <tr key={tech.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0B1336]">
                          {tech.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{tech.trade}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-slate-700">{tech.branchName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {tech.shiftWindow}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-bold text-[#0F172A] tabular-nums">
                        {metrics.activeCount}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums">
                        {metrics.todayHours}h / {tech.shiftCapacityHours}h
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              style={{
                                width: `${Math.min(metrics.utilizationPct, 100)}%`,
                              }}
                              className={`h-full ${barColor}`}
                            />
                          </div>
                          <span className="w-9 text-right font-mono text-[11px] font-semibold tabular-nums">
                            {metrics.utilizationPct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <AvailabilityTag availability={metrics.availability} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTechnician(tech)}
                          className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0B1336] hover:bg-slate-50 cursor-pointer"
                        >
                          Schedule
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

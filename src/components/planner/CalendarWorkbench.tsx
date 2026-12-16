'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import {
  formatShortDate,
  formatTimeRange,
  getTodayIsoDate,
} from '@/src/lib/utils/plannerHelpers';
import { PriorityTag } from '@/src/components/planner/uiPrimitives';
import type {
  CalendarViewMode,
  MaintenanceType,
  ScheduleConflict,
  TechnicianProfile,
  WorkOrderItem,
} from '@/src/types/planner';

interface CalendarWorkbenchProps {
  workOrders: WorkOrderItem[];
  technicians: TechnicianProfile[];
  conflicts: ScheduleConflict[];
  onInspectWorkOrder: (wo: WorkOrderItem) => void;
  onAssignWorkOrder: (wo: WorkOrderItem, presetDate?: string, presetHour?: number) => void;
}

const HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

function getMonday(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

export const CalendarWorkbench: React.FC<CalendarWorkbenchProps> = ({
  workOrders,
  technicians,
  conflicts,
  onInspectWorkOrder,
  onAssignWorkOrder,
}) => {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<string>(getTodayIsoDate());
  const [typeFilter, setTypeFilter] = useState<'ALL' | MaintenanceType>('ALL');
  const [techFilter, setTechFilter] = useState<string>('ALL');

  const techMap = useMemo(
    () => new Map(technicians.map((t) => [t.id, t])),
    [technicians]
  );

  const visibleScheduled = useMemo(() => {
    return workOrders.filter((wo) => {
      if (!wo.scheduledDate || wo.status === 'COMPLETED') return false;
      if (typeFilter !== 'ALL' && wo.type !== typeFilter) return false;
      if (techFilter !== 'ALL' && wo.assignedTechId !== techFilter) return false;
      return true;
    });
  }, [workOrders, typeFilter, techFilter]);

  const unscheduledReady = useMemo(() => {
    return workOrders.filter(
      (wo) =>
        (!wo.scheduledDate || !wo.assignedTechId) && wo.status !== 'COMPLETED'
    );
  }, [workOrders]);

  const navigatePeriod = (dir: -1 | 1) => {
    if (viewMode === 'day') {
      setAnchorDate((d) => addDays(d, dir));
    } else if (viewMode === 'week') {
      setAnchorDate((d) => addDays(d, dir * 7));
    } else {
      const d = new Date(`${anchorDate}T00:00:00`);
      d.setMonth(d.getMonth() + dir);
      setAnchorDate(d.toISOString().slice(0, 10));
    }
  };

  const weekDays = useMemo(() => {
    const mon = getMonday(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  }, [anchorDate]);

  const monthMatrix = useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00`);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay() === 0 ? 6 : firstOfMonth.getDay() - 1;
    const gridStart = new Date(year, month, 1 - startOffset);
    return {
      monthLabel: base.toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
      }),
      activeMonth: month,
      days: Array.from({ length: 35 }, (_, idx) => {
        const d = new Date(gridStart);
        d.setDate(gridStart.getDate() + idx);
        return {
          iso: d.toISOString().slice(0, 10),
          dayNum: d.getDate(),
          inCurrentMonth: d.getMonth() === month,
        };
      }),
    };
  }, [anchorDate]);

  const periodHeading = useMemo(() => {
    if (viewMode === 'day') {
      return new Date(`${anchorDate}T00:00:00`).toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
    if (viewMode === 'week') {
      return `${formatShortDate(weekDays[0])} – ${formatShortDate(weekDays[6])}`;
    }
    return monthMatrix.monthLabel;
  }, [viewMode, anchorDate, weekDays, monthMatrix]);

  const eventStyle = (wo: WorkOrderItem) => {
    if (wo.priority === 'EMERGENCY') {
      return 'border-rose-300 bg-rose-50/90 text-rose-950';
    }
    if (wo.type === 'PREVENTIVE') {
      return 'border-emerald-300 bg-emerald-50/80 text-emerald-950';
    }
    if (wo.priority === 'HIGH') {
      return 'border-orange-300 bg-orange-50/90 text-slate-900';
    }
    return 'border-slate-300 bg-slate-50 text-slate-900';
  };

  return (
    <div className="space-y-4">
      {/* Calendar Control Bar */}
      <section className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Period Navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white">
            <button
              type="button"
              onClick={() => navigatePeriod(-1)}
              aria-label="Previous period"
              className="flex h-9 w-9 items-center justify-center border-r border-[#E2E8F0] text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(getTodayIsoDate())}
              className="h-9 px-3 text-xs font-semibold text-[#0B1336] hover:bg-slate-50 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigatePeriod(1)}
              aria-label="Next period"
              className="flex h-9 w-9 items-center justify-center border-l border-[#E2E8F0] text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <h2 className="ml-1 text-sm font-bold text-[#0B1336] tabular-nums">
            {periodHeading}
          </h2>
        </div>

        {/* Right: Filters + Day/Week/Month Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md bg-[#F1F5F9] p-1">
            {(
              [
                { id: 'ALL', label: 'All Work' },
                { id: 'CORRECTIVE', label: 'Corrective' },
                { id: 'PREVENTIVE', label: 'Preventive' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === opt.id
                    ? 'bg-white text-[#0B1336] font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            aria-label="Filter calendar by technician"
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Technicians</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            {(['day', 'week', 'month'] as CalendarViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  viewMode === mode
                    ? 'bg-[#080E29] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Legend + Conflict Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-rose-400 bg-rose-100" />
            Emergency Corrective
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-orange-400 bg-orange-100" />
            High Priority Corrective
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-emerald-400 bg-emerald-100" />
            Preventive Maintenance (PM)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-100" />
            Standard Corrective
          </span>
        </div>
        {conflicts.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setAnchorDate(conflicts[0].date);
              setViewMode('day');
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:text-[#FF5B00] cursor-pointer"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            {conflicts.length} scheduling conflict ({conflicts[0].technicianName} on{' '}
            {formatShortDate(conflicts[0].date)}) — Jump to Day View
          </button>
        )}
      </div>

      {/* Main Calendar Area + Unscheduled Sidebar */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Calendar Canvas (9 cols on xl) */}
        <div className="xl:col-span-9 rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
          {/* ===================== DAY VIEW (Resource Lanes) ===================== */}
          {viewMode === 'day' && (
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-[180px_1fr] border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-600">
                  <div className="border-r border-[#E2E8F0] px-3.5 py-2.5">
                    Technician Lane
                  </div>
                  <div className="grid grid-cols-12">
                    {HOURS.map((hr) => (
                      <div
                        key={hr}
                        className="border-r border-slate-200/70 px-1.5 py-2.5 text-center font-mono tabular-nums last:border-r-0"
                      >
                        {String(hr).padStart(2, '0')}:00
                      </div>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {technicians
                    .filter((t) => techFilter === 'ALL' || t.id === techFilter)
                    .map((tech) => {
                      const dayJobs = visibleScheduled.filter(
                        (wo) =>
                          wo.assignedTechId === tech.id &&
                          wo.scheduledDate === anchorDate
                      );
                      const techHasConflict = conflicts.some(
                        (c) =>
                          c.technicianId === tech.id && c.date === anchorDate
                      );
                      return (
                        <div
                          key={tech.id}
                          className="grid grid-cols-[180px_1fr] min-h-[76px]"
                        >
                          <div className="border-r border-[#E2E8F0] bg-white px-3.5 py-3">
                            <p className="truncate text-xs font-semibold text-[#0B1336]">
                              {tech.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {tech.trade}
                            </p>
                            {techHasConflict && (
                              <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                                <AlertTriangle className="h-3 w-3" />
                                Overlap
                              </p>
                            )}
                          </div>

                          <div className="relative bg-white p-2">
                            <div className="pointer-events-none absolute inset-0 grid grid-cols-12">
                              {HOURS.map((hr) => (
                                <div
                                  key={hr}
                                  className="border-r border-slate-100 last:border-r-0"
                                />
                              ))}
                            </div>

                            {dayJobs.length === 0 ? (
                              <div className="relative flex h-full items-center justify-center text-[11px] text-slate-400">
                                {tech.onShift
                                  ? 'No tasks scheduled for this date'
                                  : 'Off Shift'}
                              </div>
                            ) : (
                              <div className="relative space-y-1.5">
                                {dayJobs.map((wo) => {
                                  const startOffset = Math.max(
                                    0,
                                    ((wo.startHour ?? 8) - 7) / 12
                                  );
                                  const widthPct = Math.min(
                                    100 - startOffset * 100,
                                    (wo.durationHours / 12) * 100
                                  );
                                  return (
                                    <button
                                      key={wo.id}
                                      type="button"
                                      onClick={() => onInspectWorkOrder(wo)}
                                      style={{
                                        marginLeft: `${startOffset * 100}%`,
                                        width: `${Math.max(widthPct, 18)}%`,
                                      }}
                                      className={`block rounded border px-2.5 py-1.5 text-left transition hover:shadow-sm cursor-pointer ${eventStyle(
                                        wo
                                      )}`}
                                    >
                                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-semibold tabular-nums">
                                        <span>{wo.number}</span>
                                        <span>
                                          {formatTimeRange(
                                            wo.startHour,
                                            wo.durationHours
                                          )}
                                        </span>
                                      </div>
                                      <p className="truncate text-[11px] font-semibold">
                                        {wo.customerName ? `[${wo.customerName}] ${wo.title}` : wo.title}
                                      </p>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* ===================== WEEK VIEW ===================== */}
          {viewMode === 'week' && (
            <div className="overflow-x-auto">
              <div className="grid min-w-[760px] grid-cols-7 divide-x divide-[#E2E8F0]">
                {weekDays.map((dayIso) => {
                  const dObj = new Date(`${dayIso}T00:00:00`);
                  const isToday = dayIso === getTodayIsoDate();
                  const dayJobs = visibleScheduled
                    .filter((wo) => wo.scheduledDate === dayIso)
                    .sort((a, b) => (a.startHour ?? 9) - (b.startHour ?? 9));
                  return (
                    <div key={dayIso} className="flex min-h-[420px] flex-col">
                      <button
                        type="button"
                        onClick={() => {
                          setAnchorDate(dayIso);
                          setViewMode('day');
                        }}
                        className={`border-b border-[#E2E8F0] px-2.5 py-2.5 text-left transition hover:bg-slate-50 cursor-pointer ${
                          isToday ? 'bg-[#080E29] text-white hover:bg-[#0B1336]' : 'bg-[#F8FAFC]'
                        }`}
                      >
                        <p
                          className={`text-[11px] font-medium ${
                            isToday ? 'text-orange-300' : 'text-slate-500'
                          }`}
                        >
                          {dObj.toLocaleDateString('en-GB', {
                            weekday: 'short',
                          })}
                        </p>
                        <div className="mt-0.5 flex items-baseline justify-between">
                          <span
                            className={`font-mono text-sm font-bold tabular-nums ${
                              isToday ? 'text-white' : 'text-[#0B1336]'
                            }`}
                          >
                            {dObj.getDate()}{' '}
                            <span className="text-[11px] font-normal">
                              {dObj.toLocaleDateString('en-GB', {
                                month: 'short',
                              })}
                            </span>
                          </span>
                          <span
                            className={`font-mono text-[10px] tabular-nums ${
                              isToday ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {dayJobs.length}
                          </span>
                        </div>
                      </button>

                      <div className="flex-1 space-y-2 p-2">
                        {dayJobs.length === 0 ? (
                          <p className="py-6 text-center text-[11px] text-slate-400">
                            No tasks
                          </p>
                        ) : (
                          dayJobs.map((wo) => {
                            const tech = wo.assignedTechId
                              ? techMap.get(wo.assignedTechId)
                              : null;
                            return (
                              <button
                                key={wo.id}
                                type="button"
                                onClick={() => onInspectWorkOrder(wo)}
                                className={`w-full rounded border p-2 text-left transition hover:shadow-xs cursor-pointer ${eventStyle(
                                  wo
                                )}`}
                              >
                                <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-semibold tabular-nums">
                                  <span>{wo.number}</span>
                                  <span>
                                    {wo.type === 'PREVENTIVE' ? 'PM' : 'CM'}
                                  </span>
                                </div>
                                <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-snug">
                                  {wo.title}
                                </p>
                                <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] text-slate-600">
                                  <span className="truncate">
                                    {tech?.name ?? 'Unassigned'}
                                  </span>
                                  <span className="font-mono shrink-0 tabular-nums">
                                    {formatTimeRange(
                                      wo.startHour,
                                      wo.durationHours
                                    )}
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===================== MONTH VIEW ===================== */}
          {viewMode === 'month' && (
            <div className="overflow-x-auto">
              <div className="min-w-[700px]">
                <div className="grid grid-cols-7 border-b border-[#E2E8F0] bg-[#F8FAFC] text-center text-[11px] font-semibold text-slate-600">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
                    (wd) => (
                      <div key={wd} className="py-2.5">
                        {wd}
                      </div>
                    )
                  )}
                </div>
                <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E8F0]">
                  {monthMatrix.days.map((cell) => {
                    const isToday = cell.iso === getTodayIsoDate();
                    const cellJobs = visibleScheduled.filter(
                      (wo) => wo.scheduledDate === cell.iso
                    );
                    return (
                      <div
                        key={cell.iso}
                        className={`min-h-[108px] p-2 ${
                          cell.inCurrentMonth ? 'bg-white' : 'bg-[#F8FAFC]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              setAnchorDate(cell.iso);
                              setViewMode('day');
                            }}
                            className={`flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-semibold tabular-nums cursor-pointer ${
                              isToday
                                ? 'bg-[#FF5B00] text-white'
                                : cell.inCurrentMonth
                                ? 'text-[#0F172A] hover:bg-slate-100'
                                : 'text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            {cell.dayNum}
                          </button>
                          {cellJobs.length > 0 && (
                            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                              {cellJobs.length}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 space-y-1">
                          {cellJobs.slice(0, 2).map((wo) => (
                            <button
                              key={wo.id}
                              type="button"
                              onClick={() => onInspectWorkOrder(wo)}
                              className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[10px] font-medium cursor-pointer ${eventStyle(
                                wo
                              )}`}
                              title={`${wo.number}: ${wo.title}`}
                            >
                              <span className="font-mono font-semibold">
                                {wo.number.replace('WO-2026-', '#')}
                              </span>{' '}
                              {wo.title}
                            </button>
                          ))}
                          {cellJobs.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                setAnchorDate(cell.iso);
                                setViewMode('day');
                              }}
                              className="block w-full px-1 text-left text-[10px] font-semibold text-[#FF5B00] hover:underline cursor-pointer"
                            >
                              +{cellJobs.length - 2} more scheduled
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Unscheduled Sidebar Rail (3 cols on xl) */}
        <aside className="xl:col-span-3 rounded-lg border border-[#E2E8F0] bg-white flex flex-col">
          <div className="border-b border-[#E2E8F0] px-4 py-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#0B1336]">
                Ready to Schedule ({unscheduledReady.length})
              </h3>
              <CalendarIcon
                className="h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Unassigned jobs awaiting calendar slot placement
            </p>
          </div>

          <div className="flex-1 divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {unscheduledReady.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                All open work orders have been placed on the schedule.
              </div>
            ) : (
              unscheduledReady.map((wo) => (
                <div
                  key={wo.id}
                  className="p-3.5 space-y-2 hover:bg-slate-50/70 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectWorkOrder(wo)}
                      className="font-mono text-[11px] font-bold text-[#0B1336] hover:text-[#FF5B00] cursor-pointer tabular-nums"
                    >
                      {wo.number}
                    </button>
                    <PriorityTag priority={wo.priority} />
                  </div>
                  <p className="line-clamp-2 text-xs font-semibold text-[#0F172A]">
                    {wo.title}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">{wo.assetName}</span>
                    <span className="inline-flex items-center gap-1 font-mono shrink-0 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {wo.durationHours}h
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAssignWorkOrder(wo, anchorDate, 9)}
                    className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#0B1336] transition hover:border-[#FF5B00] hover:bg-[#FF5B00] hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Schedule on {formatShortDate(anchorDate)}
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

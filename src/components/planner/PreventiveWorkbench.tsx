'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Play,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { formatShortDate } from '@/src/lib/utils/plannerHelpers';
import { PmComplianceTag } from '@/src/components/planner/uiPrimitives';
import type {
  PmComplianceStatus,
  PreventivePlan,
  TechnicianProfile,
} from '@/src/types/planner';

interface PreventiveWorkbenchProps {
  pmPlans: PreventivePlan[];
  technicians: TechnicianProfile[];
  onGenerateWorkOrder: (plan: PreventivePlan) => void;
  onInspectPlan: (plan: PreventivePlan) => void;
}

export const PreventiveWorkbench: React.FC<PreventiveWorkbenchProps> = ({
  pmPlans,
  technicians,
  onGenerateWorkOrder,
  onInspectPlan,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PmComplianceStatus>(
    'ALL'
  );
  const [frequencyFilter, setFrequencyFilter] = useState<string>('ALL');

  const techMap = useMemo(
    () => new Map(technicians.map((t) => [t.id, t])),
    [technicians]
  );

  const summary = useMemo(() => {
    const overdue = pmPlans.filter((p) => p.complianceStatus === 'OVERDUE').length;
    const dueSoon = pmPlans.filter((p) => p.complianceStatus === 'DUE_SOON').length;
    const onTrack = pmPlans.filter((p) => p.complianceStatus === 'ON_TRACK').length;
    const avgCompliance =
      pmPlans.length > 0
        ? (
            pmPlans.reduce((sum, p) => sum + p.complianceRate, 0) /
            pmPlans.length
          ).toFixed(1)
        : '100.0';
    return {
      total: pmPlans.length,
      overdue,
      dueSoon,
      onTrack,
      avgCompliance,
    };
  }, [pmPlans]);

  const filtered = useMemo(() => {
    return pmPlans
      .filter((p) => {
        if (statusFilter !== 'ALL' && p.complianceStatus !== statusFilter) {
          return false;
        }
        if (frequencyFilter !== 'ALL' && p.frequency !== frequencyFilter) {
          return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          const hay =
            `${p.code} ${p.title} ${p.assetName} ${p.assetTag} ${p.branchName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const order: Record<PmComplianceStatus, number> = {
          OVERDUE: 0,
          DUE_SOON: 1,
          ON_TRACK: 2,
        };
        if (order[a.complianceStatus] !== order[b.complianceStatus]) {
          return order[a.complianceStatus] - order[b.complianceStatus];
        }
        return a.nextServicingDate.localeCompare(b.nextServicingDate);
      });
  }, [pmPlans, statusFilter, frequencyFilter, search]);

  return (
    <div className="space-y-4">
      {/* Compliance Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Active PM Plans</span>
            <CalendarCheck2
              className="h-4 w-4 text-[#0B1336]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Recurring maintenance schedules
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>PM Compliance Rate</span>
            <CheckCircle2
              className="h-4 w-4 text-emerald-600"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.avgCompliance}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Target benchmark ≥ 90.0%
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Due Within 7 Days</span>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.dueSoon}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Upcoming servicing windows
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Overdue PM Plans</span>
            <ShieldAlert
              className={`h-4 w-4 ${
                summary.overdue > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {summary.overdue}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Immediate dispatch recommended
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#F1F5F9] p-1">
          {(
            [
              { id: 'ALL', label: 'All Plans' },
              { id: 'OVERDUE', label: 'Overdue' },
              { id: 'DUE_SOON', label: 'Due Soon' },
              { id: 'ON_TRACK', label: 'On Track' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-[#0B1336] font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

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
              placeholder="Search PM code, title, asset..."
              aria-label="Search preventive maintenance plans"
              className="h-9 w-52 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={frequencyFilter}
            onChange={(e) => setFrequencyFilter(e.target.value)}
            aria-label="Filter by PM frequency"
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
          >
            <option value="ALL">Frequency: All</option>
            <option value="Weekly">Weekly</option>
            <option value="Bi-Weekly">Bi-Weekly</option>
            <option value="Monthly">Monthly</option>
            <option value="Quarterly">Quarterly</option>
            <option value="Semi-Annual">Semi-Annual</option>
          </select>
        </div>
      </div>

      {/* Desktop PM Table */}
      <div className="hidden md:block overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-600">
                <th className="px-4 py-2.5 whitespace-nowrap">Plan Code</th>
                <th className="px-3 py-2.5">Preventive Schedule</th>
                <th className="px-3 py-2.5">Asset & Branch</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Frequency</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Last Serviced</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Next Servicing</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Lead Tech</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Compliance
                </th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((plan) => {
                const tech = techMap.get(plan.assignedTechId);
                return (
                  <tr key={plan.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top font-mono font-bold text-[#0B1336] whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectPlan(plan)}
                        className="hover:text-[#FF5B00] cursor-pointer"
                      >
                        {plan.code}
                      </button>
                    </td>
                    <td className="max-w-[260px] px-3 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => onInspectPlan(plan)}
                        className="line-clamp-1 text-left font-semibold text-[#0F172A] hover:text-[#FF5B00] cursor-pointer"
                        title={plan.title}
                      >
                        {plan.title}
                      </button>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {plan.checklist.length} checklist steps ·{' '}
                        <span className="font-mono tabular-nums">
                          {plan.estimatedHours}h
                        </span>
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-medium text-[#0F172A]">
                        {plan.assetName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono">{plan.assetTag}</span> ·{' '}
                        {plan.branchName}
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top text-slate-700 whitespace-nowrap">
                      {plan.frequency}
                    </td>
                    <td className="px-3 py-3 align-top font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatShortDate(plan.lastServicedDate)}
                    </td>
                    <td className="px-3 py-3 align-top font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatShortDate(plan.nextServicingDate)}
                    </td>
                    <td className="px-3 py-3 align-top text-slate-700 whitespace-nowrap">
                      {tech?.name ?? 'General Team'}
                    </td>
                    <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-1">
                        <PmComplianceTag status={plan.complianceStatus} />
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {plan.complianceRate}% on-time
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectPlan(plan)}
                          className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Checklist
                        </button>
                        <button
                          type="button"
                          onClick={() => onGenerateWorkOrder(plan)}
                          className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0B1336] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#FF5B00] cursor-pointer"
                        >
                          <Play className="h-3 w-3" aria-hidden="true" />
                          Generate WO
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

      {/* Mobile PM Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((plan) => {
          const tech = techMap.get(plan.assignedTechId);
          return (
            <article
              key={plan.id}
              className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#0B1336]">
                  {plan.code}
                </span>
                <PmComplianceTag status={plan.complianceStatus} />
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">
                {plan.title}
              </p>
              <p className="text-xs text-slate-500">
                {plan.assetName} · {plan.frequency}
              </p>
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                <div>
                  <p className="text-[11px] text-slate-500">Next Servicing</p>
                  <p className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatShortDate(plan.nextServicingDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Lead Tech</p>
                  <p className="font-medium text-[#0F172A]">
                    {tech?.name ?? 'General Team'}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                <button
                  type="button"
                  onClick={() => onInspectPlan(plan)}
                  className="h-9 rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Checklist
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateWorkOrder(plan)}
                  className="h-9 rounded-md bg-[#0B1336] px-3.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Generate WO
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

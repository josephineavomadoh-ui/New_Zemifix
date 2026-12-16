'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Edit3, PiggyBank, Plus } from 'lucide-react';
import { computeBudgetVarianceRow, filterByBranch } from './financeAnalytics';
import { computePercentage, formatGhs, subMoney, sumMoney } from './money';
import { downloadCsvFile } from './shared/csvExport';
import {
  FinanceCapabilityBanner,
  FinanceEmptyState,
  FinanceStatusBadge,
} from './shared/FinanceUi';
import type { BudgetRecord, FinanceDataset } from './types';

interface BudgetsViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  onAddBudget: () => void;
  onEditBudget: (budget: BudgetRecord) => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  dataset,
  selectedBranchId,
  onAddBudget,
  onEditBudget,
}) => {
  const [periodType, setPeriodType] = useState<'ALL' | 'MONTHLY' | 'ANNUAL'>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');

  const cap = dataset.capabilities.find((c) => c.workspace === 'budgets');

  const scoped = useMemo(
    () =>
      filterByBranch(dataset.budgets, selectedBranchId).filter((b) => {
        if (periodType !== 'ALL' && b.periodType !== periodType) return false;
        if (departmentFilter !== 'ALL' && b.departmentId !== departmentFilter) return false;
        return true;
      }),
    [dataset.budgets, selectedBranchId, periodType, departmentFilter]
  );

  const totalAllocated = sumMoney(scoped.map((b) => b.allocatedAmount));
  const totalActual = sumMoney(scoped.map((b) => b.actualSpent));
  const totalCommitted = sumMoney(scoped.map((b) => b.committedAmount));
  const totalRemaining = subMoney(totalAllocated, totalActual);
  const overallUtil = computePercentage(totalActual, totalAllocated);

  const handleExport = () => {
    downloadCsvFile(
      'zemifix_budget_variance.csv',
      [
        'Budget Code',
        'Period',
        'Branch',
        'Department',
        'Category',
        'Allocated (GHS)',
        'Actual (GHS)',
        'Committed (GHS)',
        'Remaining (GHS)',
        'Utilization %',
        'Status',
      ],
      scoped.map((b) => {
        const v = computeBudgetVarianceRow(b);
        return [
          b.budgetCode,
          `${b.periodType} (${b.periodLabel})`,
          b.branchName,
          b.departmentName,
          b.category,
          b.allocatedAmount.toFixed(2),
          b.actualSpent.toFixed(2),
          b.committedAmount.toFixed(2),
          v.remaining.toFixed(2),
          `${v.utilization}%`,
          v.status,
        ];
      })
    );
  };

  return (
    <div className="space-y-4">
      {cap && (
        <FinanceCapabilityBanner
          status={cap.status}
          existingEndpoints={cap.existingEndpoints}
          missingBackend={cap.missingBackend}
        />
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total Allocated
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {formatGhs(totalAllocated)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Actual Expenditure
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#FF5B00] tabular-nums">
            {formatGhs(totalActual)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Committed (Open POs)
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-700 tabular-nums">
            {formatGhs(totalCommitted)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Remaining Headroom
          </p>
          <p
            className={`mt-1 font-mono text-lg font-bold tabular-nums ${
              totalRemaining < 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {formatGhs(totalRemaining)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Overall Utilization
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {overallUtil}%
          </p>
        </div>
      </div>

      {/* Controls + Variance Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'MONTHLY', 'ANNUAL'] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setPeriodType(pt)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  periodType === pt
                    ? 'bg-[#0B1336] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {pt === 'ALL' ? 'All Periods' : pt === 'MONTHLY' ? 'Monthly Budgets' : 'Annual Budgets'}
              </button>
            ))}

            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {dataset.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onAddBudget}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Budget
            </button>
          </div>
        </div>

        {scoped.length === 0 ? (
          <FinanceEmptyState
            icon={PiggyBank}
            title="No budgets found for filter"
            description="Adjust period or department filters, or create a new cost-centre budget allocation."
            actionLabel="Create Budget"
            onAction={onAddBudget}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Budget Code & Period</th>
                  <th className="px-4 py-3">Branch / Department</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Allocated</th>
                  <th className="px-4 py-3 text-right">Actual Spent</th>
                  <th className="px-4 py-3 text-right">Committed</th>
                  <th className="px-4 py-3 text-right">Remaining Variance</th>
                  <th className="w-40 px-4 py-3">Utilization</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scoped.map((b) => {
                  const v = computeBudgetVarianceRow(b);
                  const barWidth = Math.min(100, Math.max(0, v.utilization));
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0B1336]">{b.budgetCode}</p>
                        <p className="text-[10px] text-slate-500">
                          {b.periodType} · {b.periodLabel}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0F172A]">{b.departmentName}</p>
                        <p className="text-[10px] text-slate-500">{b.branchName}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{b.category}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatGhs(b.allocatedAmount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-[#0B1336] tabular-nums">
                        {formatGhs(b.actualSpent)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {formatGhs(b.committedAmount)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums ${
                          v.remaining < 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {v.remaining < 0 ? '-' : ''}
                        {formatGhs(Math.abs(v.remaining))}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                          <span>{v.utilization}%</span>
                          <span className="text-slate-400">proj {v.projectedUtilization}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              v.status === 'OVER_BUDGET'
                                ? 'bg-rose-600'
                                : v.status === 'AT_RISK'
                                ? 'bg-amber-500'
                                : 'bg-emerald-600'
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <FinanceStatusBadge status={v.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onEditBudget(b)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3 w-3" />
                          Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Overrun callout if any */}
      {scoped.some((b) => computeBudgetVarianceRow(b).status === 'OVER_BUDGET') && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>
            <strong>Variance Alert:</strong> One or more cost-centre budgets have exceeded 100% allocation.
            Use <strong>Adjust</strong> to revise ceiling limits or review committed Purchase Orders.
          </p>
        </div>
      )}
    </div>
  );
};

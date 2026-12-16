'use client';

import React, { useState } from 'react';
import { computeBudgetVarianceRow } from './financeAnalytics';
import {
  formatCompactGhs,
  formatGhs,
  subMoney,
  sumMoney,
} from './money';
import type {
  AgeingBucketSummary,
  BudgetRecord,
  ExpenseRecord,
  MonthlyCashFlowPoint,
} from './types';

/* ------------------------------------------------------------------ */
/* 1. Revenue vs Expenses Interactive Grouped Bar Chart                  */
/* ------------------------------------------------------------------ */

export const RevenueVsExpensesChart: React.FC<{
  series: MonthlyCashFlowPoint[];
  onDrillDown?: () => void;
}> = ({ series, onDrillDown }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    ...series.flatMap((s) => [s.revenue, s.expenses]),
    1
  );

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Performance Trend
          </p>
          <h3 className="text-sm font-bold text-[#0B1336]">
            Revenue vs Operating Expenses
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0B1336]" />
            Revenue
          </span>
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#FF5B00]" />
            Expenses
          </span>
          {onDrillDown && (
            <button
              type="button"
              onClick={onDrillDown}
              className="text-[11px] font-semibold text-[#0B1336] hover:text-[#FF5B00]"
            >
              P&L Report →
            </button>
          )}
        </div>
      </div>

      {/* Hover readout */}
      <div className="mb-3 flex min-h-[26px] items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-1 text-[11px]">
        {hoveredIdx !== null && series[hoveredIdx] ? (
          <>
            <span className="font-bold text-[#0B1336]">
              {series[hoveredIdx].month} 2026
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <span className="text-[#0B1336]">
                Rev: <strong>{formatGhs(series[hoveredIdx].revenue, 0)}</strong>
              </span>
              <span className="text-[#FF5B00]">
                Exp: <strong>{formatGhs(series[hoveredIdx].expenses, 0)}</strong>
              </span>
              <span className="text-emerald-700">
                Net:{' '}
                <strong>
                  {formatGhs(
                    subMoney(series[hoveredIdx].revenue, series[hoveredIdx].expenses),
                    0
                  )}
                </strong>
              </span>
            </div>
          </>
        ) : (
          <span className="text-slate-400">
            Hover a month column to inspect revenue, expenses, and net margin
          </span>
        )}
      </div>

      <div className="flex h-44 items-end gap-3 border-b border-slate-100 pb-2 pt-2">
        {series.map((pt, idx) => {
          const revH = Math.max((pt.revenue / maxVal) * 100, 4);
          const expH = Math.max((pt.expenses / maxVal) * 100, 4);
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={pt.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-t px-1 transition-colors ${
                isHovered ? 'bg-slate-50' : ''
              }`}
            >
              <div className="flex h-full w-full items-end justify-center gap-1.5">
                <div
                  title={`${pt.month} Revenue: ${formatGhs(pt.revenue, 0)}`}
                  style={{ height: `${revH}%` }}
                  className="w-3.5 rounded-t bg-[#0B1336] transition-opacity hover:opacity-90 sm:w-5"
                />
                <div
                  title={`${pt.month} Expenses: ${formatGhs(pt.expenses, 0)}`}
                  style={{ height: `${expH}%` }}
                  className="w-3.5 rounded-t bg-[#FF5B00] transition-opacity hover:opacity-90 sm:w-5"
                />
              </div>
              <span className="text-[10px] font-semibold text-slate-500">
                {pt.month}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 2. Monthly Cash-Flow Trend SVG Chart (Inflow vs Outflow vs Net)       */
/* ------------------------------------------------------------------ */

export const CashFlowTrendChart: React.FC<{
  series: MonthlyCashFlowPoint[];
  onDrillDown?: () => void;
}> = ({ series, onDrillDown }) => {
  const [activeIdx, setActiveIdx] = useState<number>(series.length - 1);
  const safeIdx = Math.min(Math.max(0, activeIdx), Math.max(0, series.length - 1));
  const current = series[safeIdx];

  const maxVal = Math.max(
    ...series.flatMap((s) => [s.cashInflow, s.cashOutflow]),
    1
  );
  const w = 320;
  const h = 110;
  const padX = 14;
  const padY = 12;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const toCoords = (vals: number[]) =>
    vals.map((v, i) => {
      const x =
        vals.length > 1 ? padX + (i / (vals.length - 1)) * plotW : w / 2;
      const y = padY + plotH - (v / maxVal) * plotH;
      return [x, y] as const;
    });

  const inflowPts = toCoords(series.map((s) => s.cashInflow));
  const outflowPts = toCoords(series.map((s) => s.cashOutflow));

  const toPath = (pts: ReadonlyArray<readonly [number, number]>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Liquidity Movement
          </p>
          <h3 className="text-sm font-bold text-[#0B1336]">
            Monthly Cash-Flow Trend
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Inflow
          </span>
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-amber-600" />
            Outflow
          </span>
          {onDrillDown && (
            <button
              type="button"
              onClick={onDrillDown}
              className="text-[11px] font-semibold text-[#0B1336] hover:text-[#FF5B00]"
            >
              Cash Ledger →
            </button>
          )}
        </div>
      </div>

      {current && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3 py-1.5 text-[11px]">
          <span className="font-bold text-[#0B1336]">{current.month} 2026</span>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <span className="text-emerald-700">
              In: <strong>{formatGhs(current.cashInflow, 0)}</strong>
            </span>
            <span className="text-amber-700">
              Out: <strong>{formatGhs(current.cashOutflow, 0)}</strong>
            </span>
            <span className="text-[#0B1336]">
              Net:{' '}
              <strong>
                {formatGhs(subMoney(current.cashInflow, current.cashOutflow), 0)}
              </strong>
            </span>
          </div>
        </div>
      )}

      <div className="w-full">
        <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full overflow-visible">
          {[0.25, 0.5, 0.75, 1].map((g) => {
            const gy = padY + plotH * (1 - g);
            return (
              <line
                key={g}
                x1={padX}
                x2={w - padX}
                y1={gy}
                y2={gy}
                stroke="#E2E8F0"
                strokeDasharray="2 3"
              />
            );
          })}
          <path
            d={toPath(inflowPts)}
            fill="none"
            stroke="#059669"
            strokeWidth="2.2"
          />
          <path
            d={toPath(outflowPts)}
            fill="none"
            stroke="#D97706"
            strokeWidth="2.2"
          />
          {inflowPts.map((pt, i) => (
            <g
              key={series[i].month}
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(i)}
              onClick={() => setActiveIdx(i)}
            >
              <circle
                cx={pt[0]}
                cy={pt[1]}
                r={safeIdx === i ? 4.5 : 3}
                fill="#059669"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <circle
                cx={outflowPts[i][0]}
                cy={outflowPts[i][1]}
                r={safeIdx === i ? 4.5 : 3}
                fill="#D97706"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </g>
          ))}
        </svg>
        <div className="mt-1 flex justify-between px-2">
          {series.map((s, idx) => (
            <button
              key={s.month}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`text-[10px] font-semibold ${
                safeIdx === idx ? 'text-[#FF5B00]' : 'text-slate-400'
              }`}
            >
              {s.month}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Expense Breakdown by Category (Donut + Share Table)                */
/* ------------------------------------------------------------------ */

const CATEGORY_COLORS = [
  '#0B1336',
  '#FF5B00',
  '#059669',
  '#2563EB',
  '#7C3AED',
  '#64748B',
];

export const ExpenseBreakdownChart: React.FC<{
  expenses: ExpenseRecord[];
  onSelectCategory?: (category: string) => void;
}> = ({ expenses, onSelectCategory }) => {
  const approved = expenses.filter(
    (e) => e.status === 'APPROVED' || e.status === 'PAID'
  );
  const grouped = new Map<string, number>();
  for (const exp of approved) {
    grouped.set(
      exp.category,
      (grouped.get(exp.category) ?? 0) + exp.totalAmount
    );
  }
  const items = Array.from(grouped.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({
      label,
      value,
      color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
    }));

  const total = sumMoney(items.map((i) => i.value));
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="mb-3">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Cost Allocation
        </p>
        <h3 className="text-sm font-bold text-[#0B1336]">
          Expense Breakdown by Category
        </h3>
      </div>

      {items.length === 0 ? (
        <p className="py-10 text-center text-xs text-slate-400">
          No approved expense records in this branch scope.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
              {items.map((item) => {
                const frac = total > 0 ? item.value / total : 0;
                const dash = frac * circumference;
                const el = (
                  <circle
                    key={item.label}
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="5.5"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += dash;
                return el;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xs font-bold text-[#0B1336] tabular-nums">
                {formatCompactGhs(total)}
              </span>
              <span className="text-[9px] font-semibold uppercase text-slate-400">
                Approved
              </span>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1 space-y-2">
            {items.map((item) => {
              const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onSelectCategory?.(item.label)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-slate-50"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate font-medium text-slate-700">
                      {item.label}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                    {formatGhs(item.value, 0)}{' '}
                    <span className="text-slate-400">({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 4. Budget vs Actual Expenditure                                       */
/* ------------------------------------------------------------------ */

export const BudgetVsActualChart: React.FC<{
  budgets: BudgetRecord[];
  onDrillDown?: () => void;
}> = ({ budgets, onDrillDown }) => {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Cost Control
          </p>
          <h3 className="text-sm font-bold text-[#0B1336]">
            Budget vs Actual Expenditure
          </h3>
        </div>
        {onDrillDown && (
          <button
            type="button"
            onClick={onDrillDown}
            className="text-[11px] font-semibold text-[#0B1336] hover:text-[#FF5B00]"
          >
            All Budgets →
          </button>
        )}
      </div>

      {budgets.length === 0 ? (
        <p className="py-10 text-center text-xs text-slate-400">
          No budgets configured for this branch.
        </p>
      ) : (
        <div className="space-y-3">
          {budgets.slice(0, 5).map((b) => {
            const v = computeBudgetVarianceRow(b);
            const barColor =
              v.status === 'OVER_BUDGET'
                ? 'bg-rose-600'
                : v.status === 'AT_RISK'
                ? 'bg-amber-500'
                : 'bg-[#0B1336]';
            return (
              <div key={b.id}>
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-slate-800">
                    {b.category}{' '}
                    <span className="font-normal text-[10px] text-slate-400">
                      · {b.branchName}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-600">
                    <strong className="text-[#0B1336]">
                      {formatGhs(b.actualSpent, 0)}
                    </strong>{' '}
                    / {formatGhs(b.allocatedAmount, 0)}{' '}
                    <span
                      className={`ml-1 font-bold ${
                        v.status === 'OVER_BUDGET'
                          ? 'text-rose-700'
                          : v.status === 'AT_RISK'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      ({v.utilization}%)
                    </span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${Math.min(v.utilization, 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Receivables & Payables Ageing Comparison                           */
/* ------------------------------------------------------------------ */

export const AgeingComparisonPanel: React.FC<{
  arBuckets: AgeingBucketSummary[];
  apBuckets: AgeingBucketSummary[];
  onOpenAr?: () => void;
  onOpenAp?: () => void;
}> = ({ arBuckets, apBuckets, onOpenAr, onOpenAp }) => {
  const arTotal = sumMoney(arBuckets.map((b) => b.amount));
  const apTotal = sumMoney(apBuckets.map((b) => b.amount));
  const maxBucket = Math.max(
    ...arBuckets.map((b) => b.amount),
    ...apBuckets.map((b) => b.amount),
    1
  );

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-2">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Working Capital Ageing
          </p>
          <h3 className="text-sm font-bold text-[#0B1336]">
            Receivables (AR) vs Payables (AP) Ageing Schedule
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <button
            type="button"
            onClick={onOpenAr}
            className="flex items-center gap-1.5 font-mono font-semibold text-[#0B1336] hover:text-[#FF5B00] tabular-nums"
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0B1336]" />
            AR Total: {formatGhs(arTotal, 0)}
          </button>
          <button
            type="button"
            onClick={onOpenAp}
            className="flex items-center gap-1.5 font-mono font-semibold text-[#FF5B00] hover:underline tabular-nums"
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#FF5B00]" />
            AP Total: {formatGhs(apTotal, 0)}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
        {arBuckets.map((ar, idx) => {
          const ap = apBuckets[idx];
          const arPct = Math.max((ar.amount / maxBucket) * 100, ar.amount > 0 ? 8 : 0);
          const apPct = Math.max((ap.amount / maxBucket) * 100, ap.amount > 0 ? 8 : 0);
          return (
            <div
              key={ar.bucket}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3"
            >
              <p className="text-[11px] font-bold text-[#0B1336]">{ar.label}</p>
              <div className="mt-2 space-y-2">
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">AR ({ar.count})</span>
                    <span className="font-mono font-semibold text-[#0B1336] tabular-nums">
                      {formatGhs(ar.amount, 0)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#0B1336]"
                      style={{ width: `${arPct}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">AP ({ap.count})</span>
                    <span className="font-mono font-semibold text-[#FF5B00] tabular-nums">
                      {formatGhs(ap.amount, 0)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#FF5B00]"
                      style={{ width: `${apPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

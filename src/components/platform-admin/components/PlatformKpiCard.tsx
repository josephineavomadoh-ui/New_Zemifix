'use client';

import React from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface PlatformKpiCardProps {
  title: string;
  value: string | number;
  comparisonLabel: string;
  percentChange: number;
  trend: 'up' | 'down' | 'flat';
  trendPolarity?: 'positive-good' | 'negative-good' | 'neutral';
  icon: LucideIcon;
  onClick?: () => void;
  actionHint?: string;
}

export function PlatformKpiCard({
  title,
  value,
  comparisonLabel,
  percentChange,
  trend,
  trendPolarity = 'positive-good',
  icon: Icon,
  onClick,
  actionHint,
}: PlatformKpiCardProps) {
  const isPositiveOutcome =
    trendPolarity === 'neutral'
      ? null
      : trendPolarity === 'positive-good'
      ? trend === 'up'
      : trend === 'down';

  const deltaColor =
    isPositiveOutcome === null
      ? 'text-[#64748B]'
      : isPositiveOutcome
      ? 'text-[#16A34A]'
      : 'text-[#DC2626]';

  const TrendIcon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus;
  const formattedPct = `${percentChange > 0 ? '+' : ''}${percentChange.toFixed(1)}%`;

  const inner = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#64748B] truncate">{title}</span>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#0B1336]">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
          {value}
        </span>
        <span className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${deltaColor}`}>
          <TrendIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {formattedPct}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
        <span className="truncate">{comparisonLabel}</span>
        {onClick && (
          <span className="inline-flex items-center gap-0.5 font-medium text-[#0B1336] group-hover:text-[#FF5B00] whitespace-nowrap shrink-0">
            {actionHint ?? 'Inspect'}
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group flex w-full flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-4 text-left transition-colors hover:border-[#0B1336]/30 hover:bg-slate-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FF5B00]"
      >
        {inner}
      </button>
    );
  }

  return (
    <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-4">
      {inner}
    </div>
  );
}

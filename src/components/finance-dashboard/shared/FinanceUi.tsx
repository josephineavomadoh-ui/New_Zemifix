'use client';

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Database,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BackendSupportStatus } from '../types';

/* ------------------------------------------------------------------ */
/* KPI Card — single flat elevation, tabular numerals, zero left stripes */
/* ------------------------------------------------------------------ */

export interface FinanceKpiCardProps {
  label: string;
  value: string;
  subLabel?: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral' | 'warning';
  icon: LucideIcon;
  onClick?: () => void;
  drillLabel?: string;
}

export const FinanceKpiCard: React.FC<FinanceKpiCardProps> = ({
  label,
  value,
  subLabel,
  delta,
  deltaTone = 'neutral',
  icon: Icon,
  onClick,
  drillLabel,
}) => {
  const deltaClasses: Record<NonNullable<FinanceKpiCardProps['deltaTone']>, string> = {
    positive: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    negative: 'text-rose-700 bg-rose-50 border-rose-200',
    warning: 'text-amber-800 bg-amber-50 border-amber-200',
    neutral: 'text-slate-600 bg-slate-50 border-slate-200',
  };

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all min-h-[128px] ${
        onClick
          ? 'cursor-pointer hover:border-[#FF5B00]/40 hover:shadow-[0_4px_12px_rgba(255,91,0,0.08)]'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
          {label}
        </span>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#0B1336] border border-[#E2E8F0] group-hover:border-[#FF5B00]/30 group-hover:text-[#FF5B00] transition-colors">
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="my-2 min-w-0">
        <p className="font-mono text-lg font-bold tracking-tight text-[#0B1336] tabular-nums sm:text-xl truncate">
          {value}
        </p>
        {subLabel && (
          <p className="mt-0.5 truncate text-[11px] text-slate-500">{subLabel}</p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        {delta ? (
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${deltaClasses[deltaTone]}`}
          >
            {delta}
          </span>
        ) : (
          <span className="text-[10px] text-slate-400">Period summary</span>
        )}
        {onClick && (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0B1336] group-hover:text-[#FF5B00] transition-colors">
            {drillLabel ?? 'Open'}
            <ArrowUpRight className="h-3 w-3" />
          </span>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Status Badge — explicit semantic tones, static crisp dot (no pulse)  */
/* ------------------------------------------------------------------ */

const STATUS_TONE: Record<string, [string, string]> = {
  DRAFT: ['bg-slate-100 text-slate-700 border-slate-200', 'bg-slate-400'],
  PENDING_APPROVAL: ['bg-amber-50 text-amber-800 border-amber-200', 'bg-amber-500'],
  PENDING_MATCH: ['bg-amber-50 text-amber-800 border-amber-200', 'bg-amber-500'],
  PENDING: ['bg-amber-50 text-amber-800 border-amber-200', 'bg-amber-500'],
  APPROVED: ['bg-sky-50 text-sky-800 border-sky-200', 'bg-sky-600'],
  APPROVED_FOR_PAYMENT: ['bg-sky-50 text-sky-800 border-sky-200', 'bg-sky-600'],
  SENT: ['bg-indigo-50 text-indigo-800 border-indigo-200', 'bg-indigo-600'],
  MATCHED: ['bg-emerald-50 text-emerald-800 border-emerald-200', 'bg-emerald-600'],
  PARTIALLY_PAID: ['bg-amber-50 text-amber-800 border-amber-200', 'bg-amber-500'],
  PAID: ['bg-emerald-50 text-emerald-800 border-emerald-200', 'bg-emerald-600'],
  CLEARED: ['bg-emerald-50 text-emerald-800 border-emerald-200', 'bg-emerald-600'],
  APPLIED: ['bg-emerald-50 text-emerald-800 border-emerald-200', 'bg-emerald-600'],
  ISSUED: ['bg-sky-50 text-sky-800 border-sky-200', 'bg-sky-600'],
  ACTIVE: ['bg-emerald-50 text-emerald-800 border-emerald-200', 'bg-emerald-600'],
  ON_TRACK: ['bg-emerald-50 text-emerald-800 border-emerald-200', 'bg-emerald-600'],
  AT_RISK: ['bg-amber-50 text-amber-800 border-amber-200', 'bg-amber-500'],
  OVER_BUDGET: ['bg-rose-50 text-rose-800 border-rose-200', 'bg-rose-600'],
  OVERDUE: ['bg-rose-50 text-rose-800 border-rose-200', 'bg-rose-600'],
  REJECTED: ['bg-rose-50 text-rose-800 border-rose-200', 'bg-rose-600'],
  DISPUTED: ['bg-rose-50 text-rose-800 border-rose-200', 'bg-rose-600'],
  PRICE_VARIANCE: ['bg-rose-50 text-rose-800 border-rose-200', 'bg-rose-600'],
  QUANTITY_VARIANCE: ['bg-amber-50 text-amber-800 border-amber-200', 'bg-amber-500'],
  UNMATCHED: ['bg-slate-100 text-slate-700 border-slate-300', 'bg-slate-500'],
  CANCELLED: ['bg-slate-100 text-slate-600 border-slate-200', 'bg-slate-400'],
  BOUNCED: ['bg-rose-50 text-rose-800 border-rose-200', 'bg-rose-600'],
  REVERSED: ['bg-slate-100 text-slate-700 border-slate-200', 'bg-slate-500'],
};

export const FinanceStatusBadge: React.FC<{ status: string; label?: string }> = ({
  status,
  label,
}) => {
  const key = status.toUpperCase().replace(/[\s-]/g, '_');
  const [box, dot] = STATUS_TONE[key] ?? [
    'bg-slate-100 text-slate-700 border-slate-200',
    'bg-slate-400',
  ];
  const display = label ?? status.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${box}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <span>{display}</span>
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Workspace Capability Notice (transparent backend wiring indicator)   */
/* ------------------------------------------------------------------ */

export const FinanceCapabilityBanner: React.FC<{
  status: BackendSupportStatus;
  existingEndpoints: string[];
  missingBackend: string[];
}> = () => null;

/* ------------------------------------------------------------------ */
/* Search / Filter / Sort Toolbar                                       */
/* ------------------------------------------------------------------ */

export const FinanceToolbar: React.FC<{
  search: string;
  onSearchChange: (v: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}> = ({ search, onSearchChange, searchPlaceholder = 'Search records…', children }) => {
  return (
    <div className="flex flex-col gap-2.5 border-b border-[#E2E8F0] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-8 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#FF5B00] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#FF5B00]"
        />
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Pagination                                                           */
/* ------------------------------------------------------------------ */

export const FinancePagination: React.FC<{
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}> = ({ page, pageSize, totalItems, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);

  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[11px] text-slate-500 sm:flex-row">
      <span className="tabular-nums">
        Showing <strong className="text-slate-700">{start}–{end}</strong> of{' '}
        <strong className="text-slate-700">{totalItems}</strong> records
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="px-2 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Empty, Loading, and Error States                                     */
/* ------------------------------------------------------------------ */

export const FinanceEmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon: Icon, title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] text-slate-400">
      <Icon className="h-5 w-5" />
    </div>
    <h4 className="mt-3 text-sm font-bold text-[#0B1336]">{title}</h4>
    <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-lg bg-[#FF5B00] px-4 py-2 text-xs font-bold text-white hover:bg-[#E65200]"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const FinanceLoadingSkeleton: React.FC = () => (
  <div className="space-y-4 p-4 sm:p-6">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, idx) => (
        <div key={idx} className="h-32 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="h-64 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
      <div className="h-64 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
    </div>
  </div>
);

export const FinanceErrorState: React.FC<{
  message: string;
  onRetry: () => void;
}> = ({ message, onRetry }) => (
  <div className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
    <AlertTriangle className="mx-auto h-8 w-8 text-rose-600" />
    <h3 className="mt-2 text-sm font-bold text-rose-900">Unable to load financial workspace</h3>
    <p className="mt-1 text-xs text-rose-700">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B1336] px-4 py-2 text-xs font-bold text-white hover:bg-[#080E29]"
    >
      <RefreshCw className="h-3.5 w-3.5" />
      Retry Loading
    </button>
  </div>
);

export const DemoDisclosureRibbon: React.FC<{ label: string }> = () => null;

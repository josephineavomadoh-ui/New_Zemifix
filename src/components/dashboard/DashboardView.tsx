'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Boxes,
  Building2,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  FileBarChart,
  FileText,
  Gauge,
  Handshake,
  PackageSearch,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
  Users,
  Wrench,
  TrendingDown,
  Clock,
  Layers,
  DollarSign,
  Briefcase,
  AlertOctagon,
} from 'lucide-react';
import { useAuth } from '@/src/lib/auth-context';
import type { DashboardStatistics } from '@/src/lib/services/dashboardService';
import { KpiCard } from './KpiCard';

function formatCurrency(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}

function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-slate-200 bg-white p-4.5 sm:p-5 shadow-xs ${className}`}>
      {children}
    </section>
  );
}

function SectionHeading({
  title,
  detail,
  href,
  linkLabel,
}: {
  title: string;
  detail?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-[#080E29]">{title}</h2>
        {detail && <p className="mt-1 text-xs leading-relaxed text-slate-500">{detail}</p>}
      </div>
      {href && linkLabel && (
        <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:text-[#D94D00] transition-colors">
          {linkLabel}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

function HorizontalBars({
  items,
}: {
  items: { label: string; value: number; color: string }[];
}) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-600 font-medium">{item.label}</span>
            <span className="font-semibold tabular-nums text-[#080E29]">{item.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${item.color} transition-all duration-300`}
              style={{ width: `${item.value ? Math.max((item.value / max) * 100, 2) : 0}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ value }: { value: string }) {
  const normalized = value.toUpperCase();
  const tone =
    normalized === 'COMPLETED'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : normalized === 'ON_HOLD'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : normalized === 'IN_PROGRESS'
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : normalized === 'OPEN'
      ? 'bg-orange-50 text-[#FF5B00] border-orange-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${tone}`}>
      {value.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase())}
    </span>
  );
}

export const DashboardView: React.FC = () => {
  const { user, selectedBranch, isFacility, isContractor, isCombined } = useAuth();
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [managerStats, setManagerStats] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const [response, mgrResponse] = await Promise.all([
        fetch('/api/dashboard/stats'),
        fetch('/api/dashboard/manager-stats').catch(() => null),
      ]);

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || data?.error || `Dashboard data could not be loaded.`);
      }
      setStats(data as DashboardStatistics);

      if (mgrResponse && mgrResponse.ok) {
        const mgrData = await mgrResponse.json();
        setManagerStats(mgrData);
      }
      setError(null);
    } catch (fetchError) {
      setStats(null);
      setError(fetchError instanceof Error ? fetchError.message : 'Dashboard data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  const today = new Intl.DateTimeFormat('en-GH', {
    timeZone: 'Africa/Accra',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';
  const activeWorkOrders = stats
    ? stats.workOrders.open + stats.workOrders.assigned + stats.workOrders.inProgress + stats.workOrders.onHold
    : 0;
  const currency = stats?.organization.baseCurrency || 'GHS';

  const woBarTotal = activeWorkOrders || 1;
  const woInProgCount = stats ? stats.workOrders.assigned + stats.workOrders.inProgress : 0;
  const woOpenPct = stats ? (stats.workOrders.open / woBarTotal) * 100 : 0;
  const woInProgPct = stats ? (woInProgCount / woBarTotal) * 100 : 0;
  const woOnHoldPct = stats ? (stats.workOrders.onHold / woBarTotal) * 100 : 0;

  const overduePct = activeWorkOrders > 0 && stats
    ? Math.round((stats.workOrders.overdue / activeWorkOrders) * 100)
    : 0;

  const lowStockPct = stats && stats.inventory.totalPartCount > 0
    ? Math.round((stats.inventory.lowStockCount / stats.inventory.totalPartCount) * 100)
    : 0;

  const collectionRate = stats && stats.finance.totalInvoicedAmount > 0
    ? Math.round((stats.finance.paidAmount / stats.finance.totalInvoicedAmount) * 100)
    : 100;

  const totalFacilitySpend = stats
    ? stats.procurement.totalProcurementSpend + stats.finance.totalInternalRechargeAmount
    : 0;

  const activeCustomersCount = managerStats?.contractorSummary?.activeCustomersCount ?? stats?.contractor?.activeCustomers ?? 0;
  const activeContractorJobsCount = managerStats?.contractorSummary?.activeContractorWosCount ?? activeWorkOrders;
  const overdueContractorJobsCount = managerStats?.contractorSummary?.overdueContractorWosCount ?? stats?.workOrders.overdue ?? 0;
  const pendingCustomerQuotesCount = managerStats?.contractorSummary?.pendingCustomerQuotesCount ?? stats?.contractor?.pendingQuotes ?? 0;
  const slaComplianceRate = managerStats?.slaMetrics?.complianceRate ?? 100;
  const overdueReceivablesAmount = parseFloat(managerStats?.contractorSummary?.overdueReceivables ?? stats?.contractor?.overdueReceivables ?? 0);

  return (
    <div className="min-w-0 space-y-5 pb-8">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-xl bg-[#080E29] px-5 py-5 text-white sm:px-7 sm:py-6 shadow-md">
        <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full border border-white/10" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur-xs">
              <Activity className="h-3.5 w-3.5 text-[#FF5B00]" />
              {isCombined
                ? 'Combined Facility & Commercial Operations Command Centre'
                : isContractor
                ? 'Contractor Commercial Operations Command Centre'
                : 'Facility Operations Command Centre'}
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome back, {firstName}</h1>
            <p className="mt-1.5 text-sm text-slate-300">
              {stats?.organization.companyName || 'ZemiFix Enterprise CMMS'}
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-[#FF5B00]" />
                {today}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#FF5B00]" />
                {selectedBranch}
              </span>
              {user?.accessScope && (
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[#FF5B00]" />
                  Scope: {user.accessScope}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {isContractor && !isCombined ? (
              <>
                <Link href="/customers" className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#FF5B00] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#F95700]">
                  <Users className="h-4 w-4" />
                  Register Customer
                </Link>
                <Link href="/contracts" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <Handshake className="h-4 w-4 text-slate-300" />
                  New Contract
                </Link>
                <Link href="/quotes" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <FileText className="h-4 w-4 text-slate-300" />
                  New Quote
                </Link>
                <Link href="/finance/invoices" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <CircleDollarSign className="h-4 w-4 text-slate-300" />
                  Issue Invoice
                </Link>
              </>
            ) : isCombined ? (
              <>
                <Link href="/work-orders/new" className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#FF5B00] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#F95700]">
                  <Plus className="h-4 w-4" />
                  Create Work Order
                </Link>
                <Link href="/customers" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <Users className="h-4 w-4 text-slate-300" />
                  Register Customer
                </Link>
                <Link href="/quotes" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <FileText className="h-4 w-4 text-slate-300" />
                  New Quote
                </Link>
                <Link href="/finance/invoices" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <CircleDollarSign className="h-4 w-4 text-slate-300" />
                  Issue Invoice
                </Link>
              </>
            ) : (
              <>
                <Link href="/work-orders/new" className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#FF5B00] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#F95700]">
                  <Plus className="h-4 w-4" />
                  Create Work Order
                </Link>
                <Link href="/requests" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <ClipboardList className="h-4 w-4 text-slate-300" />
                  Service Requests
                </Link>
                <Link href="/procurement/requisitions" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  <ShoppingCart className="h-4 w-4 text-slate-300" />
                  New Requisition
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 shadow-xs">
          <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-rose-600" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Dashboard data unavailable</p>
            <p className="mt-0.5 text-xs text-rose-800">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchStats()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-rose-100 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}

      {/* ─── CONTRACTOR COMMERCIAL DASHBOARD LAYOUT ─── */}
      {isContractor && !isFacility && (
        <>
          <section aria-label="Contractor commercial metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {loading && !stats ? (
              Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="h-3 w-24 rounded bg-slate-100" />
                    <div className="h-8 w-8 rounded-lg bg-slate-100" />
                  </div>
                  <div className="h-7 w-16 rounded bg-slate-100" />
                  <div className="h-2 w-full rounded bg-slate-100" />
                  <div className="h-3 w-32 rounded bg-slate-100" />
                </div>
              ))
            ) : stats ? (
              <>
                {/* 1. Active Customers */}
                <KpiCard
                  category="CLIENT PORTFOLIO"
                  title="Active Customers"
                  href="/customers"
                  icon={Users}
                  tone="navy"
                  value={activeCustomersCount}
                  badgeText="Registered clients"
                  subDetail={`${activeCustomersCount} active client organization(s)`}
                  progressBar={{
                    type: 'single',
                    value: activeCustomersCount > 0 ? 100 : 0,
                    color: 'bg-[#0B1336]',
                  }}
                  footerText="Customer account register"
                  footerTrend="check"
                />

                {/* 2. Active Contracts */}
                <KpiCard
                  category="AGREEMENTS & COVERAGE"
                  title="Active Contracts"
                  href="/contracts"
                  icon={Handshake}
                  tone="navy"
                  value={stats.slaAndContracts.activeContracts}
                  badgeText="Agreements in force"
                  subDetail={`${stats.slaAndContracts.activeContracts} active contract(s)`}
                  progressBar={{
                    type: 'single',
                    value: stats.slaAndContracts.activeContracts > 0 ? 100 : 0,
                    color: 'bg-[#0B1336]',
                  }}
                  footerText={`${managerStats?.contractorSummary?.expiringContractsCount ?? 0} contract(s) expiring within 30 days`}
                  footerTrend={managerStats?.contractorSummary?.expiringContractsCount > 0 ? 'amber' as any : 'check'}
                />

                {/* 3. Active Customer Jobs */}
                <KpiCard
                  category="SERVICE DISPATCH"
                  title="Active Customer Jobs"
                  href="/work-orders"
                  icon={Briefcase}
                  tone="orange"
                  value={activeContractorJobsCount}
                  badgeText="In pipeline"
                  subDetail={`${stats.workOrders.open} Open · ${woInProgCount} In-Progress · ${stats.workOrders.onHold} On Hold`}
                  progressBar={{
                    type: 'segmented',
                    segments: [
                      { label: 'Open', count: stats.workOrders.open, value: woOpenPct, color: 'bg-[#FF5B00]' },
                      { label: 'In-Prog', count: woInProgCount, value: woInProgPct, color: 'bg-blue-500' },
                      { label: 'On Hold', count: stats.workOrders.onHold, value: woOnHoldPct, color: 'bg-amber-500' },
                    ],
                  }}
                  footerText={`${stats.workOrders.completed} completed customer jobs`}
                  footerTrend="up"
                />

                {/* 4. Overdue Customer Jobs */}
                <KpiCard
                  category="JOB RESOLUTION"
                  title="Overdue Customer Jobs"
                  href="/work-orders"
                  icon={AlertCircle}
                  tone={overdueContractorJobsCount > 0 ? 'rose' : 'emerald'}
                  value={overdueContractorJobsCount}
                  badgeText={`${overduePct}% of active`}
                  subDetail="Customer jobs past planned completion"
                  progressBar={{
                    type: 'single',
                    value: overduePct,
                    color: overdueContractorJobsCount > 0 ? 'bg-rose-500' : 'bg-emerald-500',
                  }}
                  footerText={overdueContractorJobsCount > 0 ? 'Requires immediate dispatch' : 'All customer jobs on schedule'}
                  footerTrend={overdueContractorJobsCount > 0 ? 'down' : 'check'}
                />

                {/* 5. SLA Compliance */}
                <KpiCard
                  category="CONTRACT COMPLIANCE"
                  title="SLA Compliance"
                  href="/sla/breaches"
                  icon={ShieldAlert}
                  tone={slaComplianceRate >= 90 ? 'emerald' : 'rose'}
                  value={`${slaComplianceRate}%`}
                  badgeText={`${stats.slaAndContracts.slaBreachCount} breach(es)`}
                  subDetail={stats.slaAndContracts.slaBreachCount === 0 ? '100% SLA compliance maintained' : `${stats.slaAndContracts.slaBreachCount} SLA breach event(s)`}
                  progressBar={{
                    type: 'single',
                    value: slaComplianceRate,
                    color: slaComplianceRate >= 90 ? 'bg-emerald-500' : 'bg-rose-500',
                  }}
                  footerText={stats.slaAndContracts.slaBreachCount > 0 ? 'Requires SLA audit & remediation' : 'Zero active SLA breaches'}
                  footerTrend={stats.slaAndContracts.slaBreachCount > 0 ? 'down' : 'check'}
                />

                {/* 6. Pending Customer Quotes */}
                <KpiCard
                  category="QUOTATION PIPELINE"
                  title="Pending Quotes"
                  href="/quotes"
                  icon={FileText}
                  tone={pendingCustomerQuotesCount > 0 ? 'amber' : 'navy'}
                  value={pendingCustomerQuotesCount}
                  badgeText="Sent to client"
                  subDetail={`${pendingCustomerQuotesCount} proposal(s) awaiting customer decision`}
                  progressBar={{
                    type: 'single',
                    value: pendingCustomerQuotesCount > 0 ? Math.min(pendingCustomerQuotesCount * 25, 100) : 0,
                    color: pendingCustomerQuotesCount > 0 ? 'bg-amber-500' : 'bg-slate-200',
                  }}
                  footerText="Customer proposals & bids"
                  footerTrend={pendingCustomerQuotesCount > 0 ? 'up' : 'check'}
                />

                {/* 7. Revenue Collected */}
                <KpiCard
                  category="COMMERCIAL COLLECTIONS"
                  title="Revenue Collected"
                  href="/finance/invoices"
                  icon={CircleDollarSign}
                  tone="emerald"
                  value={formatCurrency(stats.finance.paidAmount, currency)}
                  badgeText={`${collectionRate}% collected`}
                  subDetail={`Paid revenue of ${formatCurrency(stats.finance.totalInvoicedAmount, currency)} total invoiced`}
                  progressBar={{
                    type: 'single',
                    value: collectionRate,
                    color: 'bg-emerald-500',
                  }}
                  footerText="Verified customer payment remittances"
                  footerTrend="up"
                />

                {/* 8. Outstanding Receivables */}
                <KpiCard
                  category="ACCOUNTS RECEIVABLE"
                  title="Outstanding Receivables"
                  href="/finance/invoices"
                  icon={CircleDollarSign}
                  tone="orange"
                  value={formatCurrency(stats.finance.outstandingReceivables, currency)}
                  badgeText={overdueReceivablesAmount > 0 ? `${formatCurrency(overdueReceivablesAmount, currency)} overdue` : 'On terms'}
                  subDetail={`Open balance due from customer invoices`}
                  progressBar={{
                    type: 'single',
                    value: collectionRate,
                    color: 'bg-[#FF5B00]',
                  }}
                  footerText={overdueReceivablesAmount > 0 ? `Overdue balance: ${formatCurrency(overdueReceivablesAmount, currency)}` : 'All customer balances within terms'}
                  footerTrend={overdueReceivablesAmount > 0 ? 'down' : 'check'}
                />
              </>
            ) : null}
          </section>

          {/* Contractor Panels Section */}
          {stats && (
            <section aria-label="Contractor operational panels" className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-5">
              {/* Customer Workload Distribution */}
              <Panel className="xl:col-span-2">
                <SectionHeading title="Top Customer Accounts" detail="Active job volume by client account" href="/customers" linkLabel="View Customers" />
                {managerStats?.customerWorkloadDistribution?.length ? (
                  <div className="space-y-3">
                    {managerStats.customerWorkloadDistribution.map((item: any) => (
                      <div key={item.customerId} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{item.customerName}</span>
                          <span className="font-mono text-[11px] text-[#FF5B00]">{item.customerNumber}</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Active Jobs: <strong className="text-slate-800">{item.activeCount}</strong></span>
                          <span>Overdue: <strong className={item.overdueCount > 0 ? 'text-rose-600' : 'text-slate-700'}>{item.overdueCount}</strong></span>
                          <span>Completed: <strong className="text-emerald-700">{item.completedCount}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    No active customer workload distribution data available.
                  </div>
                )}
              </Panel>

              {/* Expiring Contracts Alert */}
              <Panel className="xl:col-span-3">
                <SectionHeading title="Expiring Customer Contracts (30 Days)" detail="Agreements approaching end date" href="/contracts" linkLabel="View All Contracts" />
                {managerStats?.expiringContractsList?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[550px] text-left">
                      <thead>
                        <tr className="border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <th className="pb-2 pr-3">Contract #</th>
                          <th className="pb-2 pr-3">Customer</th>
                          <th className="pb-2 pr-3">Contract Title</th>
                          <th className="pb-2 pr-3">Expiry Date</th>
                          <th className="pb-2">Days Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {managerStats.expiringContractsList.map((c: any) => (
                          <tr key={c.id} className="text-xs hover:bg-slate-50/50 transition-colors">
                            <td className="py-2.5 pr-3 font-mono font-semibold text-[#FF5B00]">{c.contractNumber}</td>
                            <td className="py-2.5 pr-3 font-medium text-slate-800">{c.customerName}</td>
                            <td className="py-2.5 pr-3 text-slate-600 truncate max-w-44">{c.title}</td>
                            <td className="py-2.5 pr-3 text-slate-500 font-mono text-[11px]">{c.endDate}</td>
                            <td className="py-2.5">
                              <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                {c.daysRemaining} days left
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">All customer contracts active</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">No contracts expiring within the next 30 days.</p>
                  </div>
                )}
              </Panel>
            </section>
          )}

          {/* Recent Customer Jobs Table */}
          {stats && (
            <Panel>
              <SectionHeading title="Recent Customer Jobs" detail="Latest customer-serviced work orders" href="/work-orders" linkLabel="View All Jobs" />
              {stats.recentWorkOrders.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        <th className="pb-2 pr-3">Job Number</th>
                        <th className="pb-2 pr-3">Job Description</th>
                        <th className="pb-2 pr-3">Priority</th>
                        <th className="pb-2 pr-3">Status</th>
                        <th className="pb-2">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.recentWorkOrders.map((order) => (
                        <tr key={order.id} className="text-xs hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 pr-3">
                            <Link href={`/work-orders/${order.id}`} className="font-mono font-semibold text-[#FF5B00] hover:text-[#D94D00]">
                              {order.workOrderNumber}
                            </Link>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="max-w-64 truncate font-medium text-slate-800">{order.title}</p>
                            <p className="mt-0.5 text-[10px] text-slate-400">{order.assetName || order.locationName || 'Service Order'}</p>
                          </td>
                          <td className="py-3 pr-3 text-slate-600 font-medium">{order.priority.replaceAll('_', ' ')}</td>
                          <td className="py-3 pr-3"><StatusBadge value={order.status} /></td>
                          <td className="whitespace-nowrap py-3 text-slate-500 font-mono text-[11px]">{new Date(order.createdAt).toLocaleDateString('en-GH', { timeZone: 'Africa/Accra' })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                  <ClipboardList className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-xs font-medium text-slate-700">No customer jobs recorded</p>
                </div>
              )}
            </Panel>
          )}
        </>
      )}

      {/* ─── FACILITY MANAGEMENT DASHBOARD LAYOUT ─── */}
      {isFacility && !isContractor && (
        <>
          <section aria-label="Operational metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {loading && !stats ? (
              Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="h-3 w-24 rounded bg-slate-100" />
                    <div className="h-8 w-8 rounded-lg bg-slate-100" />
                  </div>
                  <div className="h-7 w-16 rounded bg-slate-100" />
                  <div className="h-2 w-full rounded bg-slate-100" />
                  <div className="h-3 w-32 rounded bg-slate-100" />
                </div>
              ))
            ) : stats ? (
              <>
                {/* 1. Asset Availability */}
                <KpiCard
                  category="PLANT & EQUIPMENT"
                  title="Asset Availability"
                  href="/assets"
                  icon={Gauge}
                  tone="emerald"
                  value={`${stats.assets.availabilityPercentage}%`}
                  badgeText="in service"
                  subDetail={`${stats.assets.operational} Operational · ${stats.assets.inMaintenance} Maintenance · ${stats.assets.down} Down`}
                  progressBar={{
                    type: 'single',
                    value: stats.assets.availabilityPercentage,
                    color: stats.assets.availabilityPercentage >= 90 ? 'bg-emerald-500' : stats.assets.availabilityPercentage >= 75 ? 'bg-amber-500' : 'bg-rose-500',
                  }}
                  footerText={stats.assets.down > 0 ? `${stats.assets.down} asset(s) currently down` : `${stats.assets.operational} operational of ${stats.assets.total} registered`}
                  footerTrend={stats.assets.down > 0 ? 'down' : 'up'}
                />

                {/* 2. Equipment Downtime */}
                <KpiCard
                  category="EQUIPMENT DOWNTIME"
                  title="Total Downtime"
                  href="/dashboard/assets"
                  icon={TrendingDown}
                  tone={stats.assets.totalDowntimeMinutes > 0 ? 'rose' : 'emerald'}
                  value={`${stats.assets.totalDowntimeMinutes}m`}
                  badgeText={stats.assets.down > 0 ? `${stats.assets.down} asset(s) offline` : 'Zero downtime'}
                  subDetail="Cumulative facility equipment downtime"
                  progressBar={{
                    type: 'single',
                    value: stats.assets.totalDowntimeMinutes > 0 ? Math.min(stats.assets.totalDowntimeMinutes / 10, 100) : 0,
                    color: stats.assets.totalDowntimeMinutes > 0 ? 'bg-rose-500' : 'bg-emerald-500',
                  }}
                  footerText={stats.assets.down > 0 ? `${stats.assets.down} asset(s) currently requiring repair` : 'All plant equipment operational'}
                  footerTrend={stats.assets.totalDowntimeMinutes > 0 ? 'down' : 'check'}
                />

                {/* 3. Active Work Orders */}
                <KpiCard
                  category="EXECUTION PIPELINE"
                  title="Active Work Orders"
                  href="/work-orders"
                  icon={ClipboardList}
                  tone="navy"
                  value={activeWorkOrders}
                  badgeText={`across ${stats.workOrders.total} total`}
                  subDetail={`${stats.workOrders.open} Open · ${woInProgCount} In-Progress · ${stats.workOrders.onHold} On Hold`}
                  progressBar={{
                    type: 'segmented',
                    segments: [
                      { label: 'Open', count: stats.workOrders.open, value: woOpenPct, color: 'bg-[#FF5B00]' },
                      { label: 'In-Prog', count: woInProgCount, value: woInProgPct, color: 'bg-blue-500' },
                      { label: 'On Hold', count: stats.workOrders.onHold, value: woOnHoldPct, color: 'bg-amber-500' },
                    ],
                  }}
                  footerText={`${stats.workOrders.completed} completed work orders`}
                  footerTrend="up"
                />

                {/* 4. Overdue Work Orders */}
                <KpiCard
                  category="WORK ORDER COMPLIANCE"
                  title="Overdue Work Orders"
                  href="/work-orders"
                  icon={AlertCircle}
                  tone={stats.workOrders.overdue > 0 ? 'rose' : 'emerald'}
                  value={stats.workOrders.overdue}
                  badgeText={`${overduePct}% of active`}
                  subDetail="Past planned completion date"
                  progressBar={{
                    type: 'single',
                    value: overduePct,
                    color: stats.workOrders.overdue > 0 ? 'bg-rose-500' : 'bg-emerald-500',
                  }}
                  footerText={stats.workOrders.overdue > 0 ? 'Requires dispatch & resolution' : 'All active orders on schedule'}
                  footerTrend={stats.workOrders.overdue > 0 ? 'down' : 'check'}
                />

                {/* 5. Pending Service Requests */}
                <KpiCard
                  category="TRIAGE & ESCALATION"
                  title="Pending Requests"
                  href="/requests"
                  icon={Activity}
                  tone={stats.workOrders.pendingRequests > 0 ? 'amber' : 'navy'}
                  value={stats.workOrders.pendingRequests}
                  badgeText="Awaiting review"
                  subDetail={stats.workOrders.pendingRequests > 0 ? `${stats.workOrders.pendingRequests} request(s) awaiting triage` : 'Zero pending requests'}
                  progressBar={{
                    type: 'single',
                    value: stats.workOrders.pendingRequests > 0 ? Math.min(stats.workOrders.pendingRequests * 25, 100) : 0,
                    color: stats.workOrders.pendingRequests > 0 ? 'bg-amber-500' : 'bg-slate-200',
                  }}
                  footerText="Triage & escalation queue"
                  footerTrend={stats.workOrders.pendingRequests > 0 ? 'up' : 'check'}
                />

                {/* 6. Low-Stock Parts */}
                <KpiCard
                  category="SUPPLY & INVENTORY"
                  title="Low-Stock Parts"
                  href="/inventory"
                  icon={PackageSearch}
                  tone={stats.inventory.lowStockCount > 0 ? 'amber' : 'navy'}
                  value={stats.inventory.lowStockCount}
                  badgeText={`${lowStockPct}% low stock`}
                  subDetail={`${stats.inventory.lowStockCount} below reorder level of ${stats.inventory.totalPartCount} active parts`}
                  progressBar={{
                    type: 'single',
                    value: lowStockPct,
                    color: stats.inventory.lowStockCount > 0 ? 'bg-amber-500' : 'bg-emerald-500',
                  }}
                  footerText={`${stats.procurement.pendingRequisitions} pending purchase requisition(s)`}
                  footerTrend={stats.inventory.lowStockCount > 0 ? 'down' : 'check'}
                />

                {/* 7. Procurement Requisitions */}
                <KpiCard
                  category="PROCUREMENT QUEUE"
                  title="Pending Requisitions"
                  href="/procurement/requisitions"
                  icon={ShoppingCart}
                  tone="navy"
                  value={stats.procurement.pendingRequisitions}
                  badgeText="Requisitions"
                  subDetail={`${stats.procurement.issuedPurchaseOrders} active PO(s) issued`}
                  progressBar={{
                    type: 'single',
                    value: stats.procurement.pendingRequisitions > 0 ? Math.min(stats.procurement.pendingRequisitions * 20, 100) : 0,
                    color: 'bg-[#0B1336]',
                  }}
                  footerText={`Total PO Spend: ${formatCurrency(stats.procurement.totalProcurementSpend, currency)}`}
                  footerTrend="up"
                />

                {/* 8. Internal Maintenance Expenditure */}
                <KpiCard
                  category="FACILITY EXPENDITURE"
                  title="Procurement & Recharges"
                  href="/finance"
                  icon={CircleDollarSign}
                  tone="orange"
                  value={formatCurrency(totalFacilitySpend, currency)}
                  badgeText="PO Spend & Recharges"
                  subDetail={`${formatCurrency(stats.procurement.totalProcurementSpend, currency)} Procurement PO Spend`}
                  progressBar={{
                    type: 'single',
                    value: totalFacilitySpend > 0 ? 100 : 0,
                    color: 'bg-[#FF5B00]',
                  }}
                  footerText={`Internal Recharges: ${formatCurrency(stats.finance.totalInternalRechargeAmount, currency)} (${stats.finance.internalRechargesCount} recharges)`}
                  footerTrend="up"
                />
              </>
            ) : null}
          </section>

          {stats && (
            <>
              {/* Main Operational Panels Section */}
              <section aria-label="Work order operations" className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-5">
                <Panel className="xl:col-span-2">
                  <SectionHeading title="Asset Health & Availability" detail={`${stats.assets.total} registered facility assets`} href="/assets" linkLabel="View Assets" />
                  <div className="flex items-center gap-4 py-2 border-b border-slate-100 pb-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-[5px] border-emerald-100 bg-white text-base font-bold text-[#080E29]">
                      {stats.assets.availabilityPercentage}%
                    </div>
                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Operational</span>
                        <strong className="text-emerald-700 font-bold">{stats.assets.operational}</strong>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Under Maintenance</span>
                        <strong className="text-amber-700 font-bold">{stats.assets.inMaintenance}</strong>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Out of Service (Down)</span>
                        <strong className="text-rose-700 font-bold">{stats.assets.down}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Cumulative Equipment Downtime</span>
                      <span className="font-mono font-bold text-rose-700">{stats.assets.totalDowntimeMinutes} mins</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-rose-500 transition-all duration-300"
                        style={{ width: `${stats.assets.totalDowntimeMinutes > 0 ? Math.min((stats.assets.totalDowntimeMinutes / 300) * 100, 100) : 0}%` }}
                      />
                    </div>
                  </div>
                </Panel>

                <Panel className="xl:col-span-3">
                  <SectionHeading title="Work Order Queue" detail="Recent internal facility work orders" href="/work-orders" linkLabel="View All Orders" />
                  {stats.recentWorkOrders.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[620px] text-left">
                        <thead>
                          <tr className="border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            <th className="pb-2 pr-3">Work Order</th>
                            <th className="pb-2 pr-3">Asset / Location</th>
                            <th className="pb-2 pr-3">Priority</th>
                            <th className="pb-2 pr-3">Status</th>
                            <th className="pb-2">Created</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {stats.recentWorkOrders.map((order) => (
                            <tr key={order.id} className="text-xs hover:bg-slate-50/50 transition-colors">
                              <td className="py-3 pr-3">
                                <Link href={`/work-orders/${order.id}`} className="font-mono font-semibold text-[#FF5B00] hover:text-[#D94D00]">
                                  {order.workOrderNumber}
                                </Link>
                                <p className="mt-0.5 max-w-48 truncate text-[11px] font-medium text-slate-700">{order.title}</p>
                              </td>
                              <td className="py-3 pr-3 text-slate-600">
                                <p className="max-w-40 truncate font-medium text-slate-800">{order.assetName || '—'}</p>
                                <p className="mt-0.5 max-w-40 truncate text-[10px] text-slate-400">{order.locationName || '—'}</p>
                              </td>
                              <td className="py-3 pr-3 text-slate-600 font-medium">{order.priority.replaceAll('_', ' ')}</td>
                              <td className="py-3 pr-3"><StatusBadge value={order.status} /></td>
                              <td className="whitespace-nowrap py-3 text-slate-500 font-mono text-[11px]">{new Date(order.createdAt).toLocaleDateString('en-GH', { timeZone: 'Africa/Accra' })}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                      <ClipboardList className="mx-auto h-6 w-6 text-slate-400" />
                      <p className="mt-2 text-xs font-medium text-slate-700">No recent work orders</p>
                      <p className="mt-1 text-[11px] text-slate-500">New work orders will appear here when created.</p>
                    </div>
                  )}
                </Panel>
              </section>

              {/* Supply Chain & Finance Row */}
              <section aria-label="Inventory and finance" className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
                <Panel>
                  <SectionHeading title="Inventory & Stock Health" href="/inventory" linkLabel="View Inventory" />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs">
                      <span className="flex items-center gap-2 text-slate-600 font-medium"><Boxes className="h-4 w-4 text-slate-400" />Active Spare Parts</span>
                      <strong className="text-[#080E29] font-mono text-sm">{stats.inventory.totalPartCount}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs">
                      <span className="flex items-center gap-2 text-slate-600 font-medium"><PackageSearch className="h-4 w-4 text-slate-400" />Low-Stock Alerts</span>
                      <strong className={`font-mono text-sm ${stats.inventory.lowStockCount ? 'text-amber-700' : 'text-[#080E29]'}`}>{stats.inventory.lowStockCount}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="flex items-center gap-2 text-slate-600 font-medium"><CircleDollarSign className="h-4 w-4 text-slate-400" />Total Stock Valuation</span>
                      <strong className="text-emerald-700 font-mono text-sm">{formatCurrency(stats.inventory.totalStockValue, currency)}</strong>
                    </div>
                  </div>
                </Panel>

                <Panel>
                  <SectionHeading title="Procurement Pipeline" href="/procurement" linkLabel="View Procurement" />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs">
                      <span className="flex items-center gap-2 text-slate-600 font-medium"><ClipboardList className="h-4 w-4 text-slate-400" />Pending Requisitions</span>
                      <strong className="text-[#080E29] font-mono text-sm">{stats.procurement.pendingRequisitions}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs">
                      <span className="flex items-center gap-2 text-slate-600 font-medium"><ShoppingCart className="h-4 w-4 text-slate-400" />Issued Purchase Orders</span>
                      <strong className="text-[#080E29] font-mono text-sm">{stats.procurement.issuedPurchaseOrders}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="flex items-center gap-2 text-slate-600 font-medium"><CircleDollarSign className="h-4 w-4 text-slate-400" />Procurement Spend</span>
                      <strong className="text-emerald-700 font-mono text-sm">{formatCurrency(stats.procurement.totalProcurementSpend, currency)}</strong>
                    </div>
                  </div>
                </Panel>

                <Panel>
                  <SectionHeading title="Organization Structure" href="/organization" linkLabel="View Org" />
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <Building2 className="h-4 w-4 text-slate-500" />
                      <p className="mt-2 text-lg font-bold tabular-nums text-[#080E29]">{stats.organization.totalBranches}</p>
                      <p className="text-[10px] text-slate-500 font-medium">Branches</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <Users className="h-4 w-4 text-slate-500" />
                      <p className="mt-2 text-lg font-bold tabular-nums text-[#080E29]">{stats.organization.totalStaff}</p>
                      <p className="text-[10px] text-slate-500 font-medium">Staff</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <Wrench className="h-4 w-4 text-slate-500" />
                      <p className="mt-2 text-lg font-bold tabular-nums text-[#080E29]">{stats.organization.totalDepartments}</p>
                      <p className="text-[10px] text-slate-500 font-medium">Departments</p>
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Active records verified across all authorized organizational units.</span>
                  </div>
                </Panel>
              </section>
            </>
          )}
        </>
      )}

      {/* ─── COMBINED DUAL-OPERATIONAL DASHBOARD LAYOUT ─── */}
      {isCombined && stats && (
        <div className="space-y-8 pt-2">
          {/* Section 1: Facility Operations Command Centre */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#080E29]">
              <Wrench className="h-4 w-4 text-[#FF5B00]" />
              <span>FACILITY OPERATIONS</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                category="PLANT & EQUIPMENT"
                title="Asset Availability"
                href="/assets"
                icon={Gauge}
                tone="emerald"
                value={`${stats.assets.availabilityPercentage}%`}
                badgeText="in service"
                subDetail={`${stats.assets.operational} Operational · ${stats.assets.inMaintenance} Maintenance · ${stats.assets.down} Down`}
                footerText={`${stats.assets.operational} operational of ${stats.assets.total} registered`}
                footerTrend="up"
              />
              <KpiCard
                category="EQUIPMENT DOWNTIME"
                title="Total Downtime"
                href="/dashboard/assets"
                icon={TrendingDown}
                tone={stats.assets.totalDowntimeMinutes > 0 ? 'rose' : 'emerald'}
                value={`${stats.assets.totalDowntimeMinutes}m`}
                badgeText="Facility Downtime"
                subDetail="Cumulative facility equipment downtime"
                footerText={stats.assets.down > 0 ? `${stats.assets.down} asset(s) currently down` : 'Zero equipment downtime'}
                footerTrend={stats.assets.totalDowntimeMinutes > 0 ? 'down' : 'check'}
              />
              <KpiCard
                category="SUPPLY & INVENTORY"
                title="Low-Stock Parts"
                href="/inventory"
                icon={PackageSearch}
                tone={stats.inventory.lowStockCount > 0 ? 'amber' : 'navy'}
                value={stats.inventory.lowStockCount}
                badgeText={`${lowStockPct}% low stock`}
                subDetail={`${stats.inventory.lowStockCount} below reorder level`}
                footerText={`${stats.procurement.pendingRequisitions} pending purchase requisition(s)`}
                footerTrend="neutral"
              />
              <KpiCard
                category="FACILITY EXPENDITURE"
                title="Internal Recharges"
                href="/finance"
                icon={CircleDollarSign}
                tone="navy"
                value={formatCurrency(stats.finance.totalInternalRechargeAmount, currency)}
                badgeText={`${stats.finance.internalRechargesCount} recharges`}
                subDetail="Internal department cost transfers"
                footerText={`Procurement PO Spend: ${formatCurrency(stats.procurement.totalProcurementSpend, currency)}`}
                footerTrend="up"
              />
            </div>
          </div>

          {/* Section 2: Contractor Commercial Operations Command Centre */}
          <div className="space-y-4 rounded-2xl border border-orange-200 bg-orange-50/20 p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#080E29]">
              <Handshake className="h-4 w-4 text-[#FF5B00]" />
              <span>CONTRACTOR COMMERCIAL OPERATIONS</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                category="CLIENT PORTFOLIO"
                title="Active Customers"
                href="/customers"
                icon={Users}
                tone="navy"
                value={activeCustomersCount}
                badgeText="Client accounts"
                subDetail={`${activeCustomersCount} active client account(s)`}
                footerText="Customer account register"
                footerTrend="check"
              />
              <KpiCard
                category="AGREEMENTS"
                title="Active Contracts"
                href="/contracts"
                icon={Handshake}
                tone="navy"
                value={stats.slaAndContracts.activeContracts}
                badgeText="Active contracts"
                subDetail={`${stats.slaAndContracts.activeContracts} active contract(s)`}
                footerText="Active customer agreement coverage"
                footerTrend="check"
              />
              <KpiCard
                category="COMMERCIAL COLLECTIONS"
                title="Revenue Collected"
                href="/finance/invoices"
                icon={CircleDollarSign}
                tone="emerald"
                value={formatCurrency(stats.finance.paidAmount, currency)}
                badgeText={`${collectionRate}% collected`}
                subDetail={`Paid revenue of ${formatCurrency(stats.finance.totalInvoicedAmount, currency)} invoiced`}
                footerText="Verified customer payment remittances"
                footerTrend="up"
              />
              <KpiCard
                category="ACCOUNTS RECEIVABLE"
                title="Outstanding Receivables"
                href="/finance/invoices"
                icon={CircleDollarSign}
                tone="orange"
                value={formatCurrency(stats.finance.outstandingReceivables, currency)}
                badgeText="Balance Due"
                subDetail="Open customer invoice balance due"
                footerText={`Overdue balance: ${formatCurrency(overdueReceivablesAmount, currency)}`}
                footerTrend="down"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

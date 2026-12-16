'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Building2,
  CircleDollarSign,
  Clock,
  CreditCard,
  FileCheck2,
  Landmark,
  PiggyBank,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  AgeingComparisonPanel,
  BudgetVsActualChart,
  CashFlowTrendChart,
  ExpenseBreakdownChart,
  RevenueVsExpensesChart,
} from './AnalyticsCharts';
import {
  FINANCE_REFERENCE_DATE,
  buildApprovalQueue,
  buildFinancialAlerts,
  computeFinanceKpis,
  filterByBranch,
} from './financeAnalytics';
import {
  buildAgeingSummary,
  computeDaysOverdue,
  formatGhs,
  formatShortDate,
  toPesewas,
} from './money';
import { FinanceKpiCard, FinanceStatusBadge } from './shared/FinanceUi';
import type {
  CustomerInvoice,
  DatePeriodId,
  ExpenseRecord,
  FinanceDataset,
  FinanceWorkspaceId,
  SupplierInvoice,
} from './types';

interface OverviewViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  period: DatePeriodId;
  onNavigate: (workspace: FinanceWorkspaceId) => void;
  onInspectInvoice: (invoice: CustomerInvoice) => void;
  onInspectSupplierInvoice: (invoice: SupplierInvoice) => void;
  onInspectExpense: (expense: ExpenseRecord) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  dataset,
  selectedBranchId,
  period,
  onNavigate,
  onInspectInvoice,
  onInspectSupplierInvoice,
  onInspectExpense,
}) => {
  const kpis = computeFinanceKpis(dataset, selectedBranchId, FINANCE_REFERENCE_DATE);
  const alerts = buildFinancialAlerts(dataset, selectedBranchId, FINANCE_REFERENCE_DATE);
  const approvalQueue = buildApprovalQueue(dataset, selectedBranchId);

  const scopedInvoices = filterByBranch(dataset.customerInvoices, selectedBranchId);
  const scopedSuppliers = filterByBranch(dataset.supplierInvoices, selectedBranchId);
  const scopedPayments = filterByBranch(dataset.payments, selectedBranchId);
  const scopedExpenses = filterByBranch(dataset.expenses, selectedBranchId);
  const scopedBudgets = filterByBranch(dataset.budgets, selectedBranchId);

  const arAgeing = buildAgeingSummary(
    scopedInvoices.filter(
      (i) =>
        ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status) &&
        toPesewas(i.balanceDue) > 0
    ),
    FINANCE_REFERENCE_DATE
  );
  const apAgeing = buildAgeingSummary(
    scopedSuppliers.filter((s) => s.status !== 'PAID' && toPesewas(s.balanceDue) > 0),
    FINANCE_REFERENCE_DATE
  );

  const overdueInvoices = scopedInvoices
    .filter(
      (i) =>
        ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status) &&
        toPesewas(i.balanceDue) > 0 &&
        (i.status === 'OVERDUE' || computeDaysOverdue(i.dueDate, FINANCE_REFERENCE_DATE) > 0)
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const upcomingPayables = scopedSuppliers
    .filter((s) => s.status !== 'PAID' && toPesewas(s.balanceDue) > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const periodLabel =
    period === 'MTD_NOV_2026'
      ? 'Nov 2026 MTD'
      : period === 'Q4_2026'
      ? 'Q4 2026'
      : period === 'LAST_6M'
      ? 'Last 6 Months'
      : 'FY 2026';

  return (
    <div className="space-y-5">
      {/* 1. Executive KPI Grid (8 metrics) */}
      <section aria-label="Financial key performance indicators">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Executive Financial Position · {periodLabel}
          </p>
          <span className="font-mono text-[11px] text-slate-500">
            Reporting Currency: <strong className="text-[#0B1336]">GHS</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <FinanceKpiCard
            label="Total Revenue"
            value={formatGhs(kpis.totalRevenue)}
            subLabel="Recognized billing (net of credits)"
            delta="+9.0% vs Oct"
            deltaTone="positive"
            icon={TrendingUp}
            onClick={() => onNavigate('receivables')}
            drillLabel="AR Ledger"
          />
          <FinanceKpiCard
            label="Total Expenses"
            value={formatGhs(kpis.totalExpenses)}
            subLabel="Approved operating spend"
            delta="-4.2% vs Oct"
            deltaTone="positive"
            icon={Banknote}
            onClick={() => onNavigate('expenses')}
            drillLabel="Expenses"
          />
          <FinanceKpiCard
            label="Net Operating Profit"
            value={formatGhs(kpis.netOperatingProfit)}
            subLabel={`Operating margin ${kpis.profitMarginPercent}%`}
            delta={kpis.netOperatingProfit >= 0 ? 'Surplus' : 'Deficit'}
            deltaTone={kpis.netOperatingProfit >= 0 ? 'positive' : 'negative'}
            icon={CircleDollarSign}
            onClick={() => onNavigate('reports')}
            drillLabel="Income Stmt"
          />
          <FinanceKpiCard
            label="Accounts Receivable"
            value={formatGhs(kpis.accountsReceivable)}
            subLabel={`${kpis.overdueInvoicesCount} overdue (${formatGhs(
              kpis.overdueInvoicesAmount,
              0
            )})`}
            delta={kpis.overdueInvoicesCount > 0 ? 'Follow-up' : 'Current'}
            deltaTone={kpis.overdueInvoicesCount > 0 ? 'warning' : 'positive'}
            icon={Receipt}
            onClick={() => onNavigate('receivables')}
            drillLabel="Collect AR"
          />
          <FinanceKpiCard
            label="Accounts Payable"
            value={formatGhs(kpis.accountsPayable)}
            subLabel={`${upcomingPayables.length} open supplier bills`}
            delta="3-Way Match"
            deltaTone="neutral"
            icon={CreditCard}
            onClick={() => onNavigate('payables')}
            drillLabel="Payables"
          />
          <FinanceKpiCard
            label="Outstanding Invoices"
            value={String(kpis.outstandingInvoicesCount)}
            subLabel={`${approvalQueue.length} awaiting checker approval`}
            delta={`${kpis.overdueInvoicesCount} past due`}
            deltaTone={kpis.overdueInvoicesCount > 0 ? 'warning' : 'neutral'}
            icon={Clock}
            onClick={() => onNavigate('receivables')}
            drillLabel="Open Bills"
          />
          <FinanceKpiCard
            label="Cash & Bank Balance"
            value={formatGhs(kpis.cashAndBankBalance)}
            subLabel={`${filterByBranch(dataset.cashAccounts, selectedBranchId).length} bank, MoMo & cash accounts`}
            delta="Reconciled"
            deltaTone="positive"
            icon={Landmark}
            onClick={() => onNavigate('payments')}
            drillLabel="Treasury"
          />
          <FinanceKpiCard
            label="Budget Utilization"
            value={`${kpis.budgetUtilizationPercent}%`}
            subLabel={`${formatGhs(kpis.totalBudgetActual, 0)} of ${formatGhs(
              kpis.totalBudgetAllocated,
              0
            )}`}
            delta={kpis.budgetUtilizationPercent > 90 ? 'Watchlist' : 'On Track'}
            deltaTone={kpis.budgetUtilizationPercent > 90 ? 'warning' : 'positive'}
            icon={PiggyBank}
            onClick={() => onNavigate('budgets')}
            drillLabel="Budgets"
          />
        </div>
      </section>

      {/* 2. Financial Alerts Cards */}
      {alerts.length > 0 && (
        <section aria-label="Financial alerts">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {alerts.map((al) => {
              const tone =
                al.severity === 'critical'
                  ? 'border-rose-200 bg-rose-50/80 text-rose-900 hover:border-rose-300'
                  : al.severity === 'warning'
                  ? 'border-amber-200 bg-amber-50/80 text-amber-900 hover:border-amber-300'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300';
              return (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => onNavigate(al.targetWorkspace)}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors ${tone}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {al.title}
                    </span>
                    {al.metricValue && (
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {al.metricValue}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] opacity-85 line-clamp-2">
                    {al.message}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Financial Analytics (All 5 Interactive Charts) */}
      <section aria-label="Financial analytics" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <RevenueVsExpensesChart
            series={dataset.monthlySeries}
            onDrillDown={() => onNavigate('reports')}
          />
          <CashFlowTrendChart
            series={dataset.monthlySeries}
            onDrillDown={() => onNavigate('payments')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ExpenseBreakdownChart
            expenses={scopedExpenses}
            onSelectCategory={() => onNavigate('expenses')}
          />
          <BudgetVsActualChart
            budgets={scopedBudgets}
            onDrillDown={() => onNavigate('budgets')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <AgeingComparisonPanel
            arBuckets={arAgeing}
            apBuckets={apAgeing}
            onOpenAr={() => onNavigate('receivables')}
            onOpenAp={() => onNavigate('payables')}
          />
        </div>
      </section>

      {/* 4. Financial Activity Panels */}
      <section aria-label="Financial activity" className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Recent Financial Transactions */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">
                Recent Transactions
              </h3>
              <p className="text-[11px] text-slate-500">
                Cleared inflows and supplier disbursements
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-semibold text-[#0B1336] hover:text-[#FF5B00]"
            >
              View Ledger →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {scopedPayments.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-slate-50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                      p.direction === 'INCOMING'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                    }`}
                  >
                    {p.direction === 'INCOMING' ? (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#0F172A]">
                      {p.counterpartyName}
                    </p>
                    <p className="truncate font-mono text-[10px] text-slate-400">
                      {p.paymentNumber} · {formatShortDate(p.paymentDate)}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p
                    className={`font-mono text-xs font-bold tabular-nums ${
                      p.direction === 'INCOMING' ? 'text-emerald-700' : 'text-slate-800'
                    }`}
                  >
                    {p.direction === 'INCOMING' ? '+' : '-'}
                    {formatGhs(p.amount)}
                  </p>
                  <FinanceStatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Approvals */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">
                Pending Approvals
              </h3>
              <p className="text-[11px] text-slate-500">
                Maker-checker items awaiting verification
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-xs font-semibold text-[#FF5B00] hover:underline"
            >
              Open Queue ({approvalQueue.length}) →
            </button>
          </div>
          {approvalQueue.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-400">
              All financial items in this branch have been reviewed.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {approvalQueue.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate('approvals')}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-[#F8FAFC] text-[#0B1336]">
                      <FileCheck2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0F172A]">
                        {item.referenceNumber} · {item.counterpartyOrDept}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        Maker: {item.makerUserName} · {item.entityType.replace(/_/g, ' ')}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-bold text-[#0B1336] tabular-nums">
                      {formatGhs(item.amount)}
                    </p>
                    <span className="text-[10px] font-semibold text-amber-700">
                      Review →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Overdue Customer Invoices */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">
                Overdue Customer Invoices
              </h3>
              <p className="text-[11px] text-slate-500">
                Past-due commercial receivables requiring follow-up
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('receivables')}
              className="text-xs font-semibold text-[#0B1336] hover:text-[#FF5B00]"
            >
              Manage AR →
            </button>
          </div>
          {overdueInvoices.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              No overdue customer invoices in this branch scope.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {overdueInvoices.map((inv) => {
                const days = Math.max(0, computeDaysOverdue(inv.dueDate, FINANCE_REFERENCE_DATE));
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => onInspectInvoice(inv)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-rose-50/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0F172A]">
                        <span className="font-mono text-[#FF5B00]">
                          {inv.invoiceNumber ?? inv.draftReference}
                        </span>{' '}
                        · {inv.customerName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Due {formatShortDate(inv.dueDate)} ·{' '}
                        <strong className="text-rose-700">{days} day(s) overdue</strong>
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-rose-700 tabular-nums">
                      {formatGhs(inv.balanceDue)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Payment Obligations & Recent Expenses */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">
                Payment Obligations & Recent Expenses
              </h3>
              <p className="text-[11px] text-slate-500">
                Open supplier liabilities and latest maintenance spend
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payables')}
              className="text-xs font-semibold text-[#0B1336] hover:text-[#FF5B00]"
            >
              Payables →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {upcomingPayables.slice(0, 3).map((sup) => (
              <button
                key={sup.id}
                type="button"
                onClick={() => onInspectSupplierInvoice(sup)}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#0F172A]">
                    <span className="font-mono text-[#0B1336]">
                      {sup.supplierInvoiceNumber}
                    </span>{' '}
                    · {sup.vendorName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Due {formatShortDate(sup.dueDate)} · {sup.poNumber}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-xs font-bold text-[#0B1336] tabular-nums">
                    {formatGhs(sup.balanceDue)}
                  </p>
                  <FinanceStatusBadge status={sup.threeWayMatch} />
                </div>
              </button>
            ))}
            {scopedExpenses.slice(0, 2).map((exp) => (
              <button
                key={exp.id}
                type="button"
                onClick={() => onInspectExpense(exp)}
                className="flex w-full items-center justify-between gap-3 bg-[#F8FAFC]/60 px-4 py-2.5 text-left text-xs hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#0F172A]">
                    <span className="font-mono text-slate-600">{exp.expenseNumber}</span> ·{' '}
                    {exp.description}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    <Building2 className="mr-1 inline h-3 w-3" />
                    {exp.branchName} · {exp.category}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-xs font-bold text-slate-800 tabular-nums">
                    {formatGhs(exp.totalAmount)}
                  </p>
                  <FinanceStatusBadge status={exp.status} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

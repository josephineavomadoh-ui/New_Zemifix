'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  Mail,
  Plus,
  Receipt,
  Users,
} from 'lucide-react';
import { FINANCE_REFERENCE_DATE, filterByBranch } from './financeAnalytics';
import {
  buildAgeingSummary,
  computeDaysOverdue,
  formatGhs,
  formatShortDate,
  sumMoney,
  toPesewas,
} from './money';
import { downloadCsvFile } from './shared/csvExport';
import {
  FinanceCapabilityBanner,
  FinanceEmptyState,
  FinancePagination,
  FinanceStatusBadge,
  FinanceToolbar,
} from './shared/FinanceUi';
import type {
  CustomerAccount,
  CustomerInvoice,
  FinanceDataset,
  InvoiceStatus,
} from './types';

interface AccountsReceivableViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  globalSearch: string;
  onNewInvoice: () => void;
  onInspectInvoice: (invoice: CustomerInvoice) => void;
  onRecordPaymentForInvoice: (invoice: CustomerInvoice) => void;
  onSendReminder: (invoice: CustomerInvoice) => void;
  onNewCreditNote: (invoice: CustomerInvoice) => void;
}

type ArSubTab = 'invoices' | 'customers' | 'ageing' | 'overdue' | 'credits_recharges';
type SortKey = 'issueDate' | 'dueDate' | 'totalAmount' | 'balanceDue';

export const AccountsReceivableView: React.FC<AccountsReceivableViewProps> = ({
  dataset,
  selectedBranchId,
  globalSearch,
  onNewInvoice,
  onInspectInvoice,
  onRecordPaymentForInvoice,
  onSendReminder,
  onNewCreditNote,
}) => {
  const [subTab, setSubTab] = useState<ArSubTab>('invoices');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [customerFilter, setCustomerFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('issueDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerAccount | null>(null);
  const pageSize = 6;

  const cap = dataset.capabilities.find((c) => c.workspace === 'receivables');
  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const scopedInvoices = useMemo(
    () => filterByBranch(dataset.customerInvoices, selectedBranchId),
    [dataset.customerInvoices, selectedBranchId]
  );

  const filteredInvoices = useMemo(() => {
    const list = scopedInvoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (customerFilter !== 'ALL' && inv.customerId !== customerFilter) return false;
      if (effectiveQuery) {
        const hay = `${inv.invoiceNumber ?? ''} ${inv.draftReference} ${inv.customerName} ${
          inv.workOrderNumber ?? ''
        } ${inv.branchName}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const mul = sortAsc ? 1 : -1;
      if (sortKey === 'totalAmount' || sortKey === 'balanceDue') {
        return (a[sortKey] - b[sortKey]) * mul;
      }
      return a[sortKey].localeCompare(b[sortKey]) * mul;
    });
  }, [scopedInvoices, statusFilter, customerFilter, effectiveQuery, sortKey, sortAsc]);

  const pagedInvoices = filteredInvoices.slice((page - 1) * pageSize, page * pageSize);

  const openReceivableInvoices = scopedInvoices.filter(
    (i) =>
      ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status) &&
      toPesewas(i.balanceDue) > 0
  );
  const arBuckets = buildAgeingSummary(openReceivableInvoices, FINANCE_REFERENCE_DATE);

  const overdueList = openReceivableInvoices
    .filter(
      (i) =>
        i.status === 'OVERDUE' ||
        computeDaysOverdue(i.dueDate, FINANCE_REFERENCE_DATE) > 0
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const scopedCustomers = filterByBranch(dataset.customers, selectedBranchId).map((c) => {
    const custInvs = scopedInvoices.filter((i) => i.customerId === c.id);
    const outstanding = sumMoney(
      custInvs
        .filter((i) => ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status))
        .map((i) => i.balanceDue)
    );
    const billed = sumMoney(
      custInvs
        .filter((i) => ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'].includes(i.status))
        .map((i) => i.totalAmount)
    );
    return { ...c, outstanding, billed, invoiceCount: custInvs.length };
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
    setPage(1);
  };

  const handleExportAr = () => {
    downloadCsvFile(
      'zemifix_accounts_receivable.csv',
      ['Invoice / Draft Ref', 'Customer', 'Branch', 'Work Order', 'Issue Date', 'Due Date', 'Subtotal (GHS)', 'Total (GHS)', 'Paid (GHS)', 'Balance Due (GHS)', 'Status'],
      filteredInvoices.map((i) => [
        i.invoiceNumber ?? i.draftReference,
        i.customerName,
        i.branchName,
        i.workOrderNumber ?? '—',
        i.issueDate,
        i.dueDate,
        i.subtotal.toFixed(2),
        i.totalAmount.toFixed(2),
        i.paidAmount.toFixed(2),
        i.balanceDue.toFixed(2),
        i.status,
      ])
    );
  };

  const statuses: Array<{ id: string; label: string }> = [
    { id: 'ALL', label: 'All Statuses' },
    { id: 'DRAFT', label: 'Draft' },
    { id: 'PENDING_APPROVAL', label: 'Pending Approval' },
    { id: 'APPROVED', label: 'Approved' },
    { id: 'SENT', label: 'Sent' },
    { id: 'PARTIALLY_PAID', label: 'Partially Paid' },
    { id: 'OVERDUE', label: 'Overdue' },
    { id: 'PAID', label: 'Paid' },
  ];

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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total Open AR
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {formatGhs(sumMoney(openReceivableInvoices.map((i) => i.balanceDue)))}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Overdue Exposure
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-rose-700 tabular-nums">
            {formatGhs(sumMoney(overdueList.map((i) => i.balanceDue)))}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Draft / Awaiting Checker
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {
              scopedInvoices.filter((i) =>
                ['DRAFT', 'PENDING_APPROVAL'].includes(i.status)
              ).length
            }{' '}
            <span className="text-xs font-normal text-slate-500">invoices</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Credit Notes Applied
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-700 tabular-nums">
            {formatGhs(sumMoney(dataset.creditNotes.map((c) => c.totalAmount)))}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {/* Sub-Navigation + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 pt-2">
          <nav className="-mb-px flex flex-wrap gap-1" aria-label="Accounts Receivable views">
            {[
              { id: 'invoices', label: `Customer Invoices (${filteredInvoices.length})` },
              { id: 'customers', label: `Customer Accounts (${scopedCustomers.length})` },
              { id: 'ageing', label: 'AR Ageing Report' },
              { id: 'overdue', label: `Overdue Follow-up (${overdueList.length})` },
              { id: 'credits_recharges', label: 'Credit Notes & Internal Recharges' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as ArSubTab)}
                className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  subTab === t.id
                    ? 'border-[#FF5B00] text-[#0B1336]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="mb-2 flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportAr}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onNewInvoice}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Draft Invoice
            </button>
          </div>
        </div>

        {/* Tab 1: Invoices Table */}
        {subTab === 'invoices' && (
          <>
            <FinanceToolbar
              search={search}
              onSearchChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              searchPlaceholder="Search INV #, DRAFT ref, customer, WO #…"
            >
              <select
                aria-label="Filter by invoice status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by customer"
                value={customerFilter}
                onChange={(e) => {
                  setCustomerFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="ALL">All Customers</option>
                {dataset.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FinanceToolbar>

            {filteredInvoices.length === 0 ? (
              <FinanceEmptyState
                icon={Receipt}
                title="No customer invoices match your filter"
                description="Adjust search criteria or create a new draft invoice linked to a work order."
                actionLabel="Create Draft Invoice"
                onAction={onNewInvoice}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Invoice / Draft Ref</th>
                        <th className="px-4 py-3">Customer & WO</th>
                        <th className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleSort('issueDate')}
                            className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                          >
                            Issued <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleSort('dueDate')}
                            className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                          >
                            Due Date <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleSort('totalAmount')}
                            className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                          >
                            Total (GHS) <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleSort('balanceDue')}
                            className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                          >
                            Balance Due <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedInvoices.map((inv) => {
                        const canPay =
                          ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(
                            inv.status
                          ) && toPesewas(inv.balanceDue) > 0;
                        return (
                          <tr
                            key={inv.id}
                            onClick={() => onInspectInvoice(inv)}
                            className="cursor-pointer hover:bg-slate-50/80"
                          >
                            <td className="px-4 py-3">
                              <p className="font-mono font-bold text-[#0B1336]">
                                {inv.invoiceNumber ?? inv.draftReference}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {inv.invoiceType.replace(/_/g, ' ')}
                              </p>
                            </td>
                            <td className="max-w-[220px] px-4 py-3">
                              <p className="truncate font-semibold text-[#0F172A]">
                                {inv.customerName}
                              </p>
                              <p className="truncate text-[10px] text-slate-500">
                                {inv.branchName}
                                {inv.workOrderNumber ? ` · ${inv.workOrderNumber}` : ''}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                              {formatShortDate(inv.issueDate)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                              {formatShortDate(inv.dueDate)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                              {formatGhs(inv.totalAmount)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums ${
                                inv.status === 'OVERDUE'
                                  ? 'text-rose-700'
                                  : toPesewas(inv.balanceDue) > 0
                                  ? 'text-[#FF5B00]'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {formatGhs(inv.balanceDue)}
                            </td>
                            <td className="px-4 py-3">
                              <FinanceStatusBadge status={inv.status} />
                            </td>
                            <td
                              className="whitespace-nowrap px-4 py-3 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                {canPay && (
                                  <button
                                    type="button"
                                    onClick={() => onRecordPaymentForInvoice(inv)}
                                    className="rounded bg-[#0B1336] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#080E29]"
                                  >
                                    Record Payment
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onInspectInvoice(inv)}
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  Details
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <FinancePagination
                  page={page}
                  pageSize={pageSize}
                  totalItems={filteredInvoices.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )}

        {/* Tab 2: Customer Accounts */}
        {subTab === 'customers' && (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {scopedCustomers.map((c) => {
                const creditPct =
                  c.creditLimit > 0
                    ? Math.min(100, Math.round((c.outstanding / c.creditLimit) * 100))
                    : 0;
                return (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-semibold text-slate-400">
                            {c.customerNumber} · {c.contractRef}
                          </span>
                          <h4 className="text-sm font-bold text-[#0B1336]">{c.name}</h4>
                          <p className="text-[11px] text-slate-500">{c.branchName}</p>
                        </div>
                        <FinanceStatusBadge status={c.isActive ? 'ACTIVE' : 'CANCELLED'} />
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#F8FAFC] p-2.5 text-xs">
                        <div>
                          <p className="text-[10px] text-slate-400">Outstanding AR</p>
                          <p className="font-mono font-bold text-[#FF5B00] tabular-nums">
                            {formatGhs(c.outstanding)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Total Billed</p>
                          <p className="font-mono font-bold text-[#0B1336] tabular-nums">
                            {formatGhs(c.billed)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="mb-1 flex justify-between text-[10px] text-slate-500">
                          <span>Credit Limit Utilization</span>
                          <span className="font-mono tabular-nums">
                            {creditPct}% of {formatGhs(c.creditLimit, 0)}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              creditPct > 85 ? 'bg-rose-600' : 'bg-[#0B1336]'
                            }`}
                            style={{ width: `${creditPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                      <span className="truncate text-slate-500">
                        {c.contactName} · Net {c.paymentTermsDays}d
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="font-semibold text-[#0B1336] hover:text-[#FF5B00]"
                      >
                        View Statement →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedCustomer && (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Customer Account Detail
                    </p>
                    <h4 className="text-sm font-bold text-[#0B1336]">
                      {selectedCustomer.name} ({selectedCustomer.customerNumber})
                    </h4>
                    <p className="text-xs text-slate-600">
                      Contact: {selectedCustomer.contactName} · {selectedCustomer.email} ·{' '}
                      {selectedCustomer.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCustomer(null)}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Close Account View
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: AR Ageing */}
        {subTab === 'ageing' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Ageing Bucket</th>
                  <th className="px-4 py-3 text-right">Open Invoices</th>
                  <th className="px-4 py-3 text-right">Amount Due (GHS)</th>
                  <th className="px-4 py-3 text-right">Share (%)</th>
                  <th className="px-4 py-3">Exposure Distribution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {arBuckets.map((b) => (
                  <tr key={b.bucket}>
                    <td className="px-4 py-3 font-semibold text-[#0B1336]">{b.label}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{b.count}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#0B1336] tabular-nums">
                      {formatGhs(b.amount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {b.sharePercent}%
                    </td>
                    <td className="w-48 px-4 py-3">
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            b.bucket === 'OVER_90' || b.bucket === 'DAYS_61_90'
                              ? 'bg-rose-600'
                              : b.bucket === 'DAYS_31_60'
                              ? 'bg-amber-500'
                              : 'bg-[#0B1336]'
                          }`}
                          style={{ width: `${b.sharePercent}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: Overdue Management */}
        {subTab === 'overdue' && (
          <div>
            {overdueList.length === 0 ? (
              <FinanceEmptyState
                icon={Users}
                title="No overdue invoices"
                description="All open customer balances are currently within payment terms."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {overdueList.map((inv) => {
                  const days = Math.max(
                    0,
                    computeDaysOverdue(inv.dueDate, FINANCE_REFERENCE_DATE)
                  );
                  return (
                    <div
                      key={inv.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-rose-600" />
                          <span className="font-mono text-xs font-bold text-[#0B1336]">
                            {inv.invoiceNumber ?? inv.draftReference}
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {inv.customerName}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Due {formatShortDate(inv.dueDate)} ·{' '}
                          <strong className="text-rose-700">{days} days overdue</strong> ·
                          Contract {inv.contractRef ?? 'Standard'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-2 font-mono text-sm font-bold text-rose-700 tabular-nums">
                          {formatGhs(inv.balanceDue)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSendReminder(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          Log Reminder
                        </button>
                        <button
                          type="button"
                          onClick={() => onNewCreditNote(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Issue Credit Note
                        </button>
                        <button
                          type="button"
                          onClick={() => onRecordPaymentForInvoice(inv)}
                          className="rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
                        >
                          Record Payment
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Credit Notes & Internal Recharges (existing ZemiFix Finance models) */}
        {subTab === 'credits_recharges' && (
          <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <div className="p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0B1336]">
                Credit Notes Issued (/api/finance/credit-notes)
              </h4>
              <div className="space-y-2">
                {dataset.creditNotes.map((cn) => (
                  <div
                    key={cn.id}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#0B1336]">
                        {cn.creditNoteNumber}
                      </span>
                      <span className="font-mono font-bold text-rose-700 tabular-nums">
                        -{formatGhs(cn.totalAmount)}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-700">
                      {cn.customerName} · Against {cn.invoiceNumber}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{cn.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0B1336]">
                Internal Departmental Recharges (/api/finance/internal-recharges)
              </h4>
              <div className="space-y-2">
                {dataset.internalRecharges.map((rch) => (
                  <div
                    key={rch.id}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#0B1336]">
                        {rch.rechargeNumber}
                      </span>
                      <span className="font-mono font-bold text-[#0B1336] tabular-nums">
                        {formatGhs(rch.amount)}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-700">
                      {rch.fromDepartment} → {rch.toDepartment} ({rch.workOrderNumber})
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{rch.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

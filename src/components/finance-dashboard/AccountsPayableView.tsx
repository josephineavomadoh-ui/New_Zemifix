'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Plus,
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
import type { FinanceDataset, SupplierInvoice } from './types';

interface AccountsPayableViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  globalSearch: string;
  onInspectSupplierInvoice: (inv: SupplierInvoice) => void;
  onScheduleSupplierPayment: (inv: SupplierInvoice) => void;
  onRecordSupplierInvoice: () => void;
}

type ApTab = 'invoices' | 'obligations' | 'suppliers' | 'ageing';

export const AccountsPayableView: React.FC<AccountsPayableViewProps> = ({
  dataset,
  selectedBranchId,
  globalSearch,
  onInspectSupplierInvoice,
  onScheduleSupplierPayment,
  onRecordSupplierInvoice,
}) => {
  const [tab, setTab] = useState<ApTab>('invoices');
  const [search, setSearch] = useState('');
  const [matchFilter, setMatchFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const cap = dataset.capabilities.find((c) => c.workspace === 'payables');
  const query = (search || globalSearch).trim().toLowerCase();

  const scoped = useMemo(
    () => filterByBranch(dataset.supplierInvoices, selectedBranchId),
    [dataset.supplierInvoices, selectedBranchId]
  );

  const filtered = useMemo(() => {
    return scoped.filter((s) => {
      if (matchFilter !== 'ALL' && s.threeWayMatch !== matchFilter) return false;
      if (query) {
        const hay = `${s.supplierInvoiceNumber} ${s.vendorName} ${s.poNumber} ${
          s.grnNumber ?? ''
        }`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [scoped, matchFilter, query]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const openPayables = scoped.filter(
    (s) => s.status !== 'PAID' && toPesewas(s.balanceDue) > 0
  );
  const apBuckets = buildAgeingSummary(openPayables, FINANCE_REFERENCE_DATE);

  const vendorRows = filterByBranch(dataset.vendors, selectedBranchId).map((v) => {
    const vInvoices = scoped.filter((s) => s.vendorId === v.id);
    const balance = sumMoney(
      vInvoices.filter((s) => s.status !== 'PAID').map((s) => s.balanceDue)
    );
    const totalBilled = sumMoney(vInvoices.map((s) => s.totalAmount));
    return { ...v, balance, totalBilled, count: vInvoices.length };
  });

  const handleExportAp = () => {
    downloadCsvFile(
      'zemifix_accounts_payable.csv',
      ['Supplier Invoice #', 'Vendor', 'PO #', 'GRN #', 'Due Date', 'Total (GHS)', 'Balance Due (GHS)', '3-Way Match', 'Status'],
      filtered.map((s) => [
        s.supplierInvoiceNumber,
        s.vendorName,
        s.poNumber,
        s.grnNumber ?? 'N/A',
        s.dueDate,
        s.totalAmount.toFixed(2),
        s.balanceDue.toFixed(2),
        s.threeWayMatch,
        s.status,
      ])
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total AP Liabilities
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {formatGhs(sumMoney(openPayables.map((s) => s.balanceDue)))}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            3-Way Matched Ready
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {formatGhs(
              sumMoney(
                openPayables
                  .filter((s) => s.threeWayMatch === 'MATCHED')
                  .map((s) => s.balanceDue)
              )
            )}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Variance / Disputed
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-rose-700 tabular-nums">
            {
              openPayables.filter((s) => s.threeWayMatch !== 'MATCHED')
                .length
            }{' '}
            <span className="text-xs font-normal text-slate-500">held</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Active Suppliers
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {vendorRows.length}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 pt-2">
          <nav className="-mb-px flex flex-wrap gap-1" aria-label="Accounts Payable views">
            {[
              { id: 'invoices', label: `Supplier Invoices (${filtered.length})` },
              { id: 'obligations', label: `Payment Obligations (${openPayables.length})` },
              { id: 'suppliers', label: `Supplier Accounts (${vendorRows.length})` },
              { id: 'ageing', label: 'Payables Ageing' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as ApTab)}
                className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  tab === t.id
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
              onClick={handleExportAp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onRecordSupplierInvoice}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Supplier Bill
            </button>
          </div>
        </div>

        {tab === 'invoices' && (
          <>
            <FinanceToolbar
              search={search}
              onSearchChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              searchPlaceholder="Search supplier bill, vendor, PO #, GRN #…"
            >
              <select
                aria-label="Filter by 3-way match status"
                value={matchFilter}
                onChange={(e) => {
                  setMatchFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="ALL">All 3-Way Match States</option>
                <option value="MATCHED">Matched</option>
                <option value="QUANTITY_VARIANCE">Quantity Variance</option>
                <option value="PRICE_VARIANCE">Price Variance</option>
                <option value="UNMATCHED">Unmatched</option>
              </select>
            </FinanceToolbar>

            {filtered.length === 0 ? (
              <FinanceEmptyState
                icon={CreditCard}
                title="No supplier invoices found"
                description="Log a supplier invoice against an approved Purchase Order to run 3-way match verification."
                actionLabel="Log Supplier Bill"
                onAction={onRecordSupplierInvoice}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Supplier Bill #</th>
                        <th className="px-4 py-3">Vendor</th>
                        <th className="px-4 py-3">PO / GRN Match</th>
                        <th className="px-4 py-3">Due Date</th>
                        <th className="px-4 py-3 text-right">Total (GHS)</th>
                        <th className="px-4 py-3 text-right">Balance Due</th>
                        <th className="px-4 py-3">3-Way Match</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paged.map((s) => (
                        <tr
                          key={s.id}
                          onClick={() => onInspectSupplierInvoice(s)}
                          className="cursor-pointer hover:bg-slate-50/80"
                        >
                          <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">
                            {s.supplierInvoiceNumber}
                          </td>
                          <td className="max-w-[180px] px-4 py-3">
                            <p className="truncate font-semibold text-[#0F172A]">
                              {s.vendorName}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              {s.branchName}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                            <p>{s.poNumber}</p>
                            <p className="text-[10px] text-slate-400">
                              {s.grnNumber ?? 'No GRN'}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {formatShortDate(s.dueDate)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums">
                            {formatGhs(s.totalAmount)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#FF5B00] tabular-nums">
                            {formatGhs(s.balanceDue)}
                          </td>
                          <td className="px-4 py-3">
                            <FinanceStatusBadge status={s.threeWayMatch} />
                          </td>
                          <td className="px-4 py-3">
                            <FinanceStatusBadge status={s.status} />
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {s.status !== 'PAID' &&
                            s.threeWayMatch === 'MATCHED' &&
                            toPesewas(s.balanceDue) > 0 ? (
                              <button
                                type="button"
                                onClick={() => onScheduleSupplierPayment(s)}
                                className="rounded bg-[#0B1336] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#080E29]"
                              >
                                Queue Payment
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onInspectSupplierInvoice(s)}
                                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Inspect
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <FinancePagination
                  page={page}
                  pageSize={pageSize}
                  totalItems={filtered.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )}

        {tab === 'obligations' && (
          <div className="divide-y divide-slate-100">
            {openPayables
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
              .map((s) => {
                const daysOverdue = computeDaysOverdue(s.dueDate, FINANCE_REFERENCE_DATE);
                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {s.threeWayMatch === 'MATCHED' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        )}
                        <span className="font-mono text-xs font-bold text-[#0B1336]">
                          {s.supplierInvoiceNumber}
                        </span>
                        <span className="text-xs font-semibold text-slate-800">
                          {s.vendorName}
                        </span>
                        <FinanceStatusBadge status={s.threeWayMatch} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Due {formatShortDate(s.dueDate)} ·{' '}
                        {daysOverdue > 0 ? (
                          <strong className="text-rose-700">
                            {daysOverdue} days past due
                          </strong>
                        ) : (
                          <span>Due in {Math.abs(daysOverdue)} days</span>
                        )}{' '}
                        · PO {s.poNumber}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[#0B1336] tabular-nums">
                        {formatGhs(s.balanceDue)}
                      </span>
                      {s.threeWayMatch === 'MATCHED' ? (
                        <button
                          type="button"
                          onClick={() => onScheduleSupplierPayment(s)}
                          className="rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
                        >
                          Initiate Payment
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onInspectSupplierInvoice(s)}
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          Resolve Variance
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {tab === 'suppliers' && (
          <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
            {vendorRows.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] text-slate-400">
                      {v.code} · TIN {v.taxId ?? 'N/A'}
                    </span>
                    <h4 className="text-sm font-bold text-[#0B1336]">
                      {v.registeredName}
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      <Building2 className="mr-1 inline h-3 w-3" />
                      {v.branchName} · Net {v.paymentTermsDays} days
                    </p>
                  </div>
                  <FinanceStatusBadge status={v.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#F8FAFC] p-2.5">
                  <div>
                    <p className="text-[10px] text-slate-400">Outstanding Payable</p>
                    <p className="font-mono font-bold text-[#FF5B00] tabular-nums">
                      {formatGhs(v.balance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Total Billed</p>
                    <p className="font-mono font-bold text-[#0B1336] tabular-nums">
                      {formatGhs(v.totalBilled)}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">
                  {v.contactPerson} · {v.email} · {v.phone}
                </p>
              </div>
            ))}
          </div>
        )}

        {tab === 'ageing' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Ageing Bucket</th>
                  <th className="px-4 py-3 text-right">Bills</th>
                  <th className="px-4 py-3 text-right">Payable Balance (GHS)</th>
                  <th className="px-4 py-3 text-right">Share (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {apBuckets.map((b) => (
                  <tr key={b.bucket}>
                    <td className="px-4 py-3 font-semibold text-[#0B1336]">{b.label}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{b.count}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#FF5B00] tabular-nums">
                      {formatGhs(b.amount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {b.sharePercent}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

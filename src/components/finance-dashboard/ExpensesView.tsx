'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileText, Paperclip, Plus, ReceiptText } from 'lucide-react';
import { filterByBranch } from './financeAnalytics';
import { addMoney, formatGhs, formatShortDate, sumMoney } from './money';
import { downloadCsvFile } from './shared/csvExport';
import {
  FinanceCapabilityBanner,
  FinanceEmptyState,
  FinancePagination,
  FinanceStatusBadge,
  FinanceToolbar,
} from './shared/FinanceUi';
import type { ExpenseCategory, ExpenseRecord, FinanceDataset } from './types';

interface ExpensesViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  globalSearch: string;
  onSubmitExpense: () => void;
  onInspectExpense: (expense: ExpenseRecord) => void;
}

const CATEGORIES: Array<'ALL' | ExpenseCategory> = [
  'ALL',
  'Spare Parts',
  'Technician Labour',
  'Contractor Services',
  'Fuel & Transport',
  'Utilities & Power',
  'Calibration & Tools',
];

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  dataset,
  selectedBranchId,
  globalSearch,
  onSubmitExpense,
  onInspectExpense,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const cap = dataset.capabilities.find((c) => c.workspace === 'expenses');
  const query = (search || globalSearch).trim().toLowerCase();

  const scoped = useMemo(
    () => filterByBranch(dataset.expenses, selectedBranchId),
    [dataset.expenses, selectedBranchId]
  );

  const filtered = useMemo(() => {
    return scoped
      .filter((e) => {
        if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
        if (query) {
          const hay = `${e.expenseNumber} ${e.description} ${e.category} ${e.departmentName} ${
            e.workOrderNumber ?? ''
          } ${e.vendorName ?? ''}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [scoped, categoryFilter, statusFilter, query]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const approvedTotal = sumMoney(
    scoped
      .filter((e) => e.status === 'APPROVED' || e.status === 'PAID')
      .map((e) => e.totalAmount)
  );
  const pendingTotal = sumMoney(
    scoped.filter((e) => e.status === 'PENDING_APPROVAL').map((e) => e.totalAmount)
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of scoped) {
      if (e.status === 'REJECTED') continue;
      map.set(e.category, addMoney(map.get(e.category) ?? 0, e.totalAmount));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [scoped]);

  const handleExport = () => {
    downloadCsvFile(
      'zemifix_operating_expenses.csv',
      [
        'Expense #',
        'Date',
        'Category',
        'Description',
        'Department',
        'Branch',
        'Work Order',
        'Subtotal (GHS)',
        'Tax (GHS)',
        'Total (GHS)',
        'Status',
      ],
      filtered.map((e) => [
        e.expenseNumber,
        e.date,
        e.category,
        e.description,
        e.departmentName,
        e.branchName,
        e.workOrderNumber ?? '—',
        e.subtotal.toFixed(2),
        e.taxAmount.toFixed(2),
        e.totalAmount.toFixed(2),
        e.status,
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

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Approved & Paid Spend
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {formatGhs(approvedTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Pending Checker Approval
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {formatGhs(pendingTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Work-Order Linked Claims
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {scoped.filter((e) => Boolean(e.workOrderNumber)).length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Top Spend Category
          </p>
          <p className="mt-1 truncate text-sm font-bold text-[#FF5B00]">
            {categoryTotals[0]?.[0] ?? '—'}
          </p>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {categoryTotals.map(([cat, total]) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategoryFilter((cur) => (cur === cat ? 'ALL' : cat));
              setPage(1);
            }}
            className={`rounded-xl border p-3 text-left transition-colors ${
              categoryFilter === cat
                ? 'border-[#FF5B00] bg-orange-50/50'
                : 'border-[#E2E8F0] bg-white hover:border-slate-300'
            }`}
          >
            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {cat}
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-[#0B1336] tabular-nums">
              {formatGhs(total)}
            </p>
          </button>
        ))}
      </div>

      {/* Main Expenses Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-[#0B1336]">
              Expense Claims & Maintenance Costing Register
            </h3>
            <p className="text-[11px] text-slate-500">
              Click any row to inspect tax breakdown, work-order link, and supporting receipts.
            </p>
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
              onClick={onSubmitExpense}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
            >
              <Plus className="h-3.5 w-3.5" />
              Submit Expense
            </button>
          </div>
        </div>

        <FinanceToolbar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="Search EXP #, description, WO #, vendor…"
        >
          <select
            aria-label="Filter by expense category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by expense status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="APPROVED">Approved</option>
            <option value="PAID">Paid</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </FinanceToolbar>

        {filtered.length === 0 ? (
          <FinanceEmptyState
            icon={ReceiptText}
            title="No expense records found"
            description="No expenses match the active filters. Submit a new maintenance or operational expense claim."
            actionLabel="Submit Expense"
            onAction={onSubmitExpense}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Expense #</th>
                    <th className="px-4 py-3">Description & Category</th>
                    <th className="px-4 py-3">Dept / Branch</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Docs</th>
                    <th className="px-4 py-3 text-right">Total (GHS)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((exp) => (
                    <tr
                      key={exp.id}
                      onClick={() => onInspectExpense(exp)}
                      className="cursor-pointer hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0B1336]">
                          {exp.expenseNumber}
                        </p>
                        {exp.workOrderNumber && (
                          <p className="font-mono text-[10px] text-[#FF5B00]">
                            {exp.workOrderNumber}
                          </p>
                        )}
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        <p className="truncate font-semibold text-[#0F172A]">
                          {exp.description}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {exp.category}
                          {exp.vendorName ? ` · ${exp.vendorName}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-700">{exp.departmentName}</p>
                        <p className="text-[10px] text-slate-400">{exp.branchName}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatShortDate(exp.date)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600">
                          <Paperclip className="h-3 w-3" />
                          {exp.documents.length}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#0B1336] tabular-nums">
                        {formatGhs(exp.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <FinanceStatusBadge status={exp.status} />
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onInspectExpense(exp)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-3 w-3" />
                          Inspect
                        </button>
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
      </div>
    </div>
  );
};

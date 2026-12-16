'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Plus,
} from 'lucide-react';
import { filterByBranch } from './financeAnalytics';
import { formatGhs, sumMoney } from './money';
import { downloadCsvFile } from './shared/csvExport';
import {
  FinanceEmptyState,
  FinanceKpiCard,
  FinancePagination,
  FinanceStatusBadge,
  FinanceToolbar,
} from './shared/FinanceUi';
import type { FinanceDataset, QuoteRecord } from './types';

interface QuotationsViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  globalSearch: string;
  onNewQuote?: () => void;
  onRefresh?: () => void;
}

export const QuotationsView: React.FC<QuotationsViewProps> = ({
  dataset,
  selectedBranchId,
  globalSearch,
  onNewQuote,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const scopedQuotes = useMemo(() => {
    const list = dataset.quotes ?? [];
    return filterByBranch(list, selectedBranchId);
  }, [dataset.quotes, selectedBranchId]);

  const filteredQuotes = useMemo(() => {
    return scopedQuotes.filter((q) => {
      if (statusFilter !== 'ALL' && q.status !== statusFilter) return false;
      if (effectiveQuery) {
        const hay = `${q.quoteNumber} ${q.title} ${q.customerName} ${q.branchName}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [scopedQuotes, statusFilter, effectiveQuery]);

  const pagedQuotes = filteredQuotes.slice((page - 1) * pageSize, page * pageSize);

  // Summary Metrics
  const totalCount = scopedQuotes.length;
  const draftCount = scopedQuotes.filter((q) => q.status === 'DRAFT').length;
  const pendingAcceptanceCount = scopedQuotes.filter(
    (q) => q.status === 'APPROVED' || q.status === 'DRAFT'
  ).length;
  const acceptedPipelineTotal = sumMoney(
    scopedQuotes.filter((q) => q.status === 'ACCEPTED').map((q) => q.totalAmount)
  );

  const handleExportCsv = () => {
    downloadCsvFile(
      'zemifix_quotations.csv',
      ['Quote #', 'Title', 'Customer', 'Branch', 'Subtotal', 'Tax', 'Total Amount', 'Status', 'Valid Until'],
      filteredQuotes.map((q) => [
        q.quoteNumber,
        q.title,
        q.customerName,
        q.branchName,
        q.subtotal,
        q.taxAmount,
        q.totalAmount,
        q.status,
        q.validUntil,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinanceKpiCard
          label="Total Quotations"
          value={String(totalCount)}
          subLabel={`${scopedQuotes.length} issued in branch scope`}
          icon={FileText}
        />
        <FinanceKpiCard
          label="Draft Quotations"
          value={String(draftCount)}
          subLabel="Awaiting commercial review"
          icon={Clock}
        />
        <FinanceKpiCard
          label="Pending Acceptance"
          value={String(pendingAcceptanceCount)}
          subLabel="Awaiting client decision"
          icon={FileCheck2}
        />
        <FinanceKpiCard
          label="Accepted Pipeline"
          value={formatGhs(acceptedPipelineTotal)}
          subLabel="Client accepted — ready for execution"
          icon={CheckCircle2}
        />
      </div>

      {/* Toolbar & Filters */}
      <FinanceToolbar
        searchPlaceholder="Filter quotes by number, title, customer..."
        search={search}
        onSearchChange={setSearch}
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="ALL">Status: All</option>
            <option value="DRAFT">Draft</option>
            <option value="APPROVED">Approved</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Export CSV
          </button>
          {onNewQuote && (
            <button
              type="button"
              onClick={onNewQuote}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 text-xs font-bold text-white hover:bg-[#E65200] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Quotation
            </button>
          )}
        </div>
      </FinanceToolbar>

      {/* Table & Pagination */}
      {filteredQuotes.length === 0 ? (
        <FinanceEmptyState
          icon={FileText}
          title="No matching quotations found"
          description="Adjust your search criteria or select another status filter to view commercial quotations."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-600">
                  <th className="px-4 py-3">Quote #</th>
                  <th className="px-4 py-3">Title & Customer</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                  <th className="px-4 py-3 text-right">Ghana Tax</th>
                  <th className="px-4 py-3 text-right">Total Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3 text-right">Client Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedQuotes.map((q) => (
                  <tr key={q.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-[#0B1336] whitespace-nowrap">
                      {q.quoteNumber}
                    </td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <p className="font-semibold text-[#0F172A] truncate" title={q.title}>
                        {q.title}
                      </p>
                      <p className="text-[11px] font-medium text-blue-800 truncate">
                        {q.customerName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {q.branchName}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatGhs(q.subtotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                      {formatGhs(q.taxAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#0B1336]">
                      {formatGhs(q.totalAmount)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <FinanceStatusBadge status={q.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {q.validUntil}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-medium text-slate-600">
                      {q.status === 'ACCEPTED' ? (
                        <span className="text-emerald-700 font-semibold">Accepted via Portal</span>
                      ) : q.status === 'REJECTED' ? (
                        <span className="text-rose-700 font-semibold">Declined via Portal</span>
                      ) : (
                        <span className="text-amber-700">Awaiting Client Decision</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <FinancePagination
            totalItems={filteredQuotes.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, Download, FileSpreadsheet, Printer } from 'lucide-react';
import { buildFinancialReport } from './financeAnalytics';
import { downloadCsvFile } from './shared/csvExport';
import { FinanceCapabilityBanner } from './shared/FinanceUi';
import type { FinanceDataset, FinancialReportId, TaxConfig } from './types';

interface ReportsViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  taxConfig: TaxConfig;
}

const REPORT_CATALOG: Array<{
  id: FinancialReportId;
  label: string;
  category: string;
}> = [
  { id: 'income_statement', label: 'Income Statement (P&L)', category: 'Statements' },
  { id: 'balance_sheet', label: 'Balance Sheet (Sub-Ledger)', category: 'Statements' },
  { id: 'cash_flow_statement', label: 'Cash-Flow Statement', category: 'Statements' },
  { id: 'revenue_report', label: 'Revenue & Invoice Register', category: 'Ledgers' },
  { id: 'expense_report', label: 'Operating Expense Report', category: 'Ledgers' },
  { id: 'ar_ageing', label: 'Accounts Receivable Ageing', category: 'Ageing' },
  { id: 'ap_ageing', label: 'Accounts Payable Ageing', category: 'Ageing' },
  { id: 'budget_performance', label: 'Budget Performance & Variance', category: 'Control' },
  { id: 'tax_report', label: 'Ghana Statutory Tax Report', category: 'Statutory' },
  { id: 'branch_financial', label: 'Branch Financial Performance', category: 'Branch' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  dataset,
  selectedBranchId,
  taxConfig,
}) => {
  const [selectedReportId, setSelectedReportId] =
    useState<FinancialReportId>('income_statement');

  const cap = dataset.capabilities.find((c) => c.workspace === 'reports');

  const report = useMemo(
    () => buildFinancialReport(selectedReportId, dataset, selectedBranchId, taxConfig),
    [selectedReportId, dataset, selectedBranchId, taxConfig]
  );

  const handleExportCsv = () => {
    downloadCsvFile(
      `zemifix_report_${report.reportId}.csv`,
      report.columns,
      report.rows
    );
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Report Catalog */}
        <aside className="rounded-xl border border-[#E2E8F0] bg-white p-3 lg:col-span-3">
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Financial Report Library (10)
          </p>
          <div className="space-y-1">
            {REPORT_CATALOG.map((r) => {
              const active = selectedReportId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReportId(r.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[#0B1336] font-semibold text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{r.label}</span>
                  <span
                    className={`ml-2 text-[10px] ${
                      active ? 'text-orange-300' : 'text-slate-400'
                    }`}
                  >
                    {r.category}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Report Canvas */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-9">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-[#FF5B00]" />
                <h2 className="text-sm font-bold text-[#0B1336]">{report.title}</h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">{report.subtitle}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Backend Note / Partial Gap Warning */}
          <div
            className={`mx-5 mt-4 flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-[11px] ${
              report.isPartialBackendGap
                ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
            }`}
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              <strong>Architecture Scope:</strong> {report.backendNote}
            </p>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
            {report.summaryPairs.map((pair) => (
              <div
                key={pair.label}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {pair.label}
                </p>
                <p
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    pair.tone === 'positive'
                      ? 'text-emerald-700'
                      : pair.tone === 'negative'
                      ? 'text-rose-700'
                      : pair.tone === 'warning'
                      ? 'text-amber-700'
                      : 'text-[#0B1336]'
                  }`}
                >
                  {pair.value}
                </p>
              </div>
            ))}
          </div>

          {/* Tabular Report Output */}
          <div className="overflow-x-auto border-t border-[#E2E8F0]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {report.columns.map((col) => (
                    <th key={col} className="px-4 py-3">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60">
                    {row.map((cell, cIdx) => {
                      const str = String(cell);
                      const isNumericLike =
                        str.startsWith('GH₵') ||
                        str.startsWith('(GH₵') ||
                        str.endsWith('%') ||
                        typeof cell === 'number';
                      return (
                        <td
                          key={cIdx}
                          className={`px-4 py-2.5 ${
                            isNumericLike
                              ? 'font-mono font-semibold text-[#0B1336] tabular-nums'
                              : cIdx === 0
                              ? 'font-semibold text-[#0F172A]'
                              : 'text-slate-700'
                          }`}
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

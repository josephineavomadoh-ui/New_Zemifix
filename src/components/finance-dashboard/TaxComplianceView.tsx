'use client';

import React, { useMemo, useState } from 'react';
import { Check, Download, RotateCcw, Scale } from 'lucide-react';
import { filterByBranch } from './financeAnalytics';
import { addMoney, formatGhs, formatShortDate, subMoney, sumMoney } from './money';
import { downloadCsvFile } from './shared/csvExport';
import { FinanceCapabilityBanner, FinanceStatusBadge } from './shared/FinanceUi';
import {
  DEFAULT_GHANA_TAX_CONFIG,
  calculateConfiguredTax,
  getCombinedEffectiveRatePercent,
} from './taxEngine';
import type { FinanceDataset, TaxConfig, TaxSchemeId } from './types';

interface TaxComplianceViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  taxConfig: TaxConfig;
  onUpdateTaxConfig: (next: TaxConfig) => void;
}

export const TaxComplianceView: React.FC<TaxComplianceViewProps> = ({
  dataset,
  selectedBranchId,
  taxConfig,
  onUpdateTaxConfig,
}) => {
  const [sampleAmount, setSampleAmount] = useState<string>('10000');
  const [savedNotice, setSavedNotice] = useState(false);

  const cap = dataset.capabilities.find((c) => c.workspace === 'tax');

  const scopedInvoices = useMemo(
    () =>
      filterByBranch(dataset.customerInvoices, selectedBranchId).filter((i) =>
        ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'].includes(i.status)
      ),
    [dataset.customerInvoices, selectedBranchId]
  );

  const scopedSupplierInvoices = useMemo(
    () => filterByBranch(dataset.supplierInvoices, selectedBranchId),
    [dataset.supplierInvoices, selectedBranchId]
  );

  const scopedExpenses = useMemo(
    () =>
      filterByBranch(dataset.expenses, selectedBranchId).filter(
        (e) => e.status === 'APPROVED' || e.status === 'PAID'
      ),
    [dataset.expenses, selectedBranchId]
  );

  const outputVat = sumMoney(scopedInvoices.map((i) => i.vatAmount));
  const outputNhil = sumMoney(scopedInvoices.map((i) => i.nhilAmount));
  const outputGetFund = sumMoney(scopedInvoices.map((i) => i.getFundAmount));
  const outputOther = sumMoney(scopedInvoices.map((i) => i.otherTaxAmount));
  const grossOutputTax = addMoney(
    addMoney(outputVat, outputNhil),
    addMoney(outputGetFund, outputOther)
  );

  const creditTaxOffset = sumMoney(
    dataset.creditNotes
      .filter((c) => scopedInvoices.some((i) => i.id === c.invoiceId))
      .map((c) => c.totalTax)
  );
  const netOutputTax = Math.max(0, subMoney(grossOutputTax, creditTaxOffset));

  const supplierInputTax = sumMoney(scopedSupplierInvoices.map((s) => s.taxAmount));
  const expenseInputTax = sumMoney(scopedExpenses.map((e) => e.taxAmount));
  const totalInputTax = addMoney(supplierInputTax, expenseInputTax);
  const netGraPayable = subMoney(netOutputTax, totalInputTax);

  const previewCalc = calculateConfiguredTax(Number(sampleAmount) || 0, taxConfig);
  const effectiveRate = getCombinedEffectiveRatePercent(taxConfig);

  const handleToggleComponent = (compId: string) => {
    const next: TaxConfig = {
      ...taxConfig,
      scheme: 'CUSTOM',
      schemeLabel: 'Custom Configured Tax Matrix',
      updatedAt: new Date().toISOString(),
      components: taxConfig.components.map((c) =>
        c.id === compId ? { ...c, enabled: !c.enabled } : c
      ),
    };
    onUpdateTaxConfig(next);
    flashSaved();
  };

  const handleRateChange = (compId: string, nextRate: number) => {
    const safeRate = Number.isFinite(nextRate) ? Math.max(0, Math.min(50, nextRate)) : 0;
    const next: TaxConfig = {
      ...taxConfig,
      scheme: 'CUSTOM',
      schemeLabel: 'Custom Configured Tax Matrix',
      updatedAt: new Date().toISOString(),
      components: taxConfig.components.map((c) =>
        c.id === compId ? { ...c, ratePercent: safeRate } : c
      ),
    };
    onUpdateTaxConfig(next);
    flashSaved();
  };

  const handleSchemeChange = (scheme: TaxSchemeId) => {
    if (scheme === 'GHANA_STATUTORY_2026') {
      onUpdateTaxConfig({
        ...DEFAULT_GHANA_TAX_CONFIG,
        taxInclusive: taxConfig.taxInclusive,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onUpdateTaxConfig({
        ...taxConfig,
        scheme,
        schemeLabel:
          scheme === 'ZERO_RATED'
            ? 'Zero-Rated Export / Statutory Exemption (0%)'
            : scheme === 'EXEMPT'
            ? 'VAT Exempt Supply (0%)'
            : 'Custom Configured Tax Matrix',
        updatedAt: new Date().toISOString(),
      });
    }
    flashSaved();
  };

  const flashSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleExportTaxLedger = () => {
    downloadCsvFile(
      'zemifix_gra_tax_ledger.csv',
      ['Document #', 'Type', 'Counterparty', 'Date', 'Taxable Base (GHS)', 'Tax Amount (GHS)', 'Direction'],
      [
        ...scopedInvoices.map((i) => [
          i.invoiceNumber ?? i.draftReference,
          'Customer Invoice',
          i.customerName,
          i.issueDate,
          i.subtotal.toFixed(2),
          subMoney(i.totalAmount, i.subtotal).toFixed(2),
          'OUTPUT_TAX',
        ]),
        ...scopedSupplierInvoices.map((s) => [
          s.supplierInvoiceNumber,
          'Supplier Bill',
          s.vendorName,
          s.invoiceDate,
          s.subtotal.toFixed(2),
          s.taxAmount.toFixed(2),
          'INPUT_TAX',
        ]),
      ]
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

      {/* GRA Tax Liability KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Net Output Tax (Sales)
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {formatGhs(netOutputTax)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            After {formatGhs(creditTaxOffset)} credit note adjustment
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Claimable Input Tax
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {formatGhs(totalInputTax)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Supplier bills + approved expense VAT
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Net GRA Tax Position
          </p>
          <p
            className={`mt-1 font-mono text-lg font-bold tabular-nums ${
              netGraPayable > 0 ? 'text-[#FF5B00]' : 'text-emerald-700'
            }`}
          >
            {formatGhs(Math.max(0, netGraPayable))}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {netGraPayable >= 0 ? 'Payable to GRA' : 'Input tax credit carry-forward'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Active Combined Rate
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {effectiveRate.toFixed(1)}%
          </p>
          <p className="mt-0.5 truncate text-[10px] text-slate-500">
            {taxConfig.taxInclusive ? 'Tax-Inclusive Pricing' : 'Tax-Exclusive Pricing'}
          </p>
        </div>
      </div>

      {/* Interactive Rate Configurator + Live Calculator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1336]">
                <Scale className="h-4 w-4 text-[#FF5B00]" />
                Configurable Tax Rate Matrix
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Changes apply immediately to new invoices & expenses in this workspace.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <Check className="h-3.5 w-3.5" /> Updated
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  onUpdateTaxConfig(DEFAULT_GHANA_TAX_CONFIG);
                  flashSaved();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Ghana Default
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div>
              <label
                htmlFor="tax-scheme-select"
                className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500"
              >
                Tax Scheme
              </label>
              <select
                id="tax-scheme-select"
                value={taxConfig.scheme}
                onChange={(e) => handleSchemeChange(e.target.value as TaxSchemeId)}
                className="mt-1 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="GHANA_STATUTORY_2026">GHANA_STATUTORY_2026 (20%)</option>
                <option value="ZERO_RATED">ZERO_RATED (0%)</option>
                <option value="EXEMPT">EXEMPT (0%)</option>
                <option value="CUSTOM">CUSTOM MATRIX</option>
              </select>
            </div>

            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={taxConfig.taxInclusive}
                onChange={(e) => {
                  onUpdateTaxConfig({
                    ...taxConfig,
                    taxInclusive: e.target.checked,
                    updatedAt: new Date().toISOString(),
                  });
                  flashSaved();
                }}
                className="h-4 w-4 rounded border-slate-300 accent-[#FF5B00]"
              />
              Tax-Inclusive Line Pricing
            </label>
          </div>

          <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {taxConfig.components.map((comp) => (
              <div
                key={comp.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Enable ${comp.label}`}
                    checked={comp.enabled}
                    onChange={() => handleToggleComponent(comp.id)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#FF5B00]"
                  />
                  <div>
                    <p className="font-semibold text-[#0F172A]">{comp.label}</p>
                    <p className="text-[10px] text-slate-400">{comp.statutoryRef}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="50"
                    aria-label={`${comp.code} rate percent`}
                    value={comp.ratePercent}
                    disabled={!comp.enabled}
                    onChange={(e) =>
                      handleRateChange(comp.id, parseFloat(e.target.value))
                    }
                    className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-right font-mono text-xs font-bold text-[#0B1336] focus:border-[#FF5B00] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                  />
                  <span className="font-mono text-xs text-slate-500">%</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Tax Preview Sandbox */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-5">
          <h3 className="text-sm font-bold text-[#0B1336]">
            Live Tax Calculation Preview
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Test any net or gross GHS amount using the active configuration.
          </p>

          <div className="mt-3">
            <label
              htmlFor="tax-preview-amount"
              className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500"
            >
              {taxConfig.taxInclusive ? 'Gross Amount (Incl. Tax, GHS)' : 'Taxable Subtotal (GHS)'}
            </label>
            <input
              id="tax-preview-amount"
              type="number"
              min="0"
              step="100"
              value={sampleAmount}
              onChange={(e) => setSampleAmount(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm font-bold text-[#0B1336] focus:border-[#FF5B00] focus:outline-none"
            />
          </div>

          <div className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Net Taxable Subtotal</span>
              <span className="font-mono font-semibold text-[#0B1336] tabular-nums">
                {formatGhs(previewCalc.subtotal)}
              </span>
            </div>
            {previewCalc.lines.map((line) => (
              <div key={line.code} className="flex justify-between text-slate-600">
                <span>{line.label}</span>
                <span className="font-mono tabular-nums">
                  {formatGhs(line.taxAmount)}
                </span>
              </div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <span className="font-semibold text-slate-700">Total Statutory Tax</span>
              <span className="font-mono font-bold text-[#FF5B00] tabular-nums">
                {formatGhs(previewCalc.totalTax)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
              <span className="font-bold text-[#0B1336]">Gross Invoice Total</span>
              <span className="font-mono font-bold text-[#0B1336] tabular-nums">
                {formatGhs(previewCalc.totalAmount)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Transaction Tax Ledger */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-[#0B1336]">
              Output vs Input Statutory Tax Ledger
            </h3>
            <p className="text-[11px] text-slate-500">
              Audit trail of customer VAT/NHIL/GETFund output and vendor input tax credits.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportTaxLedger}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export GRA Ledger CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Document #</th>
                <th className="px-4 py-3">Tax Direction</th>
                <th className="px-4 py-3">Counterparty</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Taxable Base</th>
                <th className="px-4 py-3 text-right">Tax Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedInvoices.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0B1336]">
                    {i.invoiceNumber ?? i.draftReference}
                  </td>
                  <td className="px-4 py-2.5">
                    <FinanceStatusBadge status="ISSUED" label="OUTPUT TAX" />
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{i.customerName}</td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {formatShortDate(i.issueDate)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatGhs(i.subtotal)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-[#0B1336] tabular-nums">
                    {formatGhs(subMoney(i.totalAmount, i.subtotal))}
                  </td>
                </tr>
              ))}
              {scopedSupplierInvoices.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0B1336]">
                    {s.supplierInvoiceNumber}
                  </td>
                  <td className="px-4 py-2.5">
                    <FinanceStatusBadge status="PAID" label="INPUT TAX" />
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{s.vendorName}</td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {formatShortDate(s.invoiceDate)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatGhs(s.subtotal)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                    ({formatGhs(s.taxAmount)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

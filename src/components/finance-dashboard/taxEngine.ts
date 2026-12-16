// Configuration-driven Tax Calculation Engine for ZemiFix CMMS.
// Mirrors src/lib/services/financialTaxUtil.ts (GHANA_STATUTORY_2026: VAT 15%, NHIL 2.5%, GETFund 2.5%),
// while supporting dynamic rate configuration, tax-inclusive extraction, and ZERO_RATED / EXEMPT schemes.

import {
  addMoney,
  fromPesewas,
  mulQuantityPrice,
  mulRatePercent,
  roundMoney,
  sumMoney,
  toPesewas,
} from './money';
import type {
  TaxBreakdownLine,
  TaxCalculationSummary,
  TaxConfig,
  TaxRateComponent,
  TaxSchemeId,
} from './types';

export const DEFAULT_GHANA_TAX_CONFIG: TaxConfig = {
  scheme: 'GHANA_STATUTORY_2026',
  schemeLabel: 'Ghana Statutory Standard (VAT 15% + NHIL 2.5% + GETFund 2.5%)',
  taxInclusive: false,
  updatedAt: '2026-11-01T09:00:00Z',
  sourceLabel: 'System Settings → Finance (mirrors financialTaxUtil.ts)',
  components: [
    {
      id: 'tax-vat',
      code: 'VAT',
      label: 'Value Added Tax (VAT)',
      ratePercent: 15,
      enabled: true,
      statutoryRef: 'Value Added Tax Act, 2013 (Act 870)',
    },
    {
      id: 'tax-nhil',
      code: 'NHIL',
      label: 'National Health Insurance Levy (NHIL)',
      ratePercent: 2.5,
      enabled: true,
      statutoryRef: 'NHIA Act, 2012 (Act 852)',
    },
    {
      id: 'tax-getfund',
      code: 'GETFUND',
      label: 'GETFund Levy',
      ratePercent: 2.5,
      enabled: true,
      statutoryRef: 'GETFund Act, 2000 (Act 581)',
    },
    {
      id: 'tax-covid',
      code: 'COVID_LEVY',
      label: 'COVID-19 Health Recovery Levy (Optional/Legacy)',
      ratePercent: 1,
      enabled: false,
      statutoryRef: 'COVID-19 Health Recovery Levy Act (disabled under GHANA_STATUTORY_2026)',
    },
  ],
};

export function getCombinedEffectiveRatePercent(config: TaxConfig, schemeOverride?: TaxSchemeId): number {
  const activeScheme = schemeOverride ?? config.scheme;
  if (activeScheme === 'ZERO_RATED' || activeScheme === 'EXEMPT') return 0;
  return config.components
    .filter((c) => c.enabled && c.ratePercent > 0)
    .reduce((acc, c) => acc + c.ratePercent, 0);
}

/**
 * Compute tax breakdown from a base amount using the provided configuration.
 * Uses integer pesewas and rate basis points so subtotal + sum(taxes) === totalAmount exactly.
 */
export function calculateConfiguredTax(
  baseAmountInput: number,
  config: TaxConfig,
  options?: { schemeOverride?: TaxSchemeId; taxInclusiveOverride?: boolean }
): TaxCalculationSummary {
  const scheme = options?.schemeOverride ?? config.scheme;
  const taxInclusive = options?.taxInclusiveOverride ?? config.taxInclusive;
  const safeInput = Math.max(0, roundMoney(baseAmountInput));

  if (scheme === 'ZERO_RATED' || scheme === 'EXEMPT') {
    return {
      taxScheme: scheme,
      taxInclusive,
      subtotal: safeInput,
      lines: config.components
        .filter((c) => c.enabled)
        .map((c) => ({
          code: c.code,
          label: `${c.label} (${scheme === 'ZERO_RATED' ? '0%' : 'Exempt'})`,
          ratePercent: 0,
          baseAmount: safeInput,
          taxAmount: 0,
        })),
      totalTax: 0,
      totalAmount: safeInput,
    };
  }

  const activeComponents: TaxRateComponent[] = config.components.filter(
    (c) => c.enabled && c.ratePercent > 0
  );
  const totalRatePercent = activeComponents.reduce((s, c) => s + c.ratePercent, 0);

  let subtotal = safeInput;
  if (taxInclusive && totalRatePercent > 0) {
    // Extract net subtotal from tax-inclusive gross: subtotal = gross / (1 + totalRate/100)
    const grossPesewas = toPesewas(safeInput);
    const divisor = 1 + totalRatePercent / 100;
    subtotal = fromPesewas(Math.round(grossPesewas / divisor));
  }

  const lines: TaxBreakdownLine[] = activeComponents.map((comp) => ({
    code: comp.code,
    label: `${comp.label} (${comp.ratePercent}%)`,
    ratePercent: comp.ratePercent,
    baseAmount: subtotal,
    taxAmount: mulRatePercent(subtotal, comp.ratePercent),
  }));

  const totalTax = sumMoney(lines.map((l) => l.taxAmount));
  const totalAmount = addMoney(subtotal, totalTax);

  return {
    taxScheme: scheme,
    taxInclusive,
    subtotal,
    lines,
    totalTax,
    totalAmount,
  };
}

/** Calculate exact invoice subtotal from line items (quantity * unitPrice - discount). */
export function calculateLinesSubtotal(
  lines: Array<{ quantity: number; unitPrice: number; discountAmount?: number }>
): number {
  const lineTotals = lines.map((line) => {
    const gross = mulQuantityPrice(Math.max(0, line.quantity), Math.max(0, line.unitPrice));
    const discount = Math.max(0, roundMoney(line.discountAmount ?? 0));
    const netPesewas = Math.max(0, toPesewas(gross) - toPesewas(discount));
    return fromPesewas(netPesewas);
  });
  return sumMoney(lineTotals);
}

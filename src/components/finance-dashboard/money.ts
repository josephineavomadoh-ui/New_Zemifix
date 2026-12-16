// Decimal-safe financial arithmetic helpers using integer pesewas (1 GHS = 100 pesewas).
// Eliminates IEEE-754 floating-point drift across invoice totals, taxes, allocations, and reports.

import type { AgeingBucketId, AgeingBucketSummary } from './types';

/** Convert a GHS number or numeric string safely to integer pesewas (half-up rounding). */
export function toPesewas(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON * Math.sign(num || 1)) * 100);
}

/** Convert integer pesewas back to a 2-decimal GHS number. */
export function fromPesewas(pesewas: number): number {
  return Math.round(pesewas) / 100;
}

/** Round any GHS amount strictly to 2 decimal places using half-up semantics. */
export function roundMoney(value: number): number {
  return fromPesewas(toPesewas(value));
}

export function addMoney(a: number, b: number): number {
  return fromPesewas(toPesewas(a) + toPesewas(b));
}

export function subMoney(a: number, b: number): number {
  return fromPesewas(toPesewas(a) - toPesewas(b));
}

export function sumMoney(values: number[]): number {
  let totalPesewas = 0;
  for (const v of values) {
    totalPesewas += toPesewas(v);
  }
  return fromPesewas(totalPesewas);
}

/** Multiply a GHS amount by a quantity (handles fractional quantities accurately to 2dp). */
export function mulQuantityPrice(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice)) return 0;
  const pricePesewas = toPesewas(unitPrice);
  return fromPesewas(Math.round(quantity * pricePesewas));
}

/** Apply a percentage rate (e.g. 15 for 15%, 2.5 for 2.5%) to a GHS amount with half-up rounding. */
export function mulRatePercent(amount: number, ratePercent: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(ratePercent)) return 0;
  const amountPesewas = toPesewas(amount);
  // Multiply in basis points (ratePercent * 100) to avoid float artifacts like 2.5%
  const rateBps = Math.round(ratePercent * 100);
  const taxPesewas = Math.round((amountPesewas * rateBps) / 10000);
  return fromPesewas(taxPesewas);
}

/** Compute percentage ratio (numerator / denominator * 100) rounded to 1 decimal place. */
export function computePercentage(numerator: number, denominator: number): number {
  const numP = toPesewas(numerator);
  const denP = toPesewas(denominator);
  if (denP === 0) return 0;
  return Math.round((numP / denP) * 1000) / 10;
}

/** Format GHS currency consistently across tables, KPIs, charts, and drawers. */
export function formatGhs(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? roundMoney(amount) : 0;
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

/** Format compact GHS for chart axes and tight KPI labels (e.g. GHS 142.5k, GHS 1.2M). */
export function formatCompactGhs(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}GHS ${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}GHS ${(abs / 1_000).toFixed(1)}k`;
  return `${sign}GHS ${abs.toFixed(0)}`;
}

export function formatShortDate(iso: string | undefined | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/** Compute whole calendar days past due relative to a reference ISO date (positive = overdue). */
export function computeDaysOverdue(dueDateIso: string, referenceDateIso: string): number {
  const due = new Date(`${dueDateIso.slice(0, 10)}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDateIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(ref)) return 0;
  return Math.floor((ref - due) / 86_400_000);
}

export function ageingBucketOf(daysOverdue: number): AgeingBucketId {
  if (daysOverdue <= 0) return 'CURRENT';
  if (daysOverdue <= 30) return 'DAYS_1_30';
  if (daysOverdue <= 60) return 'DAYS_31_60';
  if (daysOverdue <= 90) return 'DAYS_61_90';
  return 'OVER_90';
}

export const AGEING_BUCKET_META: Array<{ bucket: AgeingBucketId; label: string }> = [
  { bucket: 'CURRENT', label: 'Current (Not Due)' },
  { bucket: 'DAYS_1_30', label: '1–30 Days' },
  { bucket: 'DAYS_31_60', label: '31–60 Days' },
  { bucket: 'DAYS_61_90', label: '61–90 Days' },
  { bucket: 'OVER_90', label: '90+ Days' },
];

/** Aggregate open balances into standard 5-bucket ageing distribution. */
export function buildAgeingSummary(
  items: Array<{ dueDate: string; balanceDue: number }>,
  referenceDateIso: string
): AgeingBucketSummary[] {
  const counts: Record<AgeingBucketId, number> = {
    CURRENT: 0,
    DAYS_1_30: 0,
    DAYS_31_60: 0,
    DAYS_61_90: 0,
    OVER_90: 0,
  };
  const totalsPesewas: Record<AgeingBucketId, number> = {
    CURRENT: 0,
    DAYS_1_30: 0,
    DAYS_31_60: 0,
    DAYS_61_90: 0,
    OVER_90: 0,
  };

  let grandTotalPesewas = 0;
  for (const item of items) {
    const p = toPesewas(item.balanceDue);
    if (p <= 0) continue;
    const bucket = ageingBucketOf(computeDaysOverdue(item.dueDate, referenceDateIso));
    counts[bucket] += 1;
    totalsPesewas[bucket] += p;
    grandTotalPesewas += p;
  }

  return AGEING_BUCKET_META.map(({ bucket, label }) => {
    const amount = fromPesewas(totalsPesewas[bucket]);
    const sharePercent =
      grandTotalPesewas > 0
        ? Math.round((totalsPesewas[bucket] / grandTotalPesewas) * 1000) / 10
        : 0;
    return {
      bucket,
      label,
      count: counts[bucket],
      amount,
      sharePercent,
    };
  });
}

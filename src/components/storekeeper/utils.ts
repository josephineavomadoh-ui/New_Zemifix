import type { InventoryItem, StockHealthStatus } from './types';

export function computeAvailableQty(item: Pick<InventoryItem, 'onHand' | 'reserved'>): number {
  return Math.max(0, Number((item.onHand - item.reserved).toFixed(2)));
}

export function computeStockValue(item: Pick<InventoryItem, 'onHand' | 'unitCostWac'>): number {
  return Number((item.onHand * item.unitCostWac).toFixed(2));
}

export function computeItemStatus(
  item: Pick<InventoryItem, 'onHand' | 'reserved' | 'minLevel' | 'reorderPoint'>
): StockHealthStatus {
  const available = computeAvailableQty(item);
  if (item.onHand <= 0 || available <= 0) return 'Out of Stock';
  if (item.onHand <= item.minLevel) return 'Critical';
  if (item.onHand <= item.reorderPoint) return 'Low Stock';
  return 'Healthy';
}

export function isApproachingExpiry(item: Pick<InventoryItem, 'expiryDate'>, withinDays = 60): boolean {
  if (!item.expiryDate) return false;
  const expiry = new Date(item.expiryDate);
  if (Number.isNaN(expiry.getTime())) return false;
  const now = new Date();
  const diffDays = (expiry.getTime() - now.getTime()) / 86_400_000;
  return diffDays <= withinDays;
}

export function formatGhsCurrency(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatQty(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return Number.isInteger(safe)
    ? new Intl.NumberFormat('en-GH').format(safe)
    : new Intl.NumberFormat('en-GH', { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(safe);
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function generateDocNumber(prefix: string, existingCount: number): string {
  const seq = String(existingCount + 101).padStart(4, '0');
  return `${prefix}-2026-${seq}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const escape = (cell: string | number | boolean | null | undefined): string => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

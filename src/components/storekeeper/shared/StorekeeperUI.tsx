'use client';

import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Printer,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PrintDocumentPayload } from '@/src/components/storekeeper/store';
import { formatDateTime, formatGhsCurrency, formatQty, formatShortDate } from '@/src/components/storekeeper/utils';
import type { StorekeeperToast } from '@/src/components/storekeeper/types';

export interface StorekeeperKpiCardProps {
  label: string;
  value: string | number;
  supporting?: string;
  trend?: string;
  trendPositive?: boolean;
  icon: LucideIcon;
  tone?: 'navy' | 'orange' | 'emerald' | 'amber' | 'rose';
  onClick?: () => void;
}

const TONE_MAP = {
  navy: 'bg-slate-100 text-[#0B1336] border-slate-200',
  orange: 'bg-orange-50 text-[#FF5B00] border-orange-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const StorekeeperKpiCard: React.FC<StorekeeperKpiCardProps> = ({
  label,
  value,
  supporting,
  trend,
  trendPositive = true,
  icon: Icon,
  tone = 'navy',
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`rounded-lg border border-[#E2E8F0] bg-white p-4 transition-colors ${
        onClick ? 'cursor-pointer hover:border-[#0B1336]/30 hover:bg-slate-50/40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">{label}</span>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${TONE_MAP[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[#0F172A]">{value}</span>
        {trend && (
          <span
            className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[11px] font-semibold ${
              trendPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {trend}
          </span>
        )}
      </div>
      {supporting && <p className="mt-1.5 truncate text-xs text-[#64748B]">{supporting}</p>}
    </div>
  );
};

export const InventoryStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const norm = status.toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (
    norm === 'healthy' ||
    norm === 'approved' ||
    norm === 'completed' ||
    norm === 'fulfilled' ||
    norm === 'fully received' ||
    norm === 'active' ||
    norm === 'preferred' ||
    norm === 'issued'
  ) {
    cls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (
    norm === 'low stock' ||
    norm === 'partially received' ||
    norm === 'partially fulfilled' ||
    norm === 'pending approval' ||
    norm === 'pending' ||
    norm === 'under review' ||
    norm === 'cycle count' ||
    norm === 'submitted'
  ) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (
    norm === 'critical' ||
    norm === 'out of stock' ||
    norm === 'discrepancy flagged' ||
    norm === 'rejected' ||
    norm === 'delayed' ||
    norm === 'urgent'
  ) {
    cls = 'bg-rose-50 text-rose-800 border-rose-200';
  } else if (norm === 'dispatched' || norm === 'received' || norm === 'high' || norm === 'fast') {
    cls = 'bg-blue-50 text-blue-800 border-blue-200';
  } else if (norm === 'draft' || norm === 'released' || norm === 'cancelled' || norm === 'consumed') {
    cls = 'bg-slate-100 text-slate-600 border-slate-200';
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${cls}`}
    >
      {status}
    </span>
  );
};

export const SectionPageHeader: React.FC<{
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <h2 className="text-lg font-bold tracking-tight text-[#0B1336]">{title}</h2>
      <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const DataToolbar: React.FC<{
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  onExport?: () => void;
  exportLabel?: string;
  extraActions?: React.ReactNode;
}> = ({
  search,
  onSearchChange,
  searchPlaceholder = 'Search SKU, reference, or description…',
  filters,
  onExport,
  exportLabel = 'Export CSV',
  extraActions,
}) => (
  <div className="flex flex-col gap-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
    <div className="flex flex-1 flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white pl-8 pr-3 text-xs text-[#0F172A] placeholder-slate-400 focus:border-[#FF5B00] focus:outline-none focus:ring-1 focus:ring-[#FF5B00]"
        />
      </div>
      {filters}
    </div>
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      {extraActions}
      {onExport && (
        <button
          type="button"
          onClick={onExport}
          className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 transition-colors"
        >
          <Download className="h-3.5 w-3.5 text-[#64748B]" />
          {exportLabel}
        </button>
      )}
    </div>
  </div>
);

export const PaginationBar: React.FC<{
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, pageSize, totalItems, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#64748B] sm:flex-row">
      <span className="tabular-nums">
        Showing <strong className="text-[#0F172A]">{start}</strong>–<strong className="text-[#0F172A]">{end}</strong> of{' '}
        <strong className="text-[#0F172A]">{totalItems}</strong> records
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <span className="px-2 font-mono text-[11px] tabular-nums">
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export const AttachmentDropzone: React.FC<{
  files: string[];
  onAddFile: (name: string) => void;
  onRemoveFile: (name: string) => void;
}> = ({ files, onAddFile, onRemoveFile }) => {
  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected) return;
    Array.from(selected).forEach((file) => onAddFile(file.name));
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-4 text-center hover:border-[#FF5B00] hover:bg-orange-50/20 transition-colors">
        <Upload className="h-4 w-4 text-[#64748B]" />
        <span className="mt-1.5 text-xs font-semibold text-[#0F172A]">Attach Count Sheet, Photo, or Damage Report</span>
        <span className="mt-0.5 text-[11px] text-[#64748B]">PDF, PNG, JPG up to 10 MB</span>
        <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.csv" onChange={handleFileInput} className="hidden" />
      </label>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {files.map((file) => (
            <span
              key={file}
              className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#0F172A]"
            >
              <span className="max-w-[180px] truncate font-mono">{file}</span>
              <button
                type="button"
                onClick={() => onRemoveFile(file)}
                aria-label={`Remove ${file}`}
                className="text-slate-400 hover:text-rose-600"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const ToastBannerContainer: React.FC<{
  toasts: StorekeeperToast[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  const styles = {
    success: 'border-emerald-200 bg-white text-emerald-900',
    error: 'border-rose-200 bg-white text-rose-900',
    warning: 'border-amber-200 bg-white text-amber-900',
    info: 'border-slate-200 bg-white text-[#0B1336]',
  };
  const icons = {
    success: <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />,
    error: <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />,
    warning: <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />,
    info: <Info className="h-4 w-4 text-[#0B1336] shrink-0" />,
  };

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start gap-2.5 rounded-lg border p-3.5 shadow-lg ${styles[t.type]}`}
        >
          <div className="mt-0.5">{icons[t.type]}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold">{t.title}</p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">{t.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const PrintDocumentModal: React.FC<{
  doc: PrintDocumentPayload | null;
  onClose: () => void;
}> = ({ doc, onClose }) => {
  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, onClose]);

  if (!doc) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              {doc.kind === 'grn' ? 'Goods Received Note (GRN)' : 'Material Stock Issue Voucher'}
            </p>
            <h3 className="font-mono text-sm font-bold text-[#0B1336]">
              {doc.kind === 'grn' ? doc.grn.grnNumber : doc.issue.issueNumber}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1336] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#080E29]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Voucher
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-5 text-xs">
          <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-4">
            <div>
              <p className="text-base font-bold text-[#0B1336]">ZemiFix Enterprise CMMS</p>
              <p className="text-[11px] text-[#64748B]">Inventory &amp; Warehouse Operations Control</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-sm font-bold text-[#FF5B00]">
                {doc.kind === 'grn' ? doc.grn.grnNumber : doc.issue.issueNumber}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Issued: {formatDateTime(doc.kind === 'grn' ? doc.grn.receivedAt : doc.issue.issuedAt)}
              </p>
            </div>
          </div>

          {doc.kind === 'grn' ? (
            <>
              <div className="grid grid-cols-2 gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Purchase Order</span>
                  <p className="mt-0.5 font-mono font-bold text-[#0F172A]">{doc.grn.poNumber}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Supplier</span>
                  <p className="mt-0.5 font-semibold text-[#0F172A]">{doc.grn.supplierName}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Receiving Warehouse</span>
                  <p className="mt-0.5 font-medium text-[#0F172A]">{doc.grn.warehouseName}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Waybill / Delivery Ref</span>
                  <p className="mt-0.5 font-mono font-medium text-[#0F172A]">{doc.grn.deliveryReference}</p>
                </div>
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[10px] font-bold uppercase text-[#64748B]">
                    <th className="py-2">SKU / Item</th>
                    <th className="py-2 text-right">Ordered</th>
                    <th className="py-2 text-right">Accepted</th>
                    <th className="py-2 text-right">Damaged</th>
                    <th className="py-2 text-right">Line Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doc.grn.lines.map((line) => (
                    <tr key={line.poLineId}>
                      <td className="py-2.5">
                        <p className="font-mono font-bold text-[#0B1336]">{line.sku}</p>
                        <p className="text-[11px] text-[#64748B]">{line.itemName}</p>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatQty(line.orderedQty)}</td>
                      <td className="py-2.5 text-right font-mono font-bold tabular-nums text-emerald-700">
                        {formatQty(line.receivedNowQty)} {line.uomCode}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-rose-700">
                        {formatQty(line.damagedQty)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatGhsCurrency(line.receivedNowQty * line.unitCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">Inspection Notes</p>
                <p className="mt-1 text-[#0F172A]">{doc.grn.notes}</p>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Issue Channel</span>
                  <p className="mt-0.5 font-semibold text-[#0F172A]">
                    {doc.issue.issueType} {doc.issue.workOrderRef ? `· ${doc.issue.workOrderRef}` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Recipient / Department</span>
                  <p className="mt-0.5 font-semibold text-[#0F172A]">
                    {doc.issue.recipientName} ({doc.issue.departmentName})
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Source Warehouse / Bin</span>
                  <p className="mt-0.5 font-medium text-[#0F172A]">
                    {doc.issue.warehouseName} · Bin {doc.issue.binLocation}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-[#64748B]">Issued By</span>
                  <p className="mt-0.5 font-medium text-[#0F172A]">{doc.issue.issuedBy}</p>
                </div>
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[10px] font-bold uppercase text-[#64748B]">
                    <th className="py-2">SKU / Part Description</th>
                    <th className="py-2 text-right">Qty Issued</th>
                    <th className="py-2 text-right">Unit WAC</th>
                    <th className="py-2 text-right">Total Cost</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-3">
                      <p className="font-mono font-bold text-[#0B1336]">{doc.issue.sku}</p>
                      <p className="text-[11px] text-[#64748B]">{doc.issue.itemName}</p>
                    </td>
                    <td className="py-3 text-right font-mono font-bold tabular-nums">
                      {formatQty(doc.issue.quantity)} {doc.issue.uomCode}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">{formatGhsCurrency(doc.issue.unitCost)}</td>
                    <td className="py-3 text-right font-mono font-bold tabular-nums text-[#0B1336]">
                      {formatGhsCurrency(doc.issue.totalCost)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">Job / Dispatch Notes</p>
                <p className="mt-1 text-[#0F172A]">{doc.issue.notes}</p>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-8 pt-6">
            <div className="border-t border-slate-300 pt-2">
              <p className="font-semibold text-[#0F172A]">Storekeeper Signature</p>
              <p className="text-[11px] text-[#64748B]">
                {doc.kind === 'grn' ? doc.grn.receivedBy : doc.issue.issuedBy} · {formatShortDate(new Date().toISOString())}
              </p>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <p className="font-semibold text-[#0F172A]">
                {doc.kind === 'grn' ? 'Delivery Driver / QA Witness' : 'Technician / Recipient Signature'}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {doc.kind === 'grn' ? doc.grn.supplierName : doc.issue.recipientName}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

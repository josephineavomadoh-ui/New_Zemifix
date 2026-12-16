'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert, SlidersHorizontal, XCircle } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { AdjustmentReason, StockAdjustment } from '@/src/components/storekeeper/types';
import {
  downloadCsv,
  formatDateTime,
  formatGhsCurrency,
  formatQty,
} from '@/src/components/storekeeper/utils';
import {
  AttachmentDropzone,
  DataToolbar,
  InventoryStatusBadge,
  SectionPageHeader,
} from '../shared/StorekeeperUI';

const REASONS: AdjustmentReason[] = [
  'Damaged',
  'Lost',
  'Expired',
  'Physical count correction',
  'Data correction',
  'Other',
];

export const StockAdjustmentsView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    warehouses,
    items,
    adjustments,
    createAdjustment,
    reviewAdjustment,
  } = useStorekeeper();

  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '');
  const [itemId, setItemId] = useState(items[0]?.id ?? '');
  const [reason, setReason] = useState<AdjustmentReason>('Physical count correction');
  const [physicalQty, setPhysicalQty] = useState(String(items[0]?.onHand ?? 0));
  const [notes, setNotes] = useState('');
  const [attachments, setAttachments] = useState<string[]>(['cycle_count_verification_sheet.pdf']);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [confirmDecision, setConfirmDecision] = useState<{
    adj: StockAdjustment;
    decision: 'Approved' | 'Rejected';
  } | null>(null);

  const selectedItem = useMemo(() => items.find((i) => i.id === itemId) ?? items[0], [items, itemId]);

  useEffect(() => {
    if (selectedItem) {
      setWarehouseId(selectedItem.warehouseId);
      setPhysicalQty(String(selectedItem.onHand));
    }
  }, [selectedItem?.id]);

  const physicalNum = Number(physicalQty);
  const systemNum = selectedItem?.onHand ?? 0;
  const varianceQty = Number.isNaN(physicalNum) ? 0 : Number((physicalNum - systemNum).toFixed(2));
  const valueImpact = Number((varianceQty * (selectedItem?.unitCostWac ?? 0)).toFixed(2));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = createAdjustment({
      warehouseId,
      itemId: selectedItem.id,
      reason,
      physicalQty: physicalNum,
      notes,
      attachments,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not submit stock adjustment.');
      return;
    }
    setNotes('');
    navigateTo('stock_adjustments', 'pending_approvals');
  };

  const filteredAdjustments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adjustments.filter((a) => {
      if (activeSubView === 'pending_approvals' && a.status !== 'Pending Approval') return false;
      if (activeSubView === 'adjustment_history' && a.status === 'Pending Approval') return false;
      if (!q) return true;
      return (
        a.adjustmentNumber.toLowerCase().includes(q) ||
        a.sku.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
      );
    });
  }, [adjustments, activeSubView, search]);

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Stock Adjustments & Physical Count Reconciliation"
        subtitle="Record count variances, damages, or expiries. All adjustments require management authorization before modifying stock."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateTo('stock_adjustments', 'new_adjustment')}
              className={`h-8 rounded-md px-3 text-xs font-bold ${
                activeSubView === 'new_adjustment'
                  ? 'bg-[#FF5B00] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              New Adjustment
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_adjustments', 'pending_approvals')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'pending_approvals'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Pending Approvals
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_adjustments', 'adjustment_history')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'adjustment_history'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Adjustment History
            </button>
          </div>
        }
      />

      {activeSubView === 'new_adjustment' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-7 rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4"
          >
            <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">Maker-Checker Authorization Control</p>
                <p className="mt-0.5">
                  Submitting an adjustment creates an audit request only. Physical on-hand balances remain locked until approved by Finance or Operations Management.
                </p>
              </div>
            </div>

            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Inventory Item *</label>
                <select
                  value={selectedItem?.id ?? ''}
                  onChange={(e) => setItemId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.sku} — {i.name} (Sys: {i.onHand} {i.uomCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Warehouse / Store</label>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Adjustment Reason Code *</label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value as AdjustmentReason)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Physical Counted Quantity *</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={physicalQty}
                  onChange={(e) => setPhysicalQty(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 font-mono text-xs font-bold focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Audit Justification Notes *</label>
              <textarea
                rows={3}
                required
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Explain physical count findings, incident number, or quarantine cage tag…"
                className="mt-1 w-full rounded-md border border-[#E2E8F0] p-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Supporting Evidence</label>
              <AttachmentDropzone
                files={attachments}
                onAddFile={(name) => setAttachments((prev) => (prev.includes(name) ? prev : [...prev, name]))}
                onRemoveFile={(name) => setAttachments((prev) => prev.filter((f) => f !== name))}
              />
            </div>

            <div className="flex justify-end border-t border-[#E2E8F0] pt-3">
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-bold text-white hover:bg-[#F95700]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Submit Adjustment Request
              </button>
            </div>
          </form>

          {/* Variance Preview Panel */}
          <div className="xl:col-span-5">
            {selectedItem && (
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#FF5B00]">{selectedItem.sku}</span>
                  <h4 className="text-sm font-bold text-[#0B1336]">{selectedItem.name}</h4>
                  <p className="text-xs text-[#64748B]">Variance &amp; Ledger Impact Preview</p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">System Qty</span>
                    <p className="mt-1 font-mono text-base font-bold text-[#0F172A]">{formatQty(systemNum)}</p>
                  </div>
                  <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">Physical</span>
                    <p className="mt-1 font-mono text-base font-bold text-[#0B1336]">
                      {Number.isNaN(physicalNum) ? '—' : formatQty(physicalNum)}
                    </p>
                  </div>
                  <div
                    className={`rounded border p-3 ${
                      varianceQty < 0
                        ? 'border-rose-200 bg-rose-50'
                        : varianceQty > 0
                        ? 'border-emerald-200 bg-emerald-50'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">Variance</span>
                    <p
                      className={`mt-1 font-mono text-base font-bold ${
                        varianceQty < 0 ? 'text-rose-700' : varianceQty > 0 ? 'text-emerald-700' : 'text-[#64748B]'
                      }`}
                    >
                      {varianceQty > 0 ? `+${varianceQty}` : varianceQty}
                    </p>
                  </div>
                </div>

                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Unit WAC Cost</span>
                    <span className="font-mono font-semibold">{formatGhsCurrency(selectedItem.unitCostWac)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Valuation Impact</span>
                    <span
                      className={`font-mono font-bold ${
                        valueImpact < 0 ? 'text-rose-700' : valueImpact > 0 ? 'text-emerald-700' : 'text-[#0F172A]'
                      }`}
                    >
                      {valueImpact > 0 ? `+${formatGhsCurrency(valueImpact)}` : formatGhsCurrency(valueImpact)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADJUSTMENTS TABLE */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search Adjustment #, SKU, or reason…"
          onExport={() =>
            downloadCsv(
              `zemifix-adjustments-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Adjustment #', 'SKU', 'Warehouse', 'Reason', 'System', 'Physical', 'Variance', 'Impact (GHS)', 'Status'],
              filteredAdjustments.map((a) => [
                a.adjustmentNumber,
                a.sku,
                a.warehouseName,
                a.reason,
                a.systemQty,
                a.physicalQty,
                a.varianceQty,
                a.valueImpact,
                a.status,
              ])
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3">Adjustment #</th>
                <th className="px-4 py-3">SKU &amp; Warehouse</th>
                <th className="px-4 py-3">Reason &amp; Notes</th>
                <th className="px-4 py-3 text-right">Sys → Phys</th>
                <th className="px-4 py-3 text-right">Variance</th>
                <th className="px-4 py-3 text-right">Value Impact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Authorization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAdjustments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-[#64748B]">
                    No adjustments in this queue.
                  </td>
                </tr>
              ) : (
                filteredAdjustments.map((adj) => (
                  <tr key={adj.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-[#0B1336]">{adj.adjustmentNumber}</p>
                      <p className="text-[11px] text-[#64748B]">{formatDateTime(adj.requestedAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-[#0F172A]">{adj.sku}</p>
                      <p className="text-[11px] text-[#64748B]">{adj.warehouseName}</p>
                    </td>
                    <td className="px-4 py-3 max-w-[260px]">
                      <p className="font-semibold text-[#0F172A]">{adj.reason}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{adj.notes}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {adj.systemQty} → {adj.physicalQty} {adj.uomCode}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                        adj.varianceQty < 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {adj.varianceQty > 0 ? `+${adj.varianceQty}` : adj.varianceQty}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        adj.valueImpact < 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatGhsCurrency(adj.valueImpact)}
                    </td>
                    <td className="px-4 py-3">
                      <InventoryStatusBadge status={adj.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {adj.status === 'Pending Approval' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDecision({ adj, decision: 'Approved' })}
                            className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDecision({ adj, decision: 'Rejected' })}
                            className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3 w-3" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">{adj.reviewedBy || 'Completed'}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        onOpenChange={(o) => !o && setConfirmDecision(null)}
        variant={confirmDecision?.decision === 'Rejected' ? 'destructive' : 'default'}
        title={
          confirmDecision?.decision === 'Approved'
            ? `Authorize Adjustment ${confirmDecision?.adj.adjustmentNumber}?`
            : `Reject Adjustment ${confirmDecision?.adj.adjustmentNumber}?`
        }
        description={
          confirmDecision?.decision === 'Approved'
            ? `Approving will adjust ${confirmDecision.adj.sku} stock balance to ${confirmDecision.adj.physicalQty} ${confirmDecision.adj.uomCode} (${formatGhsCurrency(confirmDecision.adj.valueImpact)} impact).`
            : 'Rejecting will archive this adjustment request without altering current warehouse balances.'
        }
        confirmLabel={confirmDecision?.decision === 'Approved' ? 'Authorize & Post' : 'Confirm Reject'}
        onConfirm={() => {
          if (confirmDecision) {
            reviewAdjustment(
              confirmDecision.adj.id,
              confirmDecision.decision,
              confirmDecision.decision === 'Rejected' ? 'Variance not substantiated during audit review.' : undefined
            );
          }
        }}
      />
    </div>
  );
};

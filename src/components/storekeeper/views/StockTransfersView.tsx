'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Eye, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Drawer } from '@/src/components/ui/Drawer';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { StockTransfer, TransferStatus } from '@/src/components/storekeeper/types';
import {
  computeAvailableQty,
  downloadCsv,
  formatGhsCurrency,
  formatShortDate,
} from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  SectionPageHeader,
} from '../shared/StorekeeperUI';

export const StockTransfersView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    warehouses,
    items,
    transfers,
    createTransfer,
    transitionTransfer,
  } = useStorekeeper();

  const [sourceWarehouseId, setSourceWarehouseId] = useState(warehouses[0]?.id ?? '');
  const [destWarehouseId, setDestWarehouseId] = useState(warehouses[1]?.id ?? '');
  const [reason, setReason] = useState('');
  const [expectedArrival, setExpectedArrival] = useState('2026-11-28');
  const [lines, setLines] = useState<Array<{ itemId: string; quantity: number }>>([
    { itemId: items[0]?.id ?? '', quantity: 2 },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedTransfer, setSelectedTransfer] = useState<StockTransfer | null>(null);
  const [confirmCancelTarget, setConfirmCancelTarget] = useState<{ id: string; next: TransferStatus } | null>(null);

  const visibleTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      if (
        activeSubView === 'pending_transfers' &&
        !['Draft', 'Submitted', 'Pending Approval', 'Approved', 'Dispatched', 'Received'].includes(t.status)
      ) {
        return false;
      }
      if (
        activeSubView === 'transfer_history' &&
        !['Completed', 'Rejected', 'Cancelled'].includes(t.status)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.transferNumber.toLowerCase().includes(q) ||
        t.sourceWarehouseName.toLowerCase().includes(q) ||
        t.destWarehouseName.toLowerCase().includes(q)
      );
    });
  }, [transfers, activeSubView, search]);

  const activeSelected = useMemo(
    () => (selectedTransfer ? transfers.find((t) => t.id === selectedTransfer.id) ?? null : null),
    [selectedTransfer, transfers]
  );

  const handleSubmitTransfer = (submitImmediately: boolean) => {
    setFormError(null);
    const res = createTransfer({
      sourceWarehouseId,
      destWarehouseId,
      reason,
      expectedArrival,
      submitImmediately,
      lines,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not create transfer.');
      return;
    }
    setReason('');
    navigateTo('stock_transfers', 'pending_transfers');
  };

  const renderLifecycleActions = (trf: StockTransfer) => {
    switch (trf.status) {
      case 'Draft':
        return (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => transitionTransfer(trf.id, 'Pending Approval', 'Submitted for branch manager approval.')}
              className="rounded bg-[#FF5B00] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#F95700]"
            >
              Submit
            </button>
            <button
              type="button"
              onClick={() => setConfirmCancelTarget({ id: trf.id, next: 'Cancelled' })}
              className="rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        );
      case 'Submitted':
      case 'Pending Approval':
        return (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => transitionTransfer(trf.id, 'Approved', 'Approved for inter-warehouse dispatch.')}
              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => setConfirmCancelTarget({ id: trf.id, next: 'Rejected' })}
              className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              Reject
            </button>
          </div>
        );
      case 'Approved':
        return (
          <button
            type="button"
            onClick={() => transitionTransfer(trf.id, 'Dispatched', 'Dispatched from source loading bay.')}
            className="rounded bg-[#0B1336] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#080E29]"
          >
            Mark Dispatched
          </button>
        );
      case 'Dispatched':
        return (
          <button
            type="button"
            onClick={() => transitionTransfer(trf.id, 'Received', 'Arrived at destination store; physical count checked.')}
            className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
          >
            Confirm Receipt
          </button>
        );
      case 'Received':
        return (
          <button
            type="button"
            onClick={() => transitionTransfer(trf.id, 'Completed', 'Binned and posted to destination ledger.')}
            className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
          >
            Complete Transfer
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Inter-Warehouse Stock Transfers"
        subtitle="Coordinate controlled stock movements between regional branches with full approval, dispatch, and receiving tracking."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateTo('stock_transfers', 'new_transfer')}
              className={`h-8 rounded-md px-3 text-xs font-bold ${
                activeSubView === 'new_transfer'
                  ? 'bg-[#FF5B00] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              New Transfer
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_transfers', 'pending_transfers')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'pending_transfers'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Pending Transfers
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_transfers', 'transfer_tracking')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'transfer_tracking'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Transfer Tracking
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_transfers', 'transfer_history')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'transfer_history'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Transfer History
            </button>
          </div>
        }
      />

      {activeSubView === 'new_transfer' && (
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0B1336]">Create Inter-Warehouse Stock Transfer</h3>
            <p className="text-xs text-[#64748B]">
              Select source and destination warehouses, add SKUs within available limits, and submit for dispatch approval.
            </p>
          </div>

          {formError && (
            <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Source Warehouse *</label>
              <select
                value={sourceWarehouseId}
                onChange={(e) => setSourceWarehouseId(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Destination Warehouse *</label>
              <select
                value={destWarehouseId}
                onChange={(e) => setDestWarehouseId(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Expected Arrival Date</label>
              <input
                type="date"
                value={expectedArrival}
                onChange={(e) => setExpectedArrival(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A]">Transfer Reason / Operational Justification *</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Emergency pump overhaul spares replenishment for Takoradi"
              className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">Transfer Line Items</span>
              <button
                type="button"
                onClick={() => setLines((prev) => [...prev, { itemId: items[0]?.id ?? '', quantity: 1 }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Line
              </button>
            </div>
            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                  <select
                    value={line.itemId}
                    onChange={(e) =>
                      setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, itemId: e.target.value } : l)))
                    }
                    className="h-8 flex-1 min-w-[220px] rounded border border-[#E2E8F0] bg-white px-2.5 text-xs"
                  >
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.sku} — {item.name} (Avail: {computeAvailableQty(item)} {item.uomCode})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={line.quantity}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, quantity: Number(e.target.value) || 0 } : l))
                      )
                    }
                    className="h-8 w-24 rounded border border-[#E2E8F0] bg-white px-2.5 text-right font-mono text-xs font-bold"
                  />
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove line"
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={() => handleSubmitTransfer(false)}
              className="h-9 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => handleSubmitTransfer(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-bold text-white hover:bg-[#F95700]"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Submit for Approval
            </button>
          </div>
        </section>
      )}

      {/* TRANSFERS TABLE */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search Transfer #, source, or destination store…"
          onExport={() =>
            downloadCsv(
              `zemifix-transfers-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Transfer #', 'Source', 'Destination', 'Reason', 'Expected Arrival', 'Status'],
              visibleTransfers.map((t) => [
                t.transferNumber,
                t.sourceWarehouseName,
                t.destWarehouseName,
                t.reason,
                t.expectedArrival,
                t.status,
              ])
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3">Transfer #</th>
                <th className="px-4 py-3">Route (Source → Destination)</th>
                <th className="px-4 py-3">Items / Value</th>
                <th className="px-4 py-3">ETA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTransfers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#64748B]">
                    No transfers in this view.
                  </td>
                </tr>
              ) : (
                visibleTransfers.map((trf) => {
                  const totalUnits = trf.lines.reduce((s, l) => s + l.quantity, 0);
                  const totalVal = trf.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
                  return (
                    <tr key={trf.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0B1336]">{trf.transferNumber}</p>
                        <p className="text-[11px] text-[#64748B]">By {trf.requestedBy}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F172A]">
                          {trf.sourceWarehouseName} → {trf.destWarehouseName}
                        </p>
                        <p className="max-w-[260px] truncate text-[11px] text-[#64748B]">{trf.reason}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-[#0F172A]">{totalUnits} units</p>
                        <p className="font-mono text-[11px] text-[#64748B]">{formatGhsCurrency(totalVal)}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#0F172A]">{formatShortDate(trf.expectedArrival)}</td>
                      <td className="px-4 py-3">
                        <InventoryStatusBadge status={trf.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {renderLifecycleActions(trf)}
                          <button
                            type="button"
                            onClick={() => setSelectedTransfer(trf)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                          >
                            <Eye className="h-3 w-3 text-[#64748B]" />
                            Track
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* TRANSFER TRACKING DRAWER */}
      <Drawer
        open={Boolean(activeSelected)}
        onClose={() => setSelectedTransfer(null)}
        title={activeSelected ? `${activeSelected.transferNumber} — Transfer Tracking` : 'Transfer Tracking'}
        subtitle={
          activeSelected
            ? `${activeSelected.sourceWarehouseName} → ${activeSelected.destWarehouseName}`
            : undefined
        }
      >
        {activeSelected && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">Current Status</span>
                <div className="mt-1">
                  <InventoryStatusBadge status={activeSelected.status} />
                </div>
              </div>
              {renderLifecycleActions(activeSelected)}
            </div>

            <div>
              <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Line Items</h4>
              <div className="divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
                {activeSelected.lines.map((l, idx) => (
                  <div key={idx} className="flex items-center justify-between px-3.5 py-2.5">
                    <div>
                      <p className="font-mono font-bold text-[#0B1336]">{l.sku}</p>
                      <p className="text-[#64748B]">{l.itemName}</p>
                    </div>
                    <p className="font-mono font-bold text-[#0F172A]">
                      {l.quantity} {l.uomCode}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Transfer Audit Timeline
              </h4>
              <div className="space-y-3 border-l-2 border-[#E2E8F0] pl-4 ml-1.5">
                {activeSelected.timeline.map((step, i) => (
                  <div key={i} className="relative">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#FF5B00] ring-2 ring-white" />
                    <div className="flex items-center justify-between gap-2">
                      <InventoryStatusBadge status={step.status} />
                      <span className="font-mono text-[10px] text-[#64748B]">{step.timestamp}</span>
                    </div>
                    <p className="mt-1 font-medium text-[#0F172A]">{step.note}</p>
                    <p className="text-[11px] text-[#64748B]">Actor: {step.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmCancelTarget)}
        onOpenChange={(o) => !o && setConfirmCancelTarget(null)}
        variant="destructive"
        title={confirmCancelTarget?.next === 'Rejected' ? 'Reject Stock Transfer?' : 'Cancel Draft Transfer?'}
        description="This action will terminate the inter-warehouse transfer workflow and record an audit entry."
        confirmLabel={confirmCancelTarget?.next === 'Rejected' ? 'Confirm Reject' : 'Cancel Transfer'}
        onConfirm={() => {
          if (confirmCancelTarget) {
            transitionTransfer(
              confirmCancelTarget.id,
              confirmCancelTarget.next,
              `Marked ${confirmCancelTarget.next} by supervisor.`
            );
          }
        }}
      />
    </div>
  );
};

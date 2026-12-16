'use client';

import React, { useMemo, useState } from 'react';
import { BookmarkCheck, Plus, Unlock } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Modal, ModalButton, Field, inputClass } from '@/src/components/ui/Modal';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { StockReservation } from '@/src/components/storekeeper/types';
import {
  computeAvailableQty,
  downloadCsv,
  formatQty,
  formatShortDate,
} from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  SectionPageHeader,
} from '../shared/StorekeeperUI';

export const ReservationsView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    filteredItems,
    reservations,
    createReservation,
    releaseReservation,
  } = useStorekeeper();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [itemId, setItemId] = useState(filteredItems[0]?.id ?? '');
  const [workOrderRef, setWorkOrderRef] = useState('WO-2026-4422');
  const [reservedQty, setReservedQty] = useState('2');
  const [reservedFor, setReservedFor] = useState('Kwesi Mensah (HVAC)');
  const [expiresAt, setExpiresAt] = useState('2026-11-30');
  const [formError, setFormError] = useState<string | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<StockReservation | null>(null);

  const visibleReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      if (activeSubView === 'reserved_stock' && r.status !== 'Active') return false;
      if (activeSubView === 'work_order_reservations' && (!r.workOrderRef || r.status !== 'Active')) return false;
      if (activeSubView === 'reservation_history' && r.status === 'Active') return false;
      if (!q) return true;
      return (
        r.reservationNumber.toLowerCase().includes(q) ||
        r.workOrderRef.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.reservedFor.toLowerCase().includes(q)
      );
    });
  }, [reservations, activeSubView, search]);

  const handleCreateReservation = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = createReservation({
      itemId,
      workOrderRef,
      reservedQty: Number(reservedQty) || 0,
      reservedFor,
      expiresAt,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not create stock reservation.');
      return;
    }
    setModalOpen(false);
  };

  const reservedBreakdownItems = useMemo(
    () => filteredItems.filter((i) => i.reserved > 0),
    [filteredItems]
  );

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Stock Reservations & Work Order Allocations"
        subtitle="Lock spare parts for scheduled maintenance work orders. Reserved units are automatically excluded from general available stock."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateTo('reservations', 'reserved_stock')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'reserved_stock'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Active Reservations
            </button>
            <button
              type="button"
              onClick={() => navigateTo('reservations', 'work_order_reservations')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'work_order_reservations'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              WO Reservations
            </button>
            <button
              type="button"
              onClick={() => navigateTo('reservations', 'reservation_history')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'reservation_history'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              History
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModalOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 text-xs font-bold text-white hover:bg-[#F95700]"
            >
              <Plus className="h-3.5 w-3.5" />
              Reserve Stock
            </button>
          </div>
        }
      />

      {/* Visual Breakdown: Total vs Available vs Reserved */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0B1336]">Allocation Balance (Total On Hand = Available + Reserved)</h3>
            <p className="text-xs text-[#64748B]">SKUs with active locks excluded from general warehouse issue</p>
          </div>
          <BookmarkCheck className="h-4 w-4 text-[#FF5B00]" />
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {reservedBreakdownItems.map((item) => {
            const avail = computeAvailableQty(item);
            const total = Math.max(1, item.onHand);
            const availPct = Math.round((avail / total) * 100);
            const resPct = 100 - availPct;
            return (
              <div key={item.id} className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#0B1336]">{item.sku}</span>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {item.onHand} {item.uomCode} total
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[#0F172A]">{item.name}</p>
                <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded bg-slate-200">
                  <div className="bg-emerald-600" style={{ width: `${availPct}%` }} title={`Available: ${avail}`} />
                  <div className="bg-amber-500" style={{ width: `${resPct}%` }} title={`Reserved: ${item.reserved}`} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] font-mono">
                  <span className="text-emerald-700 font-semibold">Avail: {avail}</span>
                  <span className="text-amber-700 font-semibold">Reserved: {item.reserved}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reservations Table */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search Reservation #, WO #, SKU, or assignee…"
          onExport={() =>
            downloadCsv(
              `zemifix-reservations-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Reservation #', 'Work Order', 'SKU', 'Item', 'Qty', 'Reserved For', 'Expires', 'Status'],
              visibleReservations.map((r) => [
                r.reservationNumber,
                r.workOrderRef,
                r.sku,
                r.itemName,
                `${r.reservedQty} ${r.uomCode}`,
                r.reservedFor,
                r.expiresAt,
                r.status,
              ])
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3">Reservation #</th>
                <th className="px-4 py-3">Work Order</th>
                <th className="px-4 py-3">SKU / Item</th>
                <th className="px-4 py-3 text-right">Reserved Qty</th>
                <th className="px-4 py-3">Reserved For</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleReservations.map((res) => (
                <tr key={res.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">{res.reservationNumber}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#FF5B00]">{res.workOrderRef}</td>
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#0F172A]">{res.sku}</p>
                    <p className="max-w-[200px] truncate text-[#64748B]">{res.itemName}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-amber-700">
                    {formatQty(res.reservedQty)} {res.uomCode}
                  </td>
                  <td className="px-4 py-3 text-[#0F172A]">{res.reservedFor}</td>
                  <td className="px-4 py-3 font-mono text-[#64748B]">{formatShortDate(res.expiresAt)}</td>
                  <td className="px-4 py-3">
                    <InventoryStatusBadge status={res.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {res.status === 'Active' ? (
                      <button
                        type="button"
                        onClick={() => setReleaseTarget(res)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#0F172A] hover:border-amber-300 hover:bg-amber-50"
                      >
                        <Unlock className="h-3 w-3 text-amber-600" />
                        Release
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#64748B]">Closed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Reserve Stock for Work Order"
        subtitle="Lock available inventory units so other requests cannot consume them."
        footer={
          <>
            <ModalButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </ModalButton>
            <ModalButton type="submit" form="reserve-stock-form" variant="primary">
              Lock Stock Reservation
            </ModalButton>
          </>
        }
      >
        <form id="reserve-stock-form" onSubmit={handleCreateReservation} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {formError}
            </div>
          )}
          <Field label="Inventory Item" required>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputClass}>
              {filteredItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.sku} — {i.name} (Avail: {computeAvailableQty(i)} {i.uomCode})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Work Order Reference" required>
              <input
                type="text"
                required
                value={workOrderRef}
                onChange={(e) => setWorkOrderRef(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Quantity to Reserve" required>
              <input
                type="number"
                min="1"
                required
                value={reservedQty}
                onChange={(e) => setReservedQty(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Reserved For (Technician / Team)" required>
              <input
                type="text"
                required
                value={reservedFor}
                onChange={(e) => setReservedFor(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Reservation Expiry Date" required>
              <input
                type="date"
                required
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(releaseTarget)}
        onOpenChange={(o) => !o && setReleaseTarget(null)}
        title={`Release Reservation ${releaseTarget?.reservationNumber ?? ''}?`}
        description={
          releaseTarget
            ? `Releasing ${releaseTarget.reservedQty} ${releaseTarget.uomCode} of ${releaseTarget.sku} returns these units immediately to general available stock.`
            : undefined
        }
        confirmLabel="Release to Available Stock"
        onConfirm={() => {
          if (releaseTarget) releaseReservation(releaseTarget.id);
        }}
      />
    </div>
  );
};

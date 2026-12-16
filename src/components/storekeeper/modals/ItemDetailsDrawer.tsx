'use client';

import React, { useState } from 'react';
import {
  BookmarkCheck,
  Edit3,
  PackageCheck,
  PackageMinus,
  SlidersHorizontal,
} from 'lucide-react';
import { Drawer } from '@/src/components/ui/Drawer';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import {
  computeAvailableQty,
  computeItemStatus,
  computeStockValue,
  formatDateTime,
  formatGhsCurrency,
  formatQty,
  formatShortDate,
} from '@/src/components/storekeeper/utils';
import { InventoryStatusBadge } from '../shared/StorekeeperUI';

type DrawerTab = 'overview' | 'movements' | 'receiving' | 'issues' | 'reservations' | 'reorder';

export const ItemDetailsDrawer: React.FC = () => {
  const {
    drawerItemId,
    closeItemDrawer,
    items,
    grns,
    stockIssues,
    transfers,
    adjustments,
    reservations,
    openEditItemModal,
    navigateTo,
  } = useStorekeeper();

  const [tab, setTab] = useState<DrawerTab>('overview');

  const item = items.find((i) => i.id === drawerItemId);
  if (!item) {
    return (
      <Drawer open={false} onClose={closeItemDrawer} title="Item Details">
        <div />
      </Drawer>
    );
  }

  const available = computeAvailableQty(item);
  const status = computeItemStatus(item);
  const stockValue = computeStockValue(item);

  const itemGrns = grns.filter((g) => g.lines.some((l) => l.itemId === item.id));
  const itemIssues = stockIssues.filter((s) => s.itemId === item.id);
  const itemReservations = reservations.filter((r) => r.itemId === item.id);
  const itemTransfers = transfers.filter((t) => t.lines.some((l) => l.itemId === item.id));
  const itemAdjustments = adjustments.filter((a) => a.itemId === item.id);

  const unifiedMovements = [
    ...itemGrns.map((g) => {
      const line = g.lines.find((l) => l.itemId === item.id);
      return {
        id: g.id,
        date: g.receivedAt,
        ref: g.grnNumber,
        type: 'Receipt (GRN)',
        qtyDelta: line ? `+${line.receivedNowQty}` : '+0',
        note: `${g.poNumber} · ${g.supplierName} (${g.status})`,
      };
    }),
    ...itemIssues.map((iss) => ({
      id: iss.id,
      date: iss.issuedAt,
      ref: iss.issueNumber,
      type: `Issue (${iss.issueType})`,
      qtyDelta: `-${iss.quantity}`,
      note: `${iss.recipientName}${iss.workOrderRef ? ` · ${iss.workOrderRef}` : ''}`,
    })),
    ...itemTransfers.map((trf) => {
      const line = trf.lines.find((l) => l.itemId === item.id);
      return {
        id: trf.id,
        date: trf.createdAt,
        ref: trf.transferNumber,
        type: `Transfer (${trf.status})`,
        qtyDelta: line ? `${line.quantity} ${line.uomCode}` : '0',
        note: `${trf.sourceWarehouseName} → ${trf.destWarehouseName}`,
      };
    }),
    ...itemAdjustments.map((adj) => ({
      id: adj.id,
      date: adj.requestedAt,
      ref: adj.adjustmentNumber,
      type: `Adjustment (${adj.status})`,
      qtyDelta: adj.varianceQty > 0 ? `+${adj.varianceQty}` : `${adj.varianceQty}`,
      note: `${adj.reason} — ${adj.notes}`,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const tabs: Array<{ id: DrawerTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'movements', label: `Movements (${unifiedMovements.length})` },
    { id: 'receiving', label: `Receiving (${itemGrns.length})` },
    { id: 'issues', label: `Issues (${itemIssues.length})` },
    { id: 'reservations', label: `Reservations (${itemReservations.length})` },
    { id: 'reorder', label: 'Reorder Info' },
  ];

  const suggestedOrderQty = Math.max(0, item.maxLevel - item.onHand);

  return (
    <Drawer
      open={Boolean(drawerItemId)}
      onClose={closeItemDrawer}
      width="xl"
      title={`${item.sku} — ${item.name}`}
      subtitle={`${item.categoryName} · ${item.warehouseName} · Bin ${item.binLocation}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <button
            type="button"
            onClick={() => {
              closeItemDrawer();
              openEditItemModal(item);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Item
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                closeItemDrawer();
                navigateTo('reservations', 'reserved_stock');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <BookmarkCheck className="h-3.5 w-3.5 text-[#0B1336]" />
              Reserve
            </button>
            <button
              type="button"
              onClick={() => {
                closeItemDrawer();
                navigateTo('stock_adjustments', 'new_adjustment');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
              Adjust
            </button>
            <button
              type="button"
              onClick={() => {
                closeItemDrawer();
                navigateTo('stock_issues', 'issue_stock');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#F95700]"
            >
              <PackageMinus className="h-3.5 w-3.5" />
              Issue Stock
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-semibold uppercase text-[#64748B]">On Hand</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0B1336]">
              {formatQty(item.onHand)} <span className="text-xs font-normal text-[#64748B]">{item.uomCode}</span>
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-semibold uppercase text-[#64748B]">Available</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700">
              {formatQty(available)} <span className="text-xs font-normal text-[#64748B]">{item.uomCode}</span>
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-semibold uppercase text-[#64748B]">Reserved</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700">
              {formatQty(item.reserved)} <span className="text-xs font-normal text-[#64748B]">{item.uomCode}</span>
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-semibold uppercase text-[#64748B]">Stock Value</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#0B1336]">
              {formatGhsCurrency(stockValue)}
            </p>
            <div className="mt-1">
              <InventoryStatusBadge status={status} />
            </div>
          </div>
        </div>

        {/* Sub Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#E2E8F0]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'border-[#FF5B00] text-[#0B1336]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {tab === 'overview' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-[#E2E8F0] p-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Item Specification</p>
              <p className="text-[#0F172A] leading-relaxed">{item.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] p-4">
              <div>
                <span className="text-[#64748B]">Part Number</span>
                <p className="mt-0.5 font-mono font-semibold text-[#0F172A]">{item.partNumber}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Weighted Average Cost</span>
                <p className="mt-0.5 font-mono font-semibold text-[#0F172A]">{formatGhsCurrency(item.unitCostWac)}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Primary Supplier</span>
                <p className="mt-0.5 font-semibold text-[#0F172A]">{item.supplierName}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Tracking Mode</span>
                <p className="mt-0.5 font-medium text-[#0F172A]">
                  {item.batchTracked ? 'Batch Controlled' : item.serialTracked ? 'Serial Controlled' : 'Standard Bin'}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Active Batch #</span>
                <p className="mt-0.5 font-mono text-[#0F172A]">{item.batchNumber || '—'}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Expiry Date</span>
                <p className="mt-0.5 font-mono text-[#0F172A]">{item.expiryDate ? formatShortDate(item.expiryDate) : 'Non-expiring'}</p>
              </div>
            </div>
          </div>
        )}

        {tab === 'movements' && (
          <div className="divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
            {unifiedMovements.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">No ledger movements recorded for this SKU.</p>
            ) : (
              unifiedMovements.map((mv) => (
                <div key={mv.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#0B1336]">{mv.ref}</span>
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F172A]">
                        {mv.type}
                      </span>
                    </div>
                    <p className="mt-1 text-[#64748B]">{mv.note}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono font-bold tabular-nums ${
                        mv.qtyDelta.startsWith('+')
                          ? 'text-emerald-700'
                          : mv.qtyDelta.startsWith('-')
                          ? 'text-rose-700'
                          : 'text-[#0B1336]'
                      }`}
                    >
                      {mv.qtyDelta}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#64748B]">{formatShortDate(mv.date)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'receiving' && (
          <div className="divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
            {itemGrns.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748B]">
                <PackageCheck className="mx-auto mb-2 h-5 w-5 text-slate-300" />
                No Goods Received Notes recorded yet for this item.
              </div>
            ) : (
              itemGrns.map((grn) => {
                const line = grn.lines.find((l) => l.itemId === item.id);
                return (
                  <div key={grn.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div>
                      <p className="font-mono font-bold text-[#0B1336]">{grn.grnNumber} · {grn.poNumber}</p>
                      <p className="mt-0.5 text-[#64748B]">{grn.supplierName} · {formatDateTime(grn.receivedAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-bold text-emerald-700">+{line?.receivedNowQty ?? 0} {item.uomCode}</p>
                      <InventoryStatusBadge status={grn.status} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'issues' && (
          <div className="divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
            {itemIssues.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">No stock issues recorded for this item.</p>
            ) : (
              itemIssues.map((iss) => (
                <div key={iss.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div>
                    <p className="font-mono font-bold text-[#0B1336]">{iss.issueNumber} {iss.workOrderRef ? `· ${iss.workOrderRef}` : ''}</p>
                    <p className="mt-0.5 text-[#64748B]">{iss.recipientName} ({iss.departmentName})</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-rose-700">-{iss.quantity} {iss.uomCode}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">{formatGhsCurrency(iss.totalCost)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'reservations' && (
          <div className="divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
            {itemReservations.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">No active or historical reservations for this item.</p>
            ) : (
              itemReservations.map((res) => (
                <div key={res.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div>
                    <p className="font-mono font-bold text-[#0B1336]">{res.reservationNumber} · {res.workOrderRef}</p>
                    <p className="mt-0.5 text-[#64748B]">Reserved for {res.reservedFor} · Expires {formatShortDate(res.expiresAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[#0F172A]">{res.reservedQty} {res.uomCode}</p>
                    <InventoryStatusBadge status={res.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'reorder' && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Minimum Safety Stock</p>
                <p className="mt-1 font-mono text-base font-bold text-[#0F172A]">{item.minLevel} {item.uomCode}</p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Reorder Point (ROP)</p>
                <p className="mt-1 font-mono text-base font-bold text-[#FF5B00]">{item.reorderPoint} {item.uomCode}</p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Maximum Stock Level</p>
                <p className="mt-1 font-mono text-base font-bold text-[#0F172A]">{item.maxLevel} {item.uomCode}</p>
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Average Monthly Consumption</span>
                <span className="font-mono font-semibold text-[#0F172A]">{item.monthlyConsumption} {item.uomCode} / mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Supplier Lead Time</span>
                <span className="font-mono font-semibold text-[#0F172A]">{item.leadTimeDays} days</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Recommended Replenishment Order</span>
                <span className="font-mono font-bold text-[#FF5B00]">
                  {suggestedOrderQty} {item.uomCode} ({formatGhsCurrency(suggestedOrderQty * item.unitCostWac)})
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};

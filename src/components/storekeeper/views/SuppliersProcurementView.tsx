'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { Drawer } from '@/src/components/ui/Drawer';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { PurchaseOrder, Supplier } from '@/src/components/storekeeper/types';
import { downloadCsv, formatGhsCurrency, formatQty, formatShortDate } from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  PaginationBar,
  SectionPageHeader,
  StorekeeperKpiCard,
} from '../shared/StorekeeperUI';

const PAGE_SIZE = 8;

export const SuppliersProcurementView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    purchaseOrders,
    suppliers,
    selectedWarehouseId,
    openReceiveForPo,
    openItemDrawer,
  } = useStorekeeper();

  const [search, setSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState<string>('all');
  const [supplierStatusFilter, setSupplierStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  const subTabs = [
    { id: 'purchase_orders' as const, label: 'Purchase Orders' },
    { id: 'procurement_expected_deliveries' as const, label: 'Expected Deliveries' },
    { id: 'supplier_directory' as const, label: 'Supplier Directory' },
  ];

  const warehouseScopedPos = useMemo(() => {
    return purchaseOrders.filter(
      (po) => selectedWarehouseId === 'all' || po.warehouseId === selectedWarehouseId
    );
  }, [purchaseOrders, selectedWarehouseId]);

  const poMetrics = useMemo(() => {
    let openCount = 0;
    let delayedCount = 0;
    let partialCount = 0;
    let outstandingValue = 0;

    for (const po of warehouseScopedPos) {
      if (po.status !== 'Fully Received') openCount += 1;
      if (po.status === 'Delayed') delayedCount += 1;
      if (po.status === 'Partially Received') partialCount += 1;
      for (const line of po.lines) {
        const rem = Math.max(0, line.orderedQty - line.receivedQty);
        outstandingValue += rem * line.unitPrice;
      }
    }
    return { openCount, delayedCount, partialCount, outstandingValue };
  }, [warehouseScopedPos]);

  const filteredPos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return warehouseScopedPos.filter((po) => {
      const matchesStatus = poStatusFilter === 'all' || po.status === poStatusFilter;
      const matchesQuery =
        !q ||
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.warehouseName.toLowerCase().includes(q) ||
        po.lines.some((l) => l.sku.toLowerCase().includes(q) || l.itemName.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [warehouseScopedPos, poStatusFilter, search]);

  const expectedDeliveries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return warehouseScopedPos
      .filter((po) => po.status !== 'Fully Received')
      .filter(
        (po) =>
          !q ||
          po.poNumber.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q) ||
          po.lines.some((l) => l.sku.toLowerCase().includes(q) || l.itemName.toLowerCase().includes(q))
      )
      .sort((a, b) => new Date(a.expectedDate).getTime() - new Date(b.expectedDate).getTime());
  }, [warehouseScopedPos, search]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      const matchesStatus = supplierStatusFilter === 'all' || s.status === supplierStatusFilter;
      const matchesQuery =
        !q ||
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [suppliers, supplierStatusFilter, search]);

  const pagedPos = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredPos.slice(start, start + PAGE_SIZE);
  }, [filteredPos, page]);

  const computePoTotals = (po: PurchaseOrder) => {
    const totalValue = po.lines.reduce((s, l) => s + l.orderedQty * l.unitPrice, 0);
    const orderedUnits = po.lines.reduce((s, l) => s + l.orderedQty, 0);
    const receivedUnits = po.lines.reduce((s, l) => s + l.receivedQty, 0);
    const outstandingUnits = Math.max(0, orderedUnits - receivedUnits);
    return { totalValue, orderedUnits, receivedUnits, outstandingUnits };
  };

  const handleExport = () => {
    if (activeSubView === 'supplier_directory') {
      downloadCsv(
        'zemifix-supplier-directory.csv',
        ['Code', 'Supplier Name', 'Category', 'City', 'Contact', 'Phone', 'Lead Time (Days)', 'On-Time %', 'Rating', 'YTD Spend (GHS)', 'Status'],
        filteredSuppliers.map((s) => [
          s.code,
          s.name,
          s.category,
          s.city,
          s.contactPerson,
          s.phone,
          s.leadTimeDays,
          s.onTimeDeliveryPct,
          s.qualityRating,
          s.ytdSpendGhs,
          s.status,
        ])
      );
      return;
    }

    const list = activeSubView === 'procurement_expected_deliveries' ? expectedDeliveries : filteredPos;
    downloadCsv(
      'zemifix-purchase-orders.csv',
      ['PO Number', 'Supplier', 'Warehouse', 'Order Date', 'Expected Date', 'Ordered Units', 'Received Units', 'Total Value (GHS)', 'Status'],
      list.map((po) => {
        const totals = computePoTotals(po);
        return [
          po.poNumber,
          po.supplierName,
          po.warehouseName,
          po.orderDate,
          po.expectedDate,
          totals.orderedUnits,
          totals.receivedUnits,
          totals.totalValue,
          po.status,
        ];
      })
    );
  };

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Suppliers & Procurement Coordination"
        subtitle="Track approved Purchase Orders, coordinate inbound supplier deliveries, and monitor vendor lead times."
        actions={
          <button
            type="button"
            onClick={() => navigateTo('goods_receiving', 'po_receiving')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 text-xs font-bold text-white hover:bg-[#F95700] transition-colors"
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Open Receiving Workbench
          </button>
        }
      />

      {/* Sub-navigation bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E2E8F0] pb-2">
        {subTabs.map((t) => {
          const active = activeSubView === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPage(1);
                navigateTo('suppliers_procurement', t.id);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#0B1336] text-white'
                  : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Procurement Summary KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StorekeeperKpiCard
          label="Open Purchase Orders"
          value={poMetrics.openCount}
          supporting="Approved or partially received"
          icon={FileText}
          tone="navy"
        />
        <StorekeeperKpiCard
          label="Partially Received"
          value={poMetrics.partialCount}
          supporting="Awaiting balance shipments"
          icon={Truck}
          tone="amber"
        />
        <StorekeeperKpiCard
          label="Delayed Shipments"
          value={poMetrics.delayedCount}
          supporting="Requires vendor follow-up"
          icon={CalendarClock}
          tone={poMetrics.delayedCount > 0 ? 'rose' : 'emerald'}
        />
        <StorekeeperKpiCard
          label="Outstanding Inbound Value"
          value={formatGhsCurrency(poMetrics.outstandingValue, 0)}
          supporting="Unreceived PO balance"
          icon={ShieldCheck}
          tone="orange"
        />
      </div>

      {/* Sub-view: Purchase Orders */}
      {activeSubView === 'purchase_orders' && (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <DataToolbar
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            searchPlaceholder="Search PO #, supplier, SKU, or warehouse…"
            onExport={handleExport}
            filters={
              <select
                aria-label="Filter PO status"
                value={poStatusFilter}
                onChange={(e) => {
                  setPoStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="all">All PO Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Partially Received">Partially Received</option>
                <option value="Delayed">Delayed</option>
                <option value="Fully Received">Fully Received</option>
              </select>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">PO Number</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Target Warehouse</th>
                  <th className="px-4 py-3">Expected ETA</th>
                  <th className="px-4 py-3 text-right">Receipt Progress</th>
                  <th className="px-4 py-3 text-right">PO Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedPos.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-[#64748B]">
                      No purchase orders match the selected filters.
                    </td>
                  </tr>
                ) : (
                  pagedPos.map((po) => {
                    const totals = computePoTotals(po);
                    const pct = totals.orderedUnits > 0 ? Math.round((totals.receivedUnits / totals.orderedUnits) * 100) : 0;
                    return (
                      <tr key={po.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedPo(po)}
                            className="font-mono font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                          >
                            {po.poNumber}
                          </button>
                          <p className="text-[11px] text-[#64748B]">Ordered {formatShortDate(po.orderDate)}</p>
                        </td>
                        <td className="px-4 py-3 font-medium text-[#0F172A]">{po.supplierName}</td>
                        <td className="px-4 py-3 text-[#64748B]">{po.warehouseName}</td>
                        <td className="px-4 py-3 font-mono text-[#0F172A]">{formatShortDate(po.expectedDate)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#0F172A]">
                              {formatQty(totals.receivedUnits)} / {formatQty(totals.orderedUnits)} ({pct}%)
                            </span>
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-600' : 'bg-[#FF5B00]'}`}
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                          {formatGhsCurrency(totals.totalValue)}
                        </td>
                        <td className="px-4 py-3">
                          <InventoryStatusBadge status={po.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedPo(po)}
                              className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                            >
                              Inspect
                            </button>
                            {po.status !== 'Fully Received' && (
                              <button
                                type="button"
                                onClick={() => openReceiveForPo(po.id)}
                                className="rounded bg-[#FF5B00] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#F95700]"
                              >
                                Receive
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pageSize={PAGE_SIZE} totalItems={filteredPos.length} onPageChange={setPage} />
        </div>
      )}

      {/* Sub-view: Expected Deliveries */}
      {activeSubView === 'procurement_expected_deliveries' && (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Filter inbound shipments by PO #, supplier, or SKU…"
            onExport={handleExport}
          />
          <div className="divide-y divide-slate-100">
            {expectedDeliveries.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
                All scheduled purchase order deliveries have been fully received.
              </div>
            ) : (
              expectedDeliveries.map((po) => {
                const totals = computePoTotals(po);
                return (
                  <div
                    key={po.id}
                    className="flex flex-col gap-3 p-4 hover:bg-[#F8FAFC] lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPo(po)}
                          className="font-mono text-sm font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                        >
                          {po.poNumber}
                        </button>
                        <InventoryStatusBadge status={po.status} />
                        <span className="text-xs font-semibold text-[#0F172A]">{po.supplierName}</span>
                      </div>
                      <p className="text-xs text-[#64748B]">
                        Destination: <strong className="text-[#0F172A]">{po.warehouseName}</strong> · Expected ETA:{' '}
                        <span className="font-mono font-semibold text-[#0F172A]">{formatShortDate(po.expectedDate)}</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {po.lines.map((line) => {
                          const rem = Math.max(0, line.orderedQty - line.receivedQty);
                          if (rem === 0) return null;
                          return (
                            <button
                              key={line.id}
                              type="button"
                              onClick={() => openItemDrawer(line.itemId)}
                              className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-[#0F172A] hover:border-[#0B1336]/40"
                            >
                              <span className="font-mono font-bold text-[#0B1336]">{line.sku}</span>
                              <span>· {formatQty(rem)} {line.uomCode} pending</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-[10px] font-semibold uppercase text-[#64748B]">Remaining Qty</p>
                        <p className="font-mono text-sm font-bold text-[#0B1336]">
                          {formatQty(totals.outstandingUnits)} units
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openReceiveForPo(po.id)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#FF5B00] px-3 text-xs font-bold text-white hover:bg-[#F95700]"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        Receive Delivery
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Sub-view: Supplier Directory */}
      {activeSubView === 'supplier_directory' && (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search supplier code, company, city, or contact…"
            onExport={handleExport}
            filters={
              <select
                aria-label="Filter supplier status"
                value={supplierStatusFilter}
                onChange={(e) => setSupplierStatusFilter(e.target.value)}
                className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="all">All Supplier Tiers</option>
                <option value="Preferred">Preferred</option>
                <option value="Active">Active</option>
                <option value="Under Review">Under Review</option>
              </select>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">Category &amp; Location</th>
                  <th className="px-4 py-3">Primary Contact</th>
                  <th className="px-4 py-3 text-right">Lead Time</th>
                  <th className="px-4 py-3 text-right">On-Time %</th>
                  <th className="px-4 py-3 text-right">YTD Spend</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuppliers.map((sup) => {
                  const openPosForSup = purchaseOrders.filter(
                    (p) => p.supplierId === sup.id && p.status !== 'Fully Received'
                  ).length;
                  return (
                    <tr key={sup.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0B1336]">{sup.name}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">
                          {sup.code} · {openPosForSup} open PO{openPosForSup === 1 ? '' : 's'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F172A]">{sup.category}</p>
                        <p className="text-[11px] text-[#64748B]">{sup.city}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F172A]">{sup.contactPerson}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">{sup.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                        {sup.leadTimeDays} days
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        <span className={sup.onTimeDeliveryPct >= 90 ? 'text-emerald-700' : 'text-amber-700'}>
                          {sup.onTimeDeliveryPct}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                        {formatGhsCurrency(sup.ytdSpendGhs, 0)}
                      </td>
                      <td className="px-4 py-3">
                        <InventoryStatusBadge status={sup.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedSupplier(sup)}
                          className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                        >
                          Details
                          <ExternalLink className="h-3 w-3 text-[#64748B]" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Purchase Order Detail Drawer */}
      <Drawer
        open={Boolean(selectedPo)}
        onClose={() => setSelectedPo(null)}
        width="xl"
        title={selectedPo ? `${selectedPo.poNumber} — ${selectedPo.supplierName}` : 'Purchase Order'}
        subtitle={selectedPo ? `${selectedPo.warehouseName} · Approved by ${selectedPo.approvedBy}` : undefined}
        footer={
          selectedPo ? (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs text-[#64748B]">
                Expected Delivery: <strong className="text-[#0F172A]">{formatShortDate(selectedPo.expectedDate)}</strong>
              </span>
              {selectedPo.status !== 'Fully Received' && (
                <button
                  type="button"
                  onClick={() => {
                    const poId = selectedPo.id;
                    setSelectedPo(null);
                    openReceiveForPo(poId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 py-2 text-xs font-bold text-white hover:bg-[#F95700]"
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  Receive Against PO
                </button>
              )}
            </div>
          ) : undefined
        }
      >
        {selectedPo && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-4">
              <div>
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Status</p>
                <div className="mt-1">
                  <InventoryStatusBadge status={selectedPo.status} />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Order Date</p>
                <p className="mt-1 font-mono font-semibold text-[#0F172A]">{formatShortDate(selectedPo.orderDate)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Expected ETA</p>
                <p className="mt-1 font-mono font-semibold text-[#0F172A]">{formatShortDate(selectedPo.expectedDate)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Total PO Value</p>
                <p className="mt-1 font-mono font-bold text-[#0B1336]">
                  {formatGhsCurrency(computePoTotals(selectedPo).totalValue)}
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase text-[#64748B]">
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-right">Ordered</th>
                    <th className="px-3 py-2 text-right">Received</th>
                    <th className="px-3 py-2 text-right">Outstanding</th>
                    <th className="px-3 py-2 text-right">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedPo.lines.map((line) => {
                    const rem = Math.max(0, line.orderedQty - line.receivedQty);
                    return (
                      <tr key={line.id}>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => openItemDrawer(line.itemId)}
                            className="font-mono font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                          >
                            {line.sku}
                          </button>
                          <p className="text-[11px] text-[#64748B]">{line.itemName}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {formatQty(line.orderedQty)} {line.uomCode}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                          {formatQty(line.receivedQty)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#FF5B00]">
                          {formatQty(rem)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {formatGhsCurrency(line.unitPrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] p-3.5">
              <p className="text-[10px] font-bold uppercase text-[#64748B]">Procurement &amp; Delivery Notes</p>
              <p className="mt-1 text-[#0F172A]">{selectedPo.notes}</p>
            </div>
          </div>
        )}
      </Drawer>

      {/* Supplier Detail Drawer */}
      <Drawer
        open={Boolean(selectedSupplier)}
        onClose={() => setSelectedSupplier(null)}
        width="lg"
        title={selectedSupplier ? selectedSupplier.name : 'Supplier Profile'}
        subtitle={selectedSupplier ? `${selectedSupplier.code} · ${selectedSupplier.category}` : undefined}
      >
        {selectedSupplier && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0B1336] text-white">
                  <Building2 className="h-4 w-4 text-[#FF5B00]" />
                </span>
                <div>
                  <p className="font-bold text-[#0B1336]">{selectedSupplier.name}</p>
                  <p className="text-[11px] text-[#64748B]">Terms: {selectedSupplier.paymentTerms}</p>
                </div>
              </div>
              <InventoryStatusBadge status={selectedSupplier.status} />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">On-Time Delivery</p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-700">
                  {selectedSupplier.onTimeDeliveryPct}%
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Quality Rating</p>
                <p className="mt-1 flex items-center gap-1 font-mono text-lg font-bold text-[#0B1336]">
                  <Star className="h-4 w-4 text-[#FF5B00]" />
                  {selectedSupplier.qualityRating.toFixed(1)}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">Avg Lead Time</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#0F172A]">
                  {selectedSupplier.leadTimeDays}d
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Vendor Contact</p>
              <p className="font-semibold text-[#0F172A]">{selectedSupplier.contactPerson}</p>
              <p className="flex items-center gap-2 text-[#64748B]">
                <Phone className="h-3.5 w-3.5" /> {selectedSupplier.phone}
              </p>
              <p className="flex items-center gap-2 text-[#64748B]">
                <Mail className="h-3.5 w-3.5" /> {selectedSupplier.email}
              </p>
              <p className="flex items-center gap-2 text-[#64748B]">
                <MapPin className="h-3.5 w-3.5" /> {selectedSupplier.address}, {selectedSupplier.city}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Linked Purchase Orders
              </p>
              <div className="divide-y divide-slate-100 rounded-lg border border-[#E2E8F0]">
                {purchaseOrders
                  .filter((p) => p.supplierId === selectedSupplier.id)
                  .map((po) => (
                    <div key={po.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                      <div>
                        <p className="font-mono font-bold text-[#0B1336]">{po.poNumber}</p>
                        <p className="text-[11px] text-[#64748B]">
                          ETA {formatShortDate(po.expectedDate)} · {po.warehouseName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <InventoryStatusBadge status={po.status} />
                        {po.status !== 'Fully Received' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSupplier(null);
                              openReceiveForPo(po.id);
                            }}
                            className="rounded bg-[#FF5B00] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#F95700]"
                          >
                            Receive
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

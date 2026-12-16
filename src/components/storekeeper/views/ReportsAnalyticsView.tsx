'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  PackageCheck,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { ReportingPeriod, StorekeeperSubViewId } from '@/src/components/storekeeper/types';
import {
  computeAvailableQty,
  computeItemStatus,
  computeStockValue,
  downloadCsv,
  formatGhsCurrency,
  formatQty,
  formatShortDate,
  isApproachingExpiry,
} from '@/src/components/storekeeper/utils';
import {
  InventoryStatusBadge,
  SectionPageHeader,
  StorekeeperKpiCard,
} from '../shared/StorekeeperUI';

const REPORT_TABS: Array<{ id: StorekeeperSubViewId; label: string }> = [
  { id: 'report_valuation', label: 'Stock Valuation' },
  { id: 'report_movement', label: 'Stock Movement' },
  { id: 'report_consumption', label: 'Consumption Analysis' },
  { id: 'report_ageing', label: 'Inventory Ageing' },
  { id: 'report_reorder', label: 'Reorder Report' },
  { id: 'report_reconciliation', label: 'Stock Reconciliation' },
];

export const ReportsAnalyticsView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    items,
    categories,
    warehouses,
    selectedWarehouseId,
    setSelectedWarehouseId,
    reportingPeriod,
    setReportingPeriod,
    monthlySeries,
    grns,
    stockIssues,
    transfers,
    adjustments,
    openItemDrawer,
    generateRequisitionFromReorder,
  } = useStorekeeper();

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const scopedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const whOk = selectedWarehouseId === 'all' || item.warehouseId === selectedWarehouseId;
      const catOk = categoryFilter === 'all' || item.categoryId === categoryFilter;
      const qOk =
        !q ||
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q);
      return whOk && catOk && qOk;
    });
  }, [items, selectedWarehouseId, categoryFilter, search]);

  const valuationByCategory = useMemo(() => {
    const map = new Map<string, { name: string; skuCount: number; units: number; value: number }>();
    let grandTotal = 0;
    for (const item of scopedItems) {
      const val = computeStockValue(item);
      grandTotal += val;
      const prev = map.get(item.categoryId) ?? { name: item.categoryName, skuCount: 0, units: 0, value: 0 };
      map.set(item.categoryId, {
        name: item.categoryName,
        skuCount: prev.skuCount + 1,
        units: prev.units + item.onHand,
        value: prev.value + val,
      });
    }
    return {
      rows: Array.from(map.values()).sort((a, b) => b.value - a.value),
      grandTotal,
    };
  }, [scopedItems]);

  const movementRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [
      ...grns
        .filter((g) => g.status !== 'Draft')
        .filter((g) => selectedWarehouseId === 'all' || g.warehouseId === selectedWarehouseId)
        .flatMap((g) =>
          g.lines.map((l) => ({
            id: `${g.id}-${l.poLineId}`,
            date: g.receivedAt,
            ref: g.grnNumber,
            type: 'Inbound GRN',
            sku: l.sku,
            itemName: l.itemName,
            warehouseName: g.warehouseName,
            qtyDelta: l.receivedNowQty,
            uomCode: l.uomCode,
            valueGhs: l.receivedNowQty * l.unitCost,
          }))
        ),
      ...stockIssues
        .filter((s) => selectedWarehouseId === 'all' || s.warehouseId === selectedWarehouseId)
        .map((s) => ({
          id: s.id,
          date: s.issuedAt,
          ref: s.issueNumber,
          type: `Issue (${s.issueType})`,
          sku: s.sku,
          itemName: s.itemName,
          warehouseName: s.warehouseName,
          qtyDelta: -s.quantity,
          uomCode: s.uomCode,
          valueGhs: s.totalCost,
        })),
      ...transfers
        .filter((t) => ['Dispatched', 'Received', 'Completed'].includes(t.status))
        .filter(
          (t) =>
            selectedWarehouseId === 'all' ||
            t.sourceWarehouseId === selectedWarehouseId ||
            t.destWarehouseId === selectedWarehouseId
        )
        .flatMap((t) =>
          t.lines.map((l) => ({
            id: `${t.id}-${l.itemId}`,
            date: t.createdAt,
            ref: t.transferNumber,
            type: `Transfer (${t.status})`,
            sku: l.sku,
            itemName: l.itemName,
            warehouseName: `${t.sourceWarehouseName} → ${t.destWarehouseName}`,
            qtyDelta: -l.quantity,
            uomCode: l.uomCode,
            valueGhs: l.quantity * l.unitCost,
          }))
        ),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return list.filter(
      (r) =>
        !q ||
        r.ref.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q)
    );
  }, [grns, stockIssues, transfers, selectedWarehouseId, search]);

  const consumptionRows = useMemo(() => {
    return [...scopedItems]
      .map((item) => ({
        item,
        monthlySpend: item.monthlyConsumption * item.unitCostWac,
        monthsCover:
          item.monthlyConsumption > 0 ? Number((computeAvailableQty(item) / item.monthlyConsumption).toFixed(1)) : 99,
      }))
      .sort((a, b) => b.monthlySpend - a.monthlySpend);
  }, [scopedItems]);

  const ageingBuckets = useMemo(() => {
    const buckets = [
      { label: '0–30 Days (Fresh)', min: 0, max: 30, count: 0, value: 0 },
      { label: '31–60 Days', min: 31, max: 60, count: 0, value: 0 },
      { label: '61–90 Days', min: 61, max: 90, count: 0, value: 0 },
      { label: '90+ Days (Slow / Ageing)', min: 91, max: 99999, count: 0, value: 0 },
    ];
    for (const item of scopedItems) {
      const val = computeStockValue(item);
      const bucket = buckets.find((b) => item.ageingDays >= b.min && item.ageingDays <= b.max) ?? buckets[3];
      bucket.count += 1;
      bucket.value += val;
    }
    return buckets;
  }, [scopedItems]);

  const reorderRows = useMemo(() => {
    return scopedItems
      .filter((i) => computeItemStatus(i) !== 'Healthy')
      .map((item) => {
        const available = computeAvailableQty(item);
        const suggestedQty = Math.max(0, item.maxLevel - item.onHand);
        return {
          item,
          available,
          status: computeItemStatus(item),
          suggestedQty,
          estimatedCost: suggestedQty * item.unitCostWac,
        };
      })
      .sort((a, b) => a.available - b.available);
  }, [scopedItems]);

  const scopedAdjustments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adjustments.filter((a) => {
      const whOk = selectedWarehouseId === 'all' || a.warehouseId === selectedWarehouseId;
      const qOk =
        !q ||
        a.adjustmentNumber.toLowerCase().includes(q) ||
        a.sku.toLowerCase().includes(q) ||
        a.itemName.toLowerCase().includes(q);
      return whOk && qOk;
    });
  }, [adjustments, selectedWarehouseId, search]);

  const handleExportReport = () => {
    if (activeSubView === 'report_valuation') {
      downloadCsv(
        'zemifix-stock-valuation-report.csv',
        ['SKU', 'Item Name', 'Category', 'Warehouse', 'On Hand', 'Reserved', 'Available', 'WAC (GHS)', 'Total Value (GHS)'],
        scopedItems.map((i) => [
          i.sku,
          i.name,
          i.categoryName,
          i.warehouseName,
          i.onHand,
          i.reserved,
          computeAvailableQty(i),
          i.unitCostWac,
          computeStockValue(i),
        ])
      );
      return;
    }
    if (activeSubView === 'report_movement') {
      downloadCsv(
        'zemifix-stock-movement-report.csv',
        ['Date', 'Document Ref', 'Type', 'SKU', 'Item', 'Warehouse', 'Qty Delta', 'UoM', 'Value (GHS)'],
        movementRows.map((m) => [
          m.date,
          m.ref,
          m.type,
          m.sku,
          m.itemName,
          m.warehouseName,
          m.qtyDelta,
          m.uomCode,
          m.valueGhs,
        ])
      );
      return;
    }
    if (activeSubView === 'report_consumption') {
      downloadCsv(
        'zemifix-consumption-analysis.csv',
        ['SKU', 'Item Name', 'Velocity', 'Monthly Usage', 'UoM', 'Monthly Spend (GHS)', 'Available', 'Months of Cover'],
        consumptionRows.map((c) => [
          c.item.sku,
          c.item.name,
          c.item.velocity,
          c.item.monthlyConsumption,
          c.item.uomCode,
          c.monthlySpend,
          computeAvailableQty(c.item),
          c.monthsCover,
        ])
      );
      return;
    }
    if (activeSubView === 'report_ageing') {
      downloadCsv(
        'zemifix-inventory-ageing.csv',
        ['SKU', 'Item Name', 'Warehouse', 'Ageing (Days)', 'Last Movement', 'Expiry Date', 'On Hand', 'Stock Value (GHS)'],
        scopedItems.map((i) => [
          i.sku,
          i.name,
          i.warehouseName,
          i.ageingDays,
          i.lastMovementDate,
          i.expiryDate ?? 'N/A',
          i.onHand,
          computeStockValue(i),
        ])
      );
      return;
    }
    if (activeSubView === 'report_reorder') {
      downloadCsv(
        'zemifix-reorder-report.csv',
        ['SKU', 'Item Name', 'Status', 'Available', 'Min Level', 'Reorder Point', 'Max Level', 'Suggested Order Qty', 'Est. Cost (GHS)', 'Supplier'],
        reorderRows.map((r) => [
          r.item.sku,
          r.item.name,
          r.status,
          r.available,
          r.item.minLevel,
          r.item.reorderPoint,
          r.item.maxLevel,
          r.suggestedQty,
          r.estimatedCost,
          r.item.supplierName,
        ])
      );
      return;
    }
    downloadCsv(
      'zemifix-stock-reconciliation.csv',
      ['Adjustment #', 'SKU', 'Item Name', 'Warehouse', 'Reason', 'System Qty', 'Physical Qty', 'Variance', 'Value Impact (GHS)', 'Status'],
      scopedAdjustments.map((a) => [
        a.adjustmentNumber,
        a.sku,
        a.itemName,
        a.warehouseName,
        a.reason,
        a.systemQty,
        a.physicalQty,
        a.varianceQty,
        a.valueImpact,
        a.status,
      ])
    );
  };

  const maxMovementBar = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [m.receiptsValueGhs, m.issuesValueGhs])
  );

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Inventory Reports & Analytics"
        subtitle="Audit stock valuation, movement velocity, ageing exposure, reorder requirements, and physical reconciliation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeSubView === 'report_reorder' && reorderRows.length > 0 && (
              <button
                type="button"
                onClick={generateRequisitionFromReorder}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 text-xs font-bold text-white hover:bg-[#F95700] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Generate Requisition for Reorder SKUs ({reorderRows.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0B1336] px-3.5 text-xs font-bold text-white hover:bg-[#080E29] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#FF5B00]" />
              Export Current Report (CSV)
            </button>
          </div>
        }
      />

      {/* Report Tab Switcher */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E2E8F0] pb-2">
        {REPORT_TABS.map((t) => {
          const active = activeSubView === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => navigateTo('reports_analytics', t.id)}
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

      {/* Shared Report Filter Strip */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by SKU, item, or reference…"
          className="h-8 min-w-[200px] flex-1 max-w-xs rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs text-[#0F172A] placeholder-slate-400 focus:border-[#FF5B00] focus:outline-none"
        />
        <select
          aria-label="Filter report warehouse"
          value={selectedWarehouseId}
          onChange={(e) => setSelectedWarehouseId(e.target.value)}
          className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
        >
          <option value="all">All Warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} — {w.branchName}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter report category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Report period"
          value={reportingPeriod}
          onChange={(e) => setReportingPeriod(e.target.value as ReportingPeriod)}
          className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
        >
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="90d">Last 90 Days</option>
          <option value="ytd">Year to Date (2026)</option>
        </select>
      </div>

      {/* 1. Stock Valuation */}
      {activeSubView === 'report_valuation' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <StorekeeperKpiCard
              label="Total Stock Valuation"
              value={formatGhsCurrency(valuationByCategory.grandTotal)}
              supporting={`Across ${scopedItems.length} filtered SKUs`}
              icon={Coins}
              tone="navy"
            />
            <StorekeeperKpiCard
              label="Total Physical Units"
              value={formatQty(scopedItems.reduce((s, i) => s + i.onHand, 0))}
              supporting="Combined on-hand stock"
              icon={PackageCheck}
              tone="emerald"
            />
            <StorekeeperKpiCard
              label="Highest Value Category"
              value={valuationByCategory.rows[0]?.name ?? '—'}
              supporting={
                valuationByCategory.rows[0]
                  ? formatGhsCurrency(valuationByCategory.rows[0].value)
                  : undefined
              }
              icon={BarChart3}
              tone="orange"
            />
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B1336]">
              Valuation Distribution by Category
            </h3>
            <div className="space-y-2.5">
              {valuationByCategory.rows.map((cat) => {
                const share =
                  valuationByCategory.grandTotal > 0
                    ? Math.round((cat.value / valuationByCategory.grandTotal) * 100)
                    : 0;
                return (
                  <div key={cat.name} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0F172A]">
                        {cat.name}{' '}
                        <span className="font-normal text-[#64748B]">({cat.skuCount} SKUs)</span>
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#0B1336]">
                        {formatGhsCurrency(cat.value)} ({share}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#0B1336]" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="px-4 py-3">SKU / Item</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Warehouse</th>
                    <th className="px-4 py-3 text-right">On Hand</th>
                    <th className="px-4 py-3 text-right">WAC (GHS)</th>
                    <th className="px-4 py-3 text-right">Total Valuation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => openItemDrawer(item.id)}
                          className="font-mono font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                        >
                          {item.sku}
                        </button>
                        <p className="text-[11px] text-[#64748B]">{item.name}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[#64748B]">{item.categoryName}</td>
                      <td className="px-4 py-2.5 text-[#64748B]">{item.warehouseName}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {formatQty(item.onHand)} {item.uomCode}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {formatGhsCurrency(item.unitCostWac)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-[#0B1336]">
                        {formatGhsCurrency(computeStockValue(item))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Stock Movement */}
      {activeSubView === 'report_movement' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B1336]">
                6-Month Inbound Receipts vs Outbound Issues (GHS)
              </h3>
              <div className="flex items-center gap-4 text-[11px] font-medium text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0B1336]" /> Receipts
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FF5B00]" /> Issues
                </span>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-3 pt-2">
              {monthlySeries.map((pt) => (
                <div key={pt.month} className="flex flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5 border-b border-slate-200 pb-1">
                    <div
                      title={`Receipts: ${formatGhsCurrency(pt.receiptsValueGhs)}`}
                      className="w-5 rounded-t bg-[#0B1336]"
                      style={{ height: `${Math.max(8, Math.round((pt.receiptsValueGhs / maxMovementBar) * 100))}%` }}
                    />
                    <div
                      title={`Issues: ${formatGhsCurrency(pt.issuesValueGhs)}`}
                      className="w-5 rounded-t bg-[#FF5B00]"
                      style={{ height: `${Math.max(8, Math.round((pt.issuesValueGhs / maxMovementBar) * 100))}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#64748B]">{pt.month}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Document #</th>
                    <th className="px-4 py-3">Movement Type</th>
                    <th className="px-4 py-3">SKU / Item</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3 text-right">Qty Delta</th>
                    <th className="px-4 py-3 text-right">Value (GHS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movementRows.map((mv) => (
                    <tr key={mv.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-mono text-[#64748B]">{formatShortDate(mv.date)}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0B1336]">{mv.ref}</td>
                      <td className="px-4 py-2.5">
                        <InventoryStatusBadge status={mv.qtyDelta > 0 ? 'Approved' : 'Dispatched'} />
                        <span className="ml-2 text-[11px] text-[#64748B]">{mv.type}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-mono font-semibold text-[#0F172A]">{mv.sku}</p>
                        <p className="text-[11px] text-[#64748B]">{mv.itemName}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[#64748B]">{mv.warehouseName}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                          mv.qtyDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {mv.qtyDelta > 0 ? `+${mv.qtyDelta}` : mv.qtyDelta} {mv.uomCode}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                        {formatGhsCurrency(mv.valueGhs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Consumption Analysis */}
      {activeSubView === 'report_consumption' && (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">SKU / Description</th>
                  <th className="px-4 py-3">Velocity Class</th>
                  <th className="px-4 py-3 text-right">Monthly Burn Qty</th>
                  <th className="px-4 py-3 text-right">Monthly Spend</th>
                  <th className="px-4 py-3 text-right">Available Now</th>
                  <th className="px-4 py-3 text-right">Est. Months Cover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consumptionRows.map(({ item, monthlySpend, monthsCover }) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => openItemDrawer(item.id)}
                        className="font-mono font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                      >
                        {item.sku}
                      </button>
                      <p className="text-[11px] text-[#64748B]">{item.name}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <InventoryStatusBadge status={item.velocity} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatQty(item.monthlyConsumption)} {item.uomCode}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-[#0B1336]">
                      {formatGhsCurrency(monthlySpend)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatQty(computeAvailableQty(item))} {item.uomCode}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                      <span className={monthsCover < 1 ? 'text-rose-700' : 'text-emerald-700'}>
                        {monthsCover >= 99 ? 'Slow / No Burn' : `${monthsCover} mo`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Inventory Ageing */}
      {activeSubView === 'report_ageing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {ageingBuckets.map((b, idx) => (
              <StorekeeperKpiCard
                key={b.label}
                label={b.label}
                value={formatGhsCurrency(b.value, 0)}
                supporting={`${b.count} SKU${b.count === 1 ? '' : 's'} in bucket`}
                icon={Clock}
                tone={idx === 3 && b.count > 0 ? 'rose' : idx === 2 ? 'amber' : 'navy'}
              />
            ))}
          </div>

          <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="px-4 py-3">SKU / Item</th>
                    <th className="px-4 py-3">Warehouse</th>
                    <th className="px-4 py-3">Last Movement</th>
                    <th className="px-4 py-3 text-right">Days Idle</th>
                    <th className="px-4 py-3">Expiry Status</th>
                    <th className="px-4 py-3 text-right">Capital Tied Up</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...scopedItems]
                    .sort((a, b) => b.ageingDays - a.ageingDays)
                    .map((item) => {
                      const nearExpiry = isApproachingExpiry(item, 90);
                      return (
                        <tr key={item.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => openItemDrawer(item.id)}
                              className="font-mono font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                            >
                              {item.sku}
                            </button>
                            <p className="text-[11px] text-[#64748B]">{item.name}</p>
                          </td>
                          <td className="px-4 py-2.5 text-[#64748B]">{item.warehouseName}</td>
                          <td className="px-4 py-2.5 font-mono text-[#0F172A]">
                            {formatShortDate(item.lastMovementDate)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                            <span className={item.ageingDays >= 90 ? 'text-rose-700' : 'text-[#0F172A]'}>
                              {item.ageingDays} days
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            {item.expiryDate ? (
                              <span
                                className={`font-mono text-[11px] font-semibold ${
                                  nearExpiry ? 'text-rose-700' : 'text-[#64748B]'
                                }`}
                              >
                                {formatShortDate(item.expiryDate)} {nearExpiry ? '(Soon)' : ''}
                              </span>
                            ) : (
                              <span className="text-[#64748B]">Non-expiring</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                            {formatGhsCurrency(computeStockValue(item))}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Reorder Report */}
      {activeSubView === 'report_reorder' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <StorekeeperKpiCard
              label="Items Requiring Reorder"
              value={reorderRows.length}
              supporting="At or below reorder point"
              icon={AlertTriangle}
              tone={reorderRows.length > 0 ? 'rose' : 'emerald'}
            />
            <StorekeeperKpiCard
              label="Total Suggested Units"
              value={formatQty(reorderRows.reduce((s, r) => s + r.suggestedQty, 0))}
              supporting="To restore Max Stock levels"
              icon={RefreshCw}
              tone="navy"
            />
            <StorekeeperKpiCard
              label="Est. Replenishment Budget"
              value={formatGhsCurrency(reorderRows.reduce((s, r) => s + r.estimatedCost, 0))}
              supporting="Based on current WAC"
              icon={Coins}
              tone="orange"
            />
          </div>

          <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="px-4 py-3">SKU / Item</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Available</th>
                    <th className="px-4 py-3 text-right">ROP / Max</th>
                    <th className="px-4 py-3 text-right">Suggested Order</th>
                    <th className="px-4 py-3 text-right">Est. Value</th>
                    <th className="px-4 py-3">Preferred Supplier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reorderRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#64748B]">
                        <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
                        All filtered inventory items are above reorder thresholds.
                      </td>
                    </tr>
                  ) : (
                    reorderRows.map((r) => (
                      <tr key={r.item.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => openItemDrawer(r.item.id)}
                            className="font-mono font-bold text-[#0B1336] hover:text-[#FF5B00] hover:underline"
                          >
                            {r.item.sku}
                          </button>
                          <p className="text-[11px] text-[#64748B]">{r.item.name}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <InventoryStatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-rose-700">
                          {formatQty(r.available)} {r.item.uomCode}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                          {r.item.reorderPoint} / {r.item.maxLevel}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-[#FF5B00]">
                          {formatQty(r.suggestedQty)} {r.item.uomCode}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                          {formatGhsCurrency(r.estimatedCost)}
                        </td>
                        <td className="px-4 py-2.5 text-[#64748B]">
                          {r.item.supplierName} ({r.item.leadTimeDays}d)
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. Stock Reconciliation */}
      {activeSubView === 'report_reconciliation' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <StorekeeperKpiCard
              label="Total Audit Counts Logged"
              value={scopedAdjustments.length}
              supporting="Cycle counts & variance entries"
              icon={ArrowUpDown}
              tone="navy"
            />
            <StorekeeperKpiCard
              label="Pending Authorization"
              value={scopedAdjustments.filter((a) => a.status === 'Pending Approval').length}
              supporting="Awaiting finance controller sign-off"
              icon={AlertTriangle}
              tone="amber"
            />
            <StorekeeperKpiCard
              label="Net Variance Value"
              value={formatGhsCurrency(scopedAdjustments.reduce((s, a) => s + a.valueImpact, 0))}
              supporting="Combined ledger variance impact"
              icon={Coins}
              tone="orange"
            />
          </div>

          <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="px-4 py-3">Adjustment #</th>
                    <th className="px-4 py-3">SKU / Item</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3 text-right">System</th>
                    <th className="px-4 py-3 text-right">Physical</th>
                    <th className="px-4 py-3 text-right">Variance</th>
                    <th className="px-4 py-3 text-right">Value Impact</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedAdjustments.map((adj) => (
                    <tr key={adj.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0B1336]">{adj.adjustmentNumber}</td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => openItemDrawer(adj.itemId)}
                          className="font-mono font-semibold text-[#0F172A] hover:text-[#FF5B00] hover:underline"
                        >
                          {adj.sku}
                        </button>
                        <p className="text-[11px] text-[#64748B]">{adj.itemName}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[#64748B]">{adj.reason}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{adj.systemQty}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{adj.physicalQty}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                          adj.varianceQty < 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {adj.varianceQty > 0 ? `+${adj.varianceQty}` : adj.varianceQty} {adj.uomCode}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                        {formatGhsCurrency(adj.valueImpact)}
                      </td>
                      <td className="px-4 py-2.5">
                        <InventoryStatusBadge status={adj.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

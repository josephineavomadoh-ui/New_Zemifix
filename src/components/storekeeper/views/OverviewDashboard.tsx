'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Boxes,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Inbox,
  Layers,
  PackageCheck,
  PackageMinus,
  PackageOpen,
  PackageX,
  Plus,
  SlidersHorizontal,
  TrendingDown,
  Truck,
} from 'lucide-react';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import {
  computeAvailableQty,
  computeItemStatus,
  computeStockValue,
  formatDateTime,
  formatGhsCurrency,
  formatQty,
  isApproachingExpiry,
} from '@/src/components/storekeeper/utils';
import { InventoryStatusBadge, StorekeeperKpiCard } from '../shared/StorekeeperUI';

export const OverviewDashboard: React.FC = () => {
  const {
    filteredItems,
    purchaseOrders,
    grns,
    transfers,
    requisitions,
    activities,
    monthlySeries,
    navigateTo,
    setStockLevelStatusFilter,
    openItemDrawer,
    openCreateItemModal,
  } = useStorekeeper();

  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredMoveIdx, setHoveredMoveIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const totalValuation = filteredItems.reduce((sum, item) => sum + computeStockValue(item), 0);
    const totalAvailableUnits = filteredItems.reduce((sum, item) => sum + computeAvailableQty(item), 0);
    const totalOnHandUnits = filteredItems.reduce((sum, item) => sum + item.onHand, 0);

    let healthy = 0;
    let low = 0;
    let critical = 0;
    let outOfStock = 0;

    for (const item of filteredItems) {
      const st = computeItemStatus(item);
      if (st === 'Healthy') healthy += 1;
      else if (st === 'Low Stock') low += 1;
      else if (st === 'Critical') critical += 1;
      else outOfStock += 1;
    }

    const pendingReqs = requisitions.filter((r) =>
      ['Pending', 'Under Review', 'Approved', 'Partially Fulfilled'].includes(r.status)
    ).length;
    const pendingGrns = purchaseOrders.filter((p) => p.status !== 'Fully Received').length;
    const pendingTransfers = transfers.filter((t) =>
      ['Draft', 'Submitted', 'Pending Approval', 'Approved', 'Dispatched', 'Received'].includes(t.status)
    ).length;

    return {
      totalSkus: filteredItems.length,
      totalValuation,
      totalAvailableUnits,
      totalOnHandUnits,
      healthy,
      low,
      critical,
      outOfStock,
      pendingReqs,
      pendingGrns,
      pendingTransfers,
    };
  }, [filteredItems, requisitions, purchaseOrders, transfers]);

  const categoryConsumption = useMemo(() => {
    const map = new Map<string, { name: string; value: number; units: number }>();
    for (const item of filteredItems) {
      const curr = map.get(item.categoryName) ?? { name: item.categoryName, value: 0, units: 0 };
      curr.value += item.monthlyConsumption * item.unitCostWac;
      curr.units += item.monthlyConsumption;
      map.set(item.categoryName, curr);
    }
    const list = Array.from(map.values()).sort((a, b) => b.value - a.value);
    const maxVal = Math.max(...list.map((l) => l.value), 1);
    return { list, maxVal };
  }, [filteredItems]);

  const velocityItems = useMemo(() => {
    const fast = [...filteredItems]
      .sort((a, b) => b.monthlyConsumption - a.monthlyConsumption)
      .slice(0, 4);
    const slow = [...filteredItems]
      .filter((i) => i.velocity === 'Slow' || i.velocity === 'Non-Moving')
      .sort((a, b) => b.ageingDays - a.ageingDays)
      .slice(0, 4);
    return { fast, slow };
  }, [filteredItems]);

  const operationalAlerts = useMemo(() => {
    const lowOrBelow = filteredItems.filter((i) => {
      const s = computeItemStatus(i);
      return s === 'Low Stock' || s === 'Critical';
    });
    const outItems = filteredItems.filter((i) => computeItemStatus(i) === 'Out of Stock');
    const expiringItems = filteredItems.filter((i) => isApproachingExpiry(i, 60));
    const discrepancyGrns = grns.filter((g) => g.hasDiscrepancy);
    const unfulfilledReqs = requisitions.filter((r) =>
      ['Pending', 'Under Review', 'Approved', 'Partially Fulfilled'].includes(r.status)
    );
    const pendingTransferConfirmations = transfers.filter(
      (t) => t.status === 'Dispatched' || t.status === 'Pending Approval'
    );

    return [
      {
        id: 'al-out',
        title: `${outItems.length} Out-of-Stock Item${outItems.length === 1 ? '' : 's'}`,
        detail: outItems.map((i) => i.sku).join(', ') || 'No out-of-stock SKUs',
        severity: outItems.length > 0 ? 'critical' : 'ok',
        actionLabel: 'View Stockouts',
        onAction: () => {
          setStockLevelStatusFilter('Out of Stock');
          navigateTo('stock_management', 'stock_levels');
        },
      },
      {
        id: 'al-low',
        title: `${lowOrBelow.length} Items Below Reorder Point`,
        detail: lowOrBelow.slice(0, 3).map((i) => i.sku).join(', ') || 'All items above ROP',
        severity: lowOrBelow.length > 0 ? 'warning' : 'ok',
        actionLabel: 'Review Levels',
        onAction: () => {
          setStockLevelStatusFilter('Low Stock');
          navigateTo('stock_management', 'stock_levels');
        },
      },
      {
        id: 'al-exp',
        title: `${expiringItems.length} Batch Expiry Within 60 Days`,
        detail: expiringItems.map((i) => `${i.sku} (${i.expiryDate})`).join(', ') || 'No near-expiry batches',
        severity: expiringItems.length > 0 ? 'warning' : 'ok',
        actionLabel: 'Ageing Report',
        onAction: () => navigateTo('reports_analytics', 'report_ageing'),
      },
      {
        id: 'al-disc',
        title: `${discrepancyGrns.length} Receiving Discrepanc${discrepancyGrns.length === 1 ? 'y' : 'ies'}`,
        detail: discrepancyGrns.map((g) => `${g.grnNumber} (${g.poNumber})`).join(', ') || 'All receipts clean',
        severity: discrepancyGrns.length > 0 ? 'critical' : 'ok',
        actionLabel: 'Inspect GRNs',
        onAction: () => navigateTo('goods_receiving', 'receiving_discrepancies'),
      },
      {
        id: 'al-req',
        title: `${unfulfilledReqs.length} Open Requisitions Awaiting Action`,
        detail: unfulfilledReqs.slice(0, 2).map((r) => `${r.reqNumber} (${r.requestedBy})`).join(', ') || 'Inbox clear',
        severity: unfulfilledReqs.length > 0 ? 'warning' : 'ok',
        actionLabel: 'Open Inbox',
        onAction: () => navigateTo('requisitions', 'requisition_inbox'),
      },
      {
        id: 'al-trf',
        title: `${pendingTransferConfirmations.length} Pending Transfer Confirmations`,
        detail: pendingTransferConfirmations.map((t) => `${t.transferNumber} (${t.status})`).join(', ') || 'No pending transfers',
        severity: pendingTransferConfirmations.length > 0 ? 'info' : 'ok',
        actionLabel: 'Track Transfers',
        onAction: () => navigateTo('stock_transfers', 'pending_transfers'),
      },
    ];
  }, [filteredItems, grns, requisitions, transfers, navigateTo, setStockLevelStatusFilter]);

  const totalHealth = Math.max(1, metrics.totalSkus);
  const healthSegments = [
    {
      label: 'Healthy Stock',
      count: metrics.healthy,
      pct: Math.round((metrics.healthy / totalHealth) * 100),
      barColor: 'bg-emerald-600',
      badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      filterVal: 'Healthy',
    },
    {
      label: 'Low Stock',
      count: metrics.low,
      pct: Math.round((metrics.low / totalHealth) * 100),
      barColor: 'bg-amber-500',
      badgeColor: 'text-amber-800 bg-amber-50 border-amber-200',
      filterVal: 'Low Stock',
    },
    {
      label: 'Critical Stock',
      count: metrics.critical,
      pct: Math.round((metrics.critical / totalHealth) * 100),
      barColor: 'bg-[#FF5B00]',
      badgeColor: 'text-[#D94D00] bg-orange-50 border-orange-200',
      filterVal: 'Critical',
    },
    {
      label: 'Out of Stock',
      count: metrics.outOfStock,
      pct: Math.round((metrics.outOfStock / totalHealth) * 100),
      barColor: 'bg-rose-600',
      badgeColor: 'text-rose-800 bg-rose-50 border-rose-200',
      filterVal: 'Out of Stock',
    },
  ];

  const valMin = Math.min(...monthlySeries.map((d) => d.valuationGhs)) * 0.9;
  const valMax = Math.max(...monthlySeries.map((d) => d.valuationGhs)) * 1.05;
  const valRange = Math.max(1, valMax - valMin);
  const valPts = monthlySeries.map((d, idx) => {
    const x = 18 + (idx / Math.max(1, monthlySeries.length - 1)) * 284;
    const y = 104 - ((d.valuationGhs - valMin) / valRange) * 82;
    return { x, y, ...d };
  });
  const linePath = valPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaPath = `${linePath} L${valPts[valPts.length - 1].x},112 L${valPts[0].x},112 Z`;

  const maxMove = Math.max(...monthlySeries.flatMap((m) => [m.receiptsValueGhs, m.issuesValueGhs]), 1);

  return (
    <div className="space-y-5">
      {/* Quick Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <span className="font-semibold text-[#0B1336]">Daily Warehouse Operations:</span>
          <span>Execute receiving, work-order issues, inter-store transfers, and cycle count reconciliations.</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateItemModal}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5 text-[#0B1336]" />
            New SKU
          </button>
          <button
            type="button"
            onClick={() => navigateTo('goods_receiving', 'po_receiving')}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
            Receive Goods
          </button>
          <button
            type="button"
            onClick={() => navigateTo('stock_transfers', 'new_transfer')}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-blue-600" />
            Transfer Stock
          </button>
          <button
            type="button"
            onClick={() => navigateTo('stock_adjustments', 'new_adjustment')}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
            Adjust Stock
          </button>
          <button
            type="button"
            onClick={() => navigateTo('stock_issues', 'issue_stock')}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#FF5B00] px-3.5 text-xs font-bold text-white hover:bg-[#F95700]"
          >
            <PackageMinus className="h-3.5 w-3.5" />
            Issue Stock
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <section aria-label="Inventory Key Performance Indicators" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StorekeeperKpiCard
          label="Total Inventory Items"
          value={metrics.totalSkus}
          supporting={`${formatQty(metrics.totalOnHandUnits)} total physical units`}
          trend="+4.2%"
          trendPositive
          icon={Boxes}
          tone="navy"
          onClick={() => navigateTo('stock_management', 'product_catalogue')}
        />
        <StorekeeperKpiCard
          label="Total Stock Valuation"
          value={formatGhsCurrency(metrics.totalValuation, 0)}
          supporting="Weighted Average Cost (WAC)"
          trend="+7.4%"
          trendPositive
          icon={Coins}
          tone="emerald"
          onClick={() => navigateTo('reports_analytics', 'report_valuation')}
        />
        <StorekeeperKpiCard
          label="Available Stock"
          value={formatQty(metrics.totalAvailableUnits)}
          supporting="Unreserved units ready for issue"
          icon={PackageOpen}
          tone="navy"
          onClick={() => {
            setStockLevelStatusFilter('all');
            navigateTo('stock_management', 'stock_levels');
          }}
        />
        <StorekeeperKpiCard
          label="Low Stock Items"
          value={metrics.low + metrics.critical}
          supporting={`${metrics.critical} critical below minimum`}
          trend={metrics.critical > 0 ? `${metrics.critical} critical` : 'Monitored'}
          trendPositive={metrics.critical === 0}
          icon={TrendingDown}
          tone="amber"
          onClick={() => {
            setStockLevelStatusFilter('Low Stock');
            navigateTo('stock_management', 'stock_levels');
          }}
        />
        <StorekeeperKpiCard
          label="Out-of-Stock Items"
          value={metrics.outOfStock}
          supporting="Zero available quantity"
          trend={metrics.outOfStock > 0 ? 'Action needed' : 'Healthy'}
          trendPositive={metrics.outOfStock === 0}
          icon={PackageX}
          tone="rose"
          onClick={() => {
            setStockLevelStatusFilter('Out of Stock');
            navigateTo('stock_management', 'stock_levels');
          }}
        />
        <StorekeeperKpiCard
          label="Pending Requisitions"
          value={metrics.pendingReqs}
          supporting="Work order & crew requests"
          icon={Inbox}
          tone="orange"
          onClick={() => navigateTo('requisitions', 'requisition_inbox')}
        />
        <StorekeeperKpiCard
          label="Pending Goods Receipts"
          value={metrics.pendingGrns}
          supporting="Approved & partial PO deliveries"
          icon={Truck}
          tone="navy"
          onClick={() => navigateTo('goods_receiving', 'expected_deliveries')}
        />
        <StorekeeperKpiCard
          label="Pending Stock Transfers"
          value={metrics.pendingTransfers}
          supporting="Awaiting approval or dispatch"
          icon={ArrowRightLeft}
          tone="navy"
          onClick={() => navigateTo('stock_transfers', 'pending_transfers')}
        />
      </section>

      {/* Inventory Health Breakdown */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0B1336]">Inventory Stock Health Breakdown</h2>
            <p className="text-xs text-[#64748B]">
              Real-time SKU health distribution across healthy buffers, reorder thresholds, critical stock, and stockouts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStockLevelStatusFilter('all');
              navigateTo('stock_management', 'stock_levels');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:underline"
          >
            Inspect Stock Levels <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 flex h-3 w-full overflow-hidden rounded-md bg-[#F1F5F9]">
          {healthSegments.map((seg) => (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.count} SKUs (${seg.pct}%)`}
              className={`${seg.barColor} transition-all`}
              style={{ width: `${(seg.count / totalHealth) * 100}%` }}
            />
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {healthSegments.map((seg) => (
            <button
              key={seg.label}
              type="button"
              onClick={() => {
                setStockLevelStatusFilter(seg.filterVal);
                navigateTo('stock_management', 'stock_levels');
              }}
              className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left hover:border-[#0B1336]/30 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-sm ${seg.barColor}`} />
                  <span className="text-xs font-semibold text-[#0F172A]">{seg.label}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">{seg.pct}% of catalogue</p>
              </div>
              <span className={`rounded border px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${seg.badgeColor}`}>
                {seg.count}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Inventory Analytics (4 panels) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Valuation Trend */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Inventory Valuation Trend</h3>
              <p className="text-xs text-[#64748B]">6-month Weighted Average Cost (GHS) trajectory</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-sm font-bold tabular-nums text-[#0B1336]">
                {hoveredMonthIdx !== null
                  ? formatGhsCurrency(monthlySeries[hoveredMonthIdx].valuationGhs, 0)
                  : formatGhsCurrency(monthlySeries[monthlySeries.length - 1].valuationGhs, 0)}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {hoveredMonthIdx !== null ? `${monthlySeries[hoveredMonthIdx].month} 2026` : 'Current Period'}
              </p>
            </div>
          </div>

          <div className="mt-4 h-44 w-full">
            <svg viewBox="0 0 320 128" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="skValGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0B1336" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0B1336" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {[25, 55, 85, 112].map((y) => (
                <line key={y} x1="12" y1={y} x2="308" y2={y} stroke="#E2E8F0" strokeDasharray="2 2" />
              ))}
              <path d={areaPath} fill="url(#skValGrad)" />
              <path d={linePath} fill="none" stroke="#0B1336" strokeWidth="2" />
              {valPts.map((pt, idx) => (
                <g
                  key={pt.month}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredMonthIdx === idx ? 5 : 3.5}
                    fill={hoveredMonthIdx === idx ? '#FF5B00' : '#0B1336'}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text x={pt.x} y="124" textAnchor="middle" className="fill-[#64748B] text-[9px] font-medium">
                    {pt.month}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </section>

        {/* Stock Movement Trend */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Stock Movement Trend (Receipts vs. Issues)</h3>
              <p className="text-xs text-[#64748B]">Monthly inbound GRN value vs. outbound maintenance issue value</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#0B1336]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0B1336]" /> Receipts
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#FF5B00]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#FF5B00]" /> Issues
              </span>
            </div>
          </div>

          <div className="mt-4 flex h-36 items-end justify-between gap-3 border-b border-[#E2E8F0] px-2 pb-1">
            {monthlySeries.map((m, idx) => (
              <div
                key={m.month}
                onMouseEnter={() => setHoveredMoveIdx(idx)}
                onMouseLeave={() => setHoveredMoveIdx(null)}
                className="relative flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              >
                {hoveredMoveIdx === idx && (
                  <div className="absolute -top-2 z-10 whitespace-nowrap rounded border border-[#E2E8F0] bg-[#0B1336] px-2 py-1 text-[10px] text-white shadow-md">
                    In: {formatGhsCurrency(m.receiptsValueGhs, 0)} · Out: {formatGhsCurrency(m.issuesValueGhs, 0)}
                  </div>
                )}
                <div className="flex h-28 w-full items-end justify-center gap-1">
                  <div
                    className="w-3.5 rounded-t bg-[#0B1336] transition-opacity hover:opacity-85"
                    style={{ height: `${Math.max(8, (m.receiptsValueGhs / maxMove) * 100)}%` }}
                  />
                  <div
                    className="w-3.5 rounded-t bg-[#FF5B00] transition-opacity hover:opacity-85"
                    style={{ height: `${Math.max(8, (m.issuesValueGhs / maxMove) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-[#64748B]">{m.month}</span>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-[#64748B]">
            November inbound receipts ({formatGhsCurrency(92400, 0)}) exceeded issues ({formatGhsCurrency(69800, 0)}), strengthening central safety stock.
          </p>
        </section>

        {/* Consumption by Category */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Monthly Stock Consumption by Category</h3>
              <p className="text-xs text-[#64748B]">Estimated monthly material draw value (GHS)</p>
            </div>
            <Layers className="h-4 w-4 text-[#64748B]" />
          </div>
          <div className="mt-4 space-y-3">
            {categoryConsumption.list.map((cat) => (
              <div key={cat.name}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#0F172A]">{cat.name}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#0B1336]">
                    {formatGhsCurrency(cat.value, 0)} <span className="text-[#64748B] font-normal">({cat.units} u)</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-[#F1F5F9]">
                  <div
                    className="h-full rounded bg-[#0B1336]"
                    style={{ width: `${Math.max(4, (cat.value / categoryConsumption.maxVal) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Top Issued & Velocity Comparison */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Fast-Moving vs. Slow-Moving Stock</h3>
              <p className="text-xs text-[#64748B]">Top consumed spares vs. aged / low-turnover stock</p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('reports_analytics', 'report_consumption')}
              className="text-xs font-semibold text-[#FF5B00] hover:underline"
            >
              Full Analysis
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Top Issued / Fast-Moving
              </p>
              <div className="divide-y divide-slate-100 rounded-md border border-[#E2E8F0]">
                {velocityItems.fast.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openItemDrawer(item.id)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono font-bold text-[#0B1336]">{item.sku}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{item.name}</p>
                    </div>
                    <span className="ml-2 shrink-0 font-mono text-[11px] font-bold text-emerald-700">
                      {item.monthlyConsumption}/mo
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Slow / Non-Moving Ageing
              </p>
              <div className="divide-y divide-slate-100 rounded-md border border-[#E2E8F0]">
                {velocityItems.slow.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openItemDrawer(item.id)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono font-bold text-[#0B1336]">{item.sku}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{item.name}</p>
                    </div>
                    <span className="ml-2 shrink-0 font-mono text-[11px] font-bold text-amber-700">
                      {item.ageingDays}d
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Operational Alerts + Recent Activities */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Operational Alerts (5 cols) */}
        <section className="xl:col-span-5 rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Operational Alerts</h3>
              <p className="text-xs text-[#64748B]">Exceptions requiring immediate storekeeper review</p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {operationalAlerts.map((al) => (
              <div key={al.id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0">
                <div className="flex items-start gap-2.5 min-w-0">
                  {al.severity === 'critical' ? (
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  ) : al.severity === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : al.severity === 'info' ? (
                    <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F172A]">{al.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">{al.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={al.onAction}
                  className="shrink-0 whitespace-nowrap rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0B1336] hover:border-[#FF5B00] hover:text-[#FF5B00]"
                >
                  {al.actionLabel}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Activities (7 cols) */}
        <section className="xl:col-span-7 rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Recent Storekeeper Activities</h3>
              <p className="text-xs text-[#64748B]">Chronological warehouse movement and control log</p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('reports_analytics', 'report_movement')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:underline"
            >
              Movement Ledger <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {activities.slice(0, 6).map((act) => (
              <div key={act.id} className="flex items-start justify-between gap-3 px-5 py-3 text-xs hover:bg-[#F8FAFC]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <InventoryStatusBadge status={act.type} />
                    <span className="font-mono font-bold text-[#0B1336]">{act.reference}</span>
                    <span className="text-[11px] text-[#64748B]">· {act.warehouseName}</span>
                  </div>
                  <p className="mt-1 text-[#0F172A]">{act.summary}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium text-[#0F172A]">{act.actor}</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                    <Clock className="h-3 w-3" />
                    {formatDateTime(act.timestamp)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  PackageCheck,
  Printer,
  Save,
  Truck,
} from 'lucide-react';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import {
  downloadCsv,
  formatDateTime,
  formatGhsCurrency,
  formatQty,
  formatShortDate,
} from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  SectionPageHeader,
  StorekeeperKpiCard,
} from '../shared/StorekeeperUI';

interface LineDraftState {
  receivedNowQty: string;
  damagedQty: string;
  batchNumber: string;
  expiryDate: string;
}

export const GoodsReceivingView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    purchaseOrders,
    grns,
    preselectedPoId,
    setPreselectedPoId,
    submitGoodsReceipt,
    approveDraftGrn,
    openPrintDocument,
  } = useStorekeeper();

  const openPos = useMemo(
    () => purchaseOrders.filter((p) => p.status !== 'Fully Received'),
    [purchaseOrders]
  );

  const selectedPo = useMemo(
    () => openPos.find((p) => p.id === preselectedPoId) ?? openPos[0] ?? purchaseOrders[0],
    [openPos, preselectedPoId, purchaseOrders]
  );

  const [deliveryRef, setDeliveryRef] = useState('');
  const [notes, setNotes] = useState('');
  const [lineInputs, setLineInputs] = useState<Record<string, LineDraftState>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!selectedPo) return;
    const init: Record<string, LineDraftState> = {};
    for (const line of selectedPo.lines) {
      const outstanding = Math.max(0, line.orderedQty - line.receivedQty);
      init[line.id] = {
        receivedNowQty: String(outstanding),
        damagedQty: '0',
        batchNumber: '',
        expiryDate: '',
      };
    }
    setLineInputs(init);
    setDeliveryRef('');
    setNotes('');
    setFormError(null);
  }, [selectedPo?.id]);

  const receivingMetrics = useMemo(() => {
    const expectedDeliveries = purchaseOrders.filter((p) => p.status === 'Approved' || p.status === 'Delayed').length;
    const partialReceipts = purchaseOrders.filter((p) => p.status === 'Partially Received').length;
    const draftReceipts = grns.filter((g) => g.status === 'Draft').length;
    const discrepancies = grns.filter((g) => g.hasDiscrepancy).length;
    const receivedToday = grns.filter((g) => g.receivedAt.startsWith('2026-11-24') || g.receivedAt.startsWith(new Date().toISOString().slice(0, 10))).length;
    return { expectedDeliveries, partialReceipts, draftReceipts, discrepancies, receivedToday };
  }, [purchaseOrders, grns]);

  const discrepancySummary = useMemo(() => {
    if (!selectedPo) return { damagedTotal: 0, shortTotal: 0 };
    let damagedTotal = 0;
    let shortTotal = 0;
    for (const line of selectedPo.lines) {
      const inp = lineInputs[line.id];
      if (!inp) continue;
      const rec = Number(inp.receivedNowQty) || 0;
      const dmg = Number(inp.damagedQty) || 0;
      const outstanding = Math.max(0, line.orderedQty - line.receivedQty);
      damagedTotal += dmg;
      if (rec + dmg < outstanding) {
        shortTotal += outstanding - (rec + dmg);
      }
    }
    return { damagedTotal, shortTotal };
  }, [selectedPo, lineInputs]);

  const handleSubmitGrn = (mode: 'draft' | 'submit') => {
    if (!selectedPo) return;
    setFormError(null);
    const res = submitGoodsReceipt({
      poId: selectedPo.id,
      deliveryReference: deliveryRef,
      notes,
      mode,
      lines: selectedPo.lines.map((l) => {
        const inp = lineInputs[l.id] ?? { receivedNowQty: '0', damagedQty: '0', batchNumber: '', expiryDate: '' };
        return {
          poLineId: l.id,
          receivedNowQty: Number(inp.receivedNowQty) || 0,
          damagedQty: Number(inp.damagedQty) || 0,
          batchNumber: inp.batchNumber,
          expiryDate: inp.expiryDate,
        };
      }),
    });

    if (!res.ok) {
      setFormError(res.error || 'Unable to process goods receipt.');
      return;
    }

    if (res.grn && mode === 'submit') {
      openPrintDocument({ kind: 'grn', grn: res.grn });
    }
  };

  const filteredGrns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grns.filter((g) => {
      if (activeSubView === 'receiving_discrepancies' && !g.hasDiscrepancy) return false;
      if (!q) return true;
      return (
        g.grnNumber.toLowerCase().includes(q) ||
        g.poNumber.toLowerCase().includes(q) ||
        g.supplierName.toLowerCase().includes(q)
      );
    });
  }, [grns, search, activeSubView]);

  const filteredExpectedPos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseOrders.filter((p) => {
      if (p.status === 'Fully Received') return false;
      if (!q) return true;
      return p.poNumber.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q);
    });
  }, [purchaseOrders, search]);

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Goods Receiving & Inspection"
        subtitle="Verify inbound supplier deliveries against approved Purchase Orders, log discrepancies, and post Goods Received Notes."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateTo('goods_receiving', 'expected_deliveries')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'expected_deliveries'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Expected Deliveries
            </button>
            <button
              type="button"
              onClick={() => navigateTo('goods_receiving', 'po_receiving')}
              className={`h-8 rounded-md px-3 text-xs font-bold ${
                activeSubView === 'po_receiving'
                  ? 'bg-[#FF5B00] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Receive PO Goods
            </button>
            <button
              type="button"
              onClick={() => navigateTo('goods_receiving', 'goods_received_notes')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'goods_received_notes' || activeSubView === 'receiving_history'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              GRN Register
            </button>
          </div>
        }
      />

      {/* Receiving KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StorekeeperKpiCard
          label="Expected Deliveries"
          value={receivingMetrics.expectedDeliveries}
          supporting="Approved / delayed POs"
          icon={Truck}
          tone="navy"
          onClick={() => navigateTo('goods_receiving', 'expected_deliveries')}
        />
        <StorekeeperKpiCard
          label="Received Today"
          value={receivingMetrics.receivedToday}
          supporting="GRNs logged today"
          icon={PackageCheck}
          tone="emerald"
        />
        <StorekeeperKpiCard
          label="Pending Draft GRNs"
          value={receivingMetrics.draftReceipts}
          supporting="Not yet available stock"
          icon={ClipboardCheck}
          tone="amber"
          onClick={() => navigateTo('goods_receiving', 'goods_received_notes')}
        />
        <StorekeeperKpiCard
          label="Partial Receipts"
          value={receivingMetrics.partialReceipts}
          supporting="Open PO balance remaining"
          icon={FileCheck2}
          tone="orange"
        />
        <StorekeeperKpiCard
          label="Discrepancies"
          value={receivingMetrics.discrepancies}
          supporting="Damaged or short deliveries"
          icon={AlertTriangle}
          tone="rose"
          onClick={() => navigateTo('goods_receiving', 'receiving_discrepancies')}
        />
      </div>

      {/* PO RECEIVING WORKFLOW */}
      {activeSubView === 'po_receiving' && selectedPo && (
        <section className="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Receive Goods Against Approved Purchase Order</h3>
              <p className="text-xs text-[#64748B]">
                Draft receipts are held for inspection and do NOT increment available stock until submitted.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-[#0F172A]">Select Approved PO:</label>
              <select
                value={selectedPo.id}
                onChange={(e) => setPreselectedPoId(e.target.value)}
                className="h-9 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0B1336] focus:border-[#FF5B00] focus:outline-none"
              >
                {openPos.length === 0 ? (
                  <option value={selectedPo.id}>{selectedPo.poNumber} (All POs Received)</option>
                ) : (
                  openPos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.poNumber} — {p.supplierName} ({p.status})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {formError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-4 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">Supplier</span>
                <p className="mt-0.5 font-semibold text-[#0F172A]">{selectedPo.supplierName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">Receiving Store</span>
                <p className="mt-0.5 font-semibold text-[#0F172A]">{selectedPo.warehouseName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">Expected Date</span>
                <p className="mt-0.5 font-mono text-[#0F172A]">{formatShortDate(selectedPo.expectedDate)}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">PO Status</span>
                <div className="mt-0.5">
                  <InventoryStatusBadge status={selectedPo.status} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Waybill / Delivery Note Reference</label>
                <input
                  type="text"
                  value={deliveryRef}
                  onChange={(e) => setDeliveryRef(e.target.value)}
                  placeholder="e.g. WB-TRN-2026-884"
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs font-mono focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Inspection &amp; Dock Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Condition of packaging, seal integrity, short-shipped reason…"
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="px-3 py-2.5">SKU / Part Description</th>
                    <th className="px-3 py-2.5 text-right">Ordered</th>
                    <th className="px-3 py-2.5 text-right">Prev. Recv</th>
                    <th className="px-3 py-2.5 text-right">Outstanding</th>
                    <th className="px-3 py-2.5 text-right">Accept Qty</th>
                    <th className="px-3 py-2.5 text-right">Damaged / Missing</th>
                    <th className="px-3 py-2.5">Batch / Serial #</th>
                    <th className="px-3 py-2.5">Expiry Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedPo.lines.map((line) => {
                    const outstanding = Math.max(0, line.orderedQty - line.receivedQty);
                    const state = lineInputs[line.id] ?? {
                      receivedNowQty: String(outstanding),
                      damagedQty: '0',
                      batchNumber: '',
                      expiryDate: '',
                    };
                    return (
                      <tr key={line.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-3">
                          <p className="font-mono font-bold text-[#0B1336]">{line.sku}</p>
                          <p className="max-w-[200px] truncate text-[#64748B]">{line.itemName}</p>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">{line.orderedQty}</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-[#64748B]">{line.receivedQty}</td>
                        <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-[#0B1336]">
                          {outstanding} {line.uomCode}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            min="0"
                            max={outstanding}
                            disabled={outstanding === 0}
                            value={state.receivedNowQty}
                            onChange={(e) =>
                              setLineInputs((prev) => ({
                                ...prev,
                                [line.id]: { ...state, receivedNowQty: e.target.value },
                              }))
                            }
                            className="h-8 w-20 rounded border border-[#E2E8F0] px-2 text-right font-mono text-xs font-bold text-emerald-700 focus:border-[#FF5B00] focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            min="0"
                            max={outstanding}
                            disabled={outstanding === 0}
                            value={state.damagedQty}
                            onChange={(e) =>
                              setLineInputs((prev) => ({
                                ...prev,
                                [line.id]: { ...state, damagedQty: e.target.value },
                              }))
                            }
                            className="h-8 w-20 rounded border border-[#E2E8F0] px-2 text-right font-mono text-xs font-bold text-rose-700 focus:border-[#FF5B00] focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="text"
                            value={state.batchNumber}
                            onChange={(e) =>
                              setLineInputs((prev) => ({
                                ...prev,
                                [line.id]: { ...state, batchNumber: e.target.value },
                              }))
                            }
                            placeholder="Batch / Serial"
                            className="h-8 w-28 rounded border border-[#E2E8F0] px-2 font-mono text-xs focus:border-[#FF5B00] focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="date"
                            value={state.expiryDate}
                            onChange={(e) =>
                              setLineInputs((prev) => ({
                                ...prev,
                                [line.id]: { ...state, expiryDate: e.target.value },
                              }))
                            }
                            className="h-8 rounded border border-[#E2E8F0] px-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {(discrepancySummary.damagedTotal > 0 || discrepancySummary.shortTotal > 0) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Discrepancy Summary Detected</p>
                  <p className="mt-0.5">
                    {discrepancySummary.damagedTotal} unit(s) marked damaged/rejected · {discrepancySummary.shortTotal} unit(s) remaining backordered/short-shipped. Submitting will flag this GRN for supplier follow-up.
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={() => handleSubmitGrn('draft')}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <Save className="h-3.5 w-3.5 text-[#64748B]" />
                Save Draft (Hold Stock)
              </button>
              <button
                type="button"
                onClick={() => handleSubmitGrn('submit')}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-bold text-white hover:bg-[#F95700]"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                Submit Receipt &amp; Print GRN
              </button>
            </div>
          </div>
        </section>
      )}

      {/* EXPECTED DELIVERIES */}
      {activeSubView === 'expected_deliveries' && (
        <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search expected PO # or supplier…"
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">PO Number</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Destination Store</th>
                  <th className="px-4 py-3">Expected Date</th>
                  <th className="px-4 py-3 text-right">Line Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpectedPos.map((po) => {
                  const totalOrd = po.lines.reduce((s, l) => s + l.orderedQty, 0);
                  const totalRec = po.lines.reduce((s, l) => s + l.receivedQty, 0);
                  return (
                    <tr key={po.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">{po.poNumber}</td>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">{po.supplierName}</td>
                      <td className="px-4 py-3 text-[#64748B]">{po.warehouseName}</td>
                      <td className="px-4 py-3 font-mono text-[#0F172A]">{formatShortDate(po.expectedDate)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {totalRec} / {totalOrd} units
                      </td>
                      <td className="px-4 py-3">
                        <InventoryStatusBadge status={po.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setPreselectedPoId(po.id);
                            navigateTo('goods_receiving', 'po_receiving');
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded bg-[#FF5B00] px-2.5 text-[11px] font-bold text-white hover:bg-[#F95700]"
                        >
                          Receive Stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* GRN REGISTER / RECEIVING HISTORY / DISCREPANCIES */}
      {(activeSubView === 'goods_received_notes' ||
        activeSubView === 'receiving_history' ||
        activeSubView === 'receiving_discrepancies') && (
        <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search GRN #, PO #, or supplier…"
            onExport={() =>
              downloadCsv(
                `zemifix-grn-register-${new Date().toISOString().slice(0, 10)}.csv`,
                ['GRN #', 'PO #', 'Supplier', 'Warehouse', 'Delivery Ref', 'Received By', 'Date', 'Status'],
                filteredGrns.map((g) => [
                  g.grnNumber,
                  g.poNumber,
                  g.supplierName,
                  g.warehouseName,
                  g.deliveryReference,
                  g.receivedBy,
                  g.receivedAt,
                  g.status,
                ])
              )
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">GRN #</th>
                  <th className="px-4 py-3">PO # &amp; Supplier</th>
                  <th className="px-4 py-3">Warehouse / Delivery Ref</th>
                  <th className="px-4 py-3 text-right">Accepted Qty</th>
                  <th className="px-4 py-3 text-right">Damaged</th>
                  <th className="px-4 py-3 text-right">Receipt Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-[#64748B]">
                      No Goods Received Notes found for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredGrns.map((grn) => {
                    const accepted = grn.lines.reduce((s, l) => s + l.receivedNowQty, 0);
                    const damaged = grn.lines.reduce((s, l) => s + l.damagedQty, 0);
                    const value = grn.lines.reduce((s, l) => s + l.receivedNowQty * l.unitCost, 0);
                    return (
                      <tr key={grn.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <p className="font-mono font-bold text-[#0B1336]">{grn.grnNumber}</p>
                          <p className="text-[11px] text-[#64748B]">{formatDateTime(grn.receivedAt)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[#FF5B00]">{grn.poNumber}</p>
                          <p className="text-[#0F172A]">{grn.supplierName}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[#0F172A]">{grn.warehouseName}</p>
                          <p className="font-mono text-[11px] text-[#64748B]">{grn.deliveryReference}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-emerald-700">
                          {formatQty(accepted)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-rose-700">
                          {formatQty(damaged)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                          {formatGhsCurrency(value)}
                        </td>
                        <td className="px-4 py-3">
                          <InventoryStatusBadge status={grn.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {grn.status === 'Draft' && (
                              <button
                                type="button"
                                onClick={() => approveDraftGrn(grn.id)}
                                className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Post Stock
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openPrintDocument({ kind: 'grn', grn })}
                              className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                            >
                              <Printer className="h-3 w-3 text-[#64748B]" />
                              GRN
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
      )}
    </div>
  );
};

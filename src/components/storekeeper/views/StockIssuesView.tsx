'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, PackageMinus, Printer } from 'lucide-react';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import {
  computeAvailableQty,
  downloadCsv,
  formatDateTime,
  formatGhsCurrency,
  formatQty,
} from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  SectionPageHeader,
} from '../shared/StorekeeperUI';

export const StockIssuesView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    filteredItems,
    warehouses,
    requisitions,
    stockIssues,
    reservations,
    issueStock,
    openPrintDocument,
    preselectedIssuePrefill,
    clearIssuePrefill,
  } = useStorekeeper();

  const [issueType, setIssueType] = useState<'Work Order' | 'Technician' | 'Department' | 'Branch'>('Work Order');
  const [requisitionId, setRequisitionId] = useState('');
  const [workOrderRef, setWorkOrderRef] = useState('WO-2026-4418');
  const [itemId, setItemId] = useState(filteredItems[0]?.id ?? '');
  const [warehouseId, setWarehouseId] = useState(filteredItems[0]?.warehouseId ?? warehouses[0]?.id ?? '');
  const [quantity, setQuantity] = useState('1');
  const [recipientName, setRecipientName] = useState('Kwesi Mensah');
  const [departmentName, setDepartmentName] = useState('Engineering & Maintenance');
  const [notes, setNotes] = useState('');
  const [consumeReservationId, setConsumeReservationId] = useState('');
  const [issueError, setIssueError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!preselectedIssuePrefill) return;
    setIssueType('Work Order');
    if (preselectedIssuePrefill.requisitionId) setRequisitionId(preselectedIssuePrefill.requisitionId);
    if (preselectedIssuePrefill.workOrderRef) setWorkOrderRef(preselectedIssuePrefill.workOrderRef);
    if (preselectedIssuePrefill.itemId) setItemId(preselectedIssuePrefill.itemId);
    if (preselectedIssuePrefill.recipientName) setRecipientName(preselectedIssuePrefill.recipientName);
    if (preselectedIssuePrefill.departmentName) setDepartmentName(preselectedIssuePrefill.departmentName);
    if (preselectedIssuePrefill.quantity) setQuantity(String(preselectedIssuePrefill.quantity));
    clearIssuePrefill();
  }, [preselectedIssuePrefill, clearIssuePrefill]);

  const selectedItem = useMemo(
    () => filteredItems.find((i) => i.id === itemId) ?? filteredItems[0],
    [filteredItems, itemId]
  );

  useEffect(() => {
    if (selectedItem) {
      setWarehouseId(selectedItem.warehouseId);
    }
  }, [selectedItem?.id]);

  const activeReservationsForItem = useMemo(
    () => reservations.filter((r) => r.itemId === selectedItem?.id && r.status === 'Active'),
    [reservations, selectedItem?.id]
  );

  const approvedReqs = useMemo(
    () =>
      requisitions.filter(
        (r) => r.status === 'Approved' || r.status === 'Partially Fulfilled' || r.status === 'Under Review'
      ),
    [requisitions]
  );

  const availableQty = selectedItem ? computeAvailableQty(selectedItem) : 0;
  const linkedRes = activeReservationsForItem.find((r) => r.id === consumeReservationId);
  const effectiveMax = linkedRes ? availableQty + linkedRes.reservedQty : availableQty;
  const requestedQtyNum = Number(quantity) || 0;
  const isOverAvailable = requestedQtyNum > effectiveMax;

  const handleSelectRequisition = (reqId: string) => {
    setRequisitionId(reqId);
    const req = requisitions.find((r) => r.id === reqId);
    if (!req) return;
    setWorkOrderRef(req.workOrderRef || '');
    setRecipientName(req.requestedBy);
    setDepartmentName(req.departmentName);
    const nextLine = req.lines.find((l) => l.requestedQty > l.fulfilledQty) ?? req.lines[0];
    if (nextLine) {
      setItemId(nextLine.itemId);
      setQuantity(String(Math.max(1, nextLine.requestedQty - nextLine.fulfilledQty)));
    }
  };

  const handleIssueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIssueError(null);
    if (!selectedItem) {
      setIssueError('Select an inventory item.');
      return;
    }
    const result = issueStock({
      issueType,
      workOrderRef,
      requisitionId: requisitionId || undefined,
      itemId: selectedItem.id,
      warehouseId,
      quantity: requestedQtyNum,
      recipientName,
      departmentName,
      notes,
      consumeReservationId: consumeReservationId || undefined,
    });
    if (!result.ok) {
      setIssueError(result.error || 'Could not issue stock.');
      return;
    }
    setNotes('');
    setConsumeReservationId('');
    if (result.issue) {
      openPrintDocument({ kind: 'issue', issue: result.issue });
    }
  };

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockIssues.filter((iss) => {
      if (activeSubView === 'work_order_issues' && iss.issueType !== 'Work Order') return false;
      if (activeSubView === 'technician_issues' && iss.issueType !== 'Technician') return false;
      if (!q) return true;
      return (
        iss.issueNumber.toLowerCase().includes(q) ||
        iss.sku.toLowerCase().includes(q) ||
        iss.recipientName.toLowerCase().includes(q) ||
        (iss.workOrderRef || '').toLowerCase().includes(q)
      );
    });
  }, [stockIssues, search, activeSubView]);

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Stock Issuing & Material Vouchers"
        subtitle="Issue spare parts to work orders, field technicians, and branches while enforcing available unreserved stock limits."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateTo('stock_issues', 'issue_stock')}
              className={`h-8 rounded-md px-3 text-xs font-bold ${
                activeSubView === 'issue_stock'
                  ? 'bg-[#FF5B00] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Issue Stock
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_issues', 'work_order_issues')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'work_order_issues'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Work Order Issues
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_issues', 'technician_issues')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'technician_issues'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Technician Issues
            </button>
            <button
              type="button"
              onClick={() => navigateTo('stock_issues', 'issue_history')}
              className={`h-8 rounded-md border px-3 text-xs font-semibold ${
                activeSubView === 'issue_history'
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              Issue History
            </button>
          </div>
        }
      />

      {activeSubView === 'issue_stock' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form
            onSubmit={handleIssueSubmit}
            className="xl:col-span-7 rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-[#0B1336]">Create Stock Issue Voucher</h3>
              <p className="text-xs text-[#64748B]">
                Reserved stock is excluded from general available balances unless linked to an active Work Order reservation.
              </p>
            </div>

            {issueError && (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {issueError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Issue Channel</label>
                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value as typeof issueType)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  <option value="Work Order">Work Order Issue</option>
                  <option value="Technician">Technician Tool / Van Issue</option>
                  <option value="Department">Department Consumption</option>
                  <option value="Branch">Branch Direct Issue</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Link Approved Requisition (Optional)</label>
                <select
                  value={requisitionId}
                  onChange={(e) => handleSelectRequisition(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  <option value="">— Direct Issue (No Requisition) —</option>
                  {approvedReqs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.reqNumber} — {r.requestedBy} ({r.workOrderRef || r.departmentName})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Work Order Reference</label>
                <input
                  type="text"
                  value={workOrderRef}
                  onChange={(e) => setWorkOrderRef(e.target.value)}
                  placeholder="e.g. WO-2026-4418"
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 font-mono text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Select Inventory Item *</label>
                <select
                  value={selectedItem?.id ?? ''}
                  onChange={(e) => {
                    setItemId(e.target.value);
                    setConsumeReservationId('');
                  }}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {filteredItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.sku} — {i.name} (Avail: {computeAvailableQty(i)} {i.uomCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeReservationsForItem.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Consume Active Stock Reservation (Optional)
                </label>
                <select
                  value={consumeReservationId}
                  onChange={(e) => setConsumeReservationId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-amber-200 bg-amber-50/50 px-2.5 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
                >
                  <option value="">Do not consume reservation (issue from general available stock)</option>
                  {activeReservationsForItem.map((res) => (
                    <option key={res.id} value={res.id}>
                      {res.reservationNumber} · {res.workOrderRef} ({res.reservedQty} {res.uomCode} reserved for {res.reservedFor})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Quantity to Issue *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={`mt-1 h-9 w-full rounded-md border px-3 font-mono text-xs font-bold focus:outline-none ${
                    isOverAvailable
                      ? 'border-rose-400 bg-rose-50 text-rose-800'
                      : 'border-[#E2E8F0] focus:border-[#FF5B00]'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Recipient / Technician *</label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">Department / Team *</label>
                <input
                  type="text"
                  required
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>

            {isOverAvailable && (
              <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  <strong>Insufficient Available Stock:</strong> Requested {requestedQtyNum} {selectedItem?.uomCode} exceeds permitted available balance ({effectiveMax} {selectedItem?.uomCode}). Reduce quantity or create a requisition/PO.
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Issue Remarks</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Work order task note, equipment tag, or technician sign-off details…"
                className="mt-1 w-full rounded-md border border-[#E2E8F0] p-2.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
              <button
                type="submit"
                disabled={isOverAvailable || requestedQtyNum <= 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-bold text-white hover:bg-[#F95700] disabled:opacity-50"
              >
                <PackageMinus className="h-3.5 w-3.5" />
                Issue Stock &amp; Print Voucher
              </button>
            </div>
          </form>

          {/* Live Stock Balance Verification Card */}
          <div className="xl:col-span-5 space-y-4">
            {selectedItem && (
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#FF5B00]">{selectedItem.sku}</span>
                    <h4 className="text-sm font-bold text-[#0B1336]">{selectedItem.name}</h4>
                    <p className="text-xs text-[#64748B]">
                      {selectedItem.warehouseName} · Bin <strong className="font-mono">{selectedItem.binLocation}</strong>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">On Hand</span>
                    <p className="mt-1 font-mono text-base font-bold text-[#0F172A]">{formatQty(selectedItem.onHand)}</p>
                  </div>
                  <div className="rounded border border-[#E2E8F0] bg-amber-50/40 p-3">
                    <span className="text-[10px] font-bold uppercase text-amber-800">Reserved</span>
                    <p className="mt-1 font-mono text-base font-bold text-amber-700">{formatQty(selectedItem.reserved)}</p>
                  </div>
                  <div className="rounded border border-[#E2E8F0] bg-emerald-50/40 p-3">
                    <span className="text-[10px] font-bold uppercase text-emerald-800">Available</span>
                    <p className="mt-1 font-mono text-base font-bold text-emerald-700">{formatQty(availableQty)}</p>
                  </div>
                </div>

                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Unit Cost (WAC)</span>
                    <span className="font-mono font-semibold">{formatGhsCurrency(selectedItem.unitCostWac)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Estimated Issue Value</span>
                    <span className="font-mono font-bold text-[#0B1336]">
                      {formatGhsCurrency(requestedQtyNum * selectedItem.unitCostWac)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Projected Balance After Issue</span>
                    <span className="font-mono font-semibold">
                      {Math.max(0, selectedItem.onHand - requestedQtyNum)} {selectedItem.uomCode}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ISSUE HISTORY TABLE */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search Issue #, SKU, technician, or WO #…"
          onExport={() =>
            downloadCsv(
              `zemifix-stock-issues-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Issue #', 'Channel', 'WO #', 'SKU', 'Item', 'Qty', 'Total Cost (GHS)', 'Recipient', 'Department', 'Issued At'],
              filteredIssues.map((i) => [
                i.issueNumber,
                i.issueType,
                i.workOrderRef || '',
                i.sku,
                i.itemName,
                `${i.quantity} ${i.uomCode}`,
                i.totalCost,
                i.recipientName,
                i.departmentName,
                i.issuedAt,
              ])
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3">Issue Voucher</th>
                <th className="px-4 py-3">Channel / WO #</th>
                <th className="px-4 py-3">SKU / Item</th>
                <th className="px-4 py-3">Recipient &amp; Dept</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Value (GHS)</th>
                <th className="px-4 py-3 text-right">Voucher</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIssues.map((iss) => (
                <tr key={iss.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#0B1336]">{iss.issueNumber}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDateTime(iss.issuedAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <InventoryStatusBadge status={iss.issueType} />
                    {iss.workOrderRef && (
                      <p className="mt-1 font-mono text-[11px] font-semibold text-[#FF5B00]">{iss.workOrderRef}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#0F172A]">{iss.sku}</p>
                    <p className="max-w-[200px] truncate text-[#64748B]">{iss.itemName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0F172A]">{iss.recipientName}</p>
                    <p className="text-[11px] text-[#64748B]">{iss.departmentName}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-rose-700">
                    -{iss.quantity} {iss.uomCode}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                    {formatGhsCurrency(iss.totalCost)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openPrintDocument({ kind: 'issue', issue: iss })}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      <Printer className="h-3 w-3 text-[#64748B]" />
                      Voucher
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

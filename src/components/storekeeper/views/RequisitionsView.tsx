'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, PackageMinus, ShieldCheck, XCircle } from 'lucide-react';
import { Drawer } from '@/src/components/ui/Drawer';
import { Modal, ModalButton, Field, inputClass } from '@/src/components/ui/Modal';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { Requisition } from '@/src/components/storekeeper/types';
import {
  computeAvailableQty,
  downloadCsv,
  formatDateTime,
  formatShortDate,
} from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  SectionPageHeader,
} from '../shared/StorekeeperUI';

export const RequisitionsView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    requisitions,
    items,
    reviewRequisition,
    openIssueForRequisition,
  } = useStorekeeper();

  const [search, setSearch] = useState('');
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Requisition | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const visibleReqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requisitions.filter((r) => {
      if (activeSubView === 'pending_requests' && !['Pending', 'Under Review'].includes(r.status)) return false;
      if (activeSubView === 'approved_requests' && !['Approved', 'Partially Fulfilled'].includes(r.status)) return false;
      if (activeSubView === 'fulfilled_requests' && r.status !== 'Fulfilled') return false;
      if (activeSubView === 'rejected_requests' && r.status !== 'Rejected') return false;
      if (!q) return true;
      return (
        r.reqNumber.toLowerCase().includes(q) ||
        r.requestedBy.toLowerCase().includes(q) ||
        (r.workOrderRef || '').toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q)
      );
    });
  }, [requisitions, activeSubView, search]);

  const selectedReq = useMemo(
    () => (selectedReqId ? requisitions.find((r) => r.id === selectedReqId) ?? null : null),
    [selectedReqId, requisitions]
  );

  const tabs: Array<{ id: typeof activeSubView; label: string }> = [
    { id: 'requisition_inbox', label: 'All Inbox' },
    { id: 'pending_requests', label: 'Pending' },
    { id: 'approved_requests', label: 'Approved' },
    { id: 'fulfilled_requests', label: 'Fulfilled' },
    { id: 'rejected_requests', label: 'Rejected' },
  ];

  return (
    <div className="space-y-5">
      <SectionPageHeader
        title="Material Requisitions"
        subtitle="Manage technician, work-order, and branch material requests with clear separation between management approval and storekeeper fulfilment."
        actions={
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => navigateTo('requisitions', t.id)}
                className={`h-8 rounded-md px-3 text-xs font-semibold ${
                  activeSubView === t.id
                    ? 'bg-[#0B1336] text-white'
                    : 'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search Req #, Work Order #, technician, or department…"
          onExport={() =>
            downloadCsv(
              `zemifix-requisitions-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Req #', 'Source', 'WO #', 'Requested By', 'Department', 'Priority', 'Approval Status', 'Fulfilment Status'],
              visibleReqs.map((r) => [
                r.reqNumber,
                r.sourceType,
                r.workOrderRef || '',
                r.requestedBy,
                r.departmentName,
                r.priority,
                r.approvalStatus,
                r.status,
              ])
            )
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3">Req # / Needed By</th>
                <th className="px-4 py-3">Requester &amp; Source</th>
                <th className="px-4 py-3">Line Summary</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-4 py-3">Fulfilment</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleReqs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#64748B]">
                    No requisitions match this filter.
                  </td>
                </tr>
              ) : (
                visibleReqs.map((req) => {
                  const totalReq = req.lines.reduce((s, l) => s + l.requestedQty, 0);
                  const totalFulfilled = req.lines.reduce((s, l) => s + l.fulfilledQty, 0);
                  return (
                    <tr
                      key={req.id}
                      onClick={() => setSelectedReqId(req.id)}
                      className="cursor-pointer hover:bg-[#F8FAFC]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0B1336]">{req.reqNumber}</p>
                        <p className="text-[11px] text-[#64748B]">Need: {formatShortDate(req.neededBy)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0F172A]">{req.requestedBy}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {req.departmentName} {req.workOrderRef ? `· ${req.workOrderRef}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-[#0F172A]">
                          {totalFulfilled} / {totalReq} units issued
                        </p>
                        <p className="text-[11px] text-[#64748B]">{req.lines.length} SKU line(s)</p>
                      </td>
                      <td className="px-4 py-3">
                        <InventoryStatusBadge status={req.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] font-semibold ${
                            req.approvalStatus === 'Management Approved'
                              ? 'text-emerald-700'
                              : req.approvalStatus === 'Rejected'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {req.approvalStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <InventoryStatusBadge status={req.status} />
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedReqId(req.id)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                          >
                            <Eye className="h-3 w-3 text-[#64748B]" />
                            Review
                          </button>
                          {(req.status === 'Approved' || req.status === 'Partially Fulfilled') && (
                            <button
                              type="button"
                              onClick={() => openIssueForRequisition(req)}
                              className="inline-flex h-7 items-center gap-1 rounded bg-[#FF5B00] px-2.5 text-[11px] font-bold text-white hover:bg-[#F95700]"
                            >
                              <PackageMinus className="h-3 w-3" />
                              Issue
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
      </section>

      {/* REQUISITION DETAILS DRAWER */}
      <Drawer
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReqId(null)}
        width="xl"
        title={selectedReq ? `${selectedReq.reqNumber} — Requisition Workbench` : 'Requisition'}
        subtitle={
          selectedReq
            ? `${selectedReq.requestedBy} · ${selectedReq.departmentName} · Requested ${formatDateTime(selectedReq.requestedAt)}`
            : undefined
        }
      >
        {selectedReq && (
          <div className="space-y-5 text-xs">
            {/* Separation of Duties Banner */}
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">Management Approval Gate</span>
                <p className="mt-1 flex items-center gap-1.5 font-semibold text-[#0B1336]">
                  <ShieldCheck className="h-4 w-4 text-[#0B1336]" />
                  {selectedReq.approvalStatus}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B]">Storekeeper Fulfilment Stage</span>
                <div className="mt-1">
                  <InventoryStatusBadge status={selectedReq.status} />
                </div>
              </div>
            </div>

            {selectedReq.notes && (
              <div className="rounded-lg border border-[#E2E8F0] p-3.5">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">Operational Request Notes</p>
                <p className="mt-1 text-[#0F172A]">{selectedReq.notes}</p>
              </div>
            )}

            {selectedReq.rejectionReason && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-rose-800">
                <p className="text-[10px] font-bold uppercase">Rejection Reason</p>
                <p className="mt-1">{selectedReq.rejectionReason}</p>
              </div>
            )}

            {/* Availability Matrix */}
            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase text-[#64748B]">
                    <th className="px-3 py-2.5">SKU / Item</th>
                    <th className="px-3 py-2.5 text-right">Req.</th>
                    <th className="px-3 py-2.5 text-right">Fulfilled</th>
                    <th className="px-3 py-2.5 text-right">Outstanding</th>
                    <th className="px-3 py-2.5 text-right">Available</th>
                    <th className="px-3 py-2.5 text-right">Reserved</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedReq.lines.map((line, idx) => {
                    const inv = items.find((i) => i.id === line.itemId);
                    const avail = inv ? computeAvailableQty(inv) : 0;
                    const reserved = inv?.reserved ?? 0;
                    const outstanding = Math.max(0, line.requestedQty - line.fulfilledQty);
                    return (
                      <tr key={line.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-mono font-bold text-[#0B1336]">{line.sku}</p>
                          <p className="max-w-[180px] truncate text-[#64748B]">{line.itemName}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">{line.requestedQty}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700">{line.fulfilledQty}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0B1336]">{outstanding}</td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            avail < outstanding ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {avail}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-amber-700">{reserved}</td>
                        <td className="px-3 py-2.5 text-right">
                          {outstanding > 0 && selectedReq.approvalStatus === 'Management Approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReqId(null);
                                openIssueForRequisition(selectedReq, idx);
                              }}
                              className="rounded bg-[#FF5B00] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#F95700]"
                            >
                              Create Issue
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Distinct Action Groups */}
            <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Storekeeper Fulfilment Actions
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedReq.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => reviewRequisition(selectedReq.id, 'review')}
                      className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      Mark Under Review (Check Availability)
                    </button>
                  )}
                  {selectedReq.approvalStatus === 'Management Approved' && selectedReq.status !== 'Fulfilled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReqId(null);
                          openIssueForRequisition(selectedReq);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 py-1.5 font-bold text-white hover:bg-[#F95700]"
                      >
                        <PackageMinus className="h-3.5 w-3.5" />
                        Create Stock Issue
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewRequisition(selectedReq.id, 'fulfill_partial')}
                        className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        Mark Partially Fulfilled
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewRequisition(selectedReq.id, 'fulfill_complete')}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Mark Fulfilled
                      </button>
                    </>
                  )}
                </div>
              </div>

              {selectedReq.status !== 'Rejected' && selectedReq.status !== 'Fulfilled' && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Authorized Management Approval Controls
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedReq.approvalStatus === 'Pending Management Approval' && (
                      <button
                        type="button"
                        onClick={() => reviewRequisition(selectedReq.id, 'management_approve')}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Requisition
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTarget(selectedReq);
                        setRejectReason('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject with Reason
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Requisition ${rejectTarget?.reqNumber ?? ''}`}
        subtitle="Provide a clear reason to notify the requester and operations planner."
        footer={
          <>
            <ModalButton type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </ModalButton>
            <ModalButton
              type="button"
              variant="primary"
              onClick={() => {
                if (rejectTarget) {
                  reviewRequisition(rejectTarget.id, 'reject', rejectReason);
                  setRejectTarget(null);
                  setSelectedReqId(null);
                }
              }}
            >
              Confirm Rejection
            </ModalButton>
          </>
        }
      >
        <Field label="Rejection Reason" required>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Duplicate request or alternative part approved in WO-2026-4418."
            className={inputClass}
          />
        </Field>
      </Modal>
    </div>
  );
};

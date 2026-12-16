'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  History,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  buildApprovalQueue,
  validateMakerCheckerApproval,
} from './financeAnalytics';
import { formatGhs, formatShortDate } from './money';
import {
  FinanceCapabilityBanner,
  FinanceEmptyState,
  FinanceStatusBadge,
} from './shared/FinanceUi';
import type {
  ApprovalEntityType,
  ApprovalQueueItem,
  FinanceActor,
  FinanceDataset,
} from './types';

interface ApprovalsViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  activeActor: FinanceActor;
  onSwitchActor: (actorId: string) => void;
  onApproveItem: (item: ApprovalQueueItem) => void;
  onRequestRejectItem: (item: ApprovalQueueItem) => void;
  onInspectSource: (item: ApprovalQueueItem) => void;
}

export const ApprovalsView: React.FC<ApprovalsViewProps> = ({
  dataset,
  selectedBranchId,
  activeActor,
  onSwitchActor,
  onApproveItem,
  onRequestRejectItem,
  onInspectSource,
}) => {
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ApprovalEntityType>('ALL');

  const cap = dataset.capabilities.find((c) => c.workspace === 'approvals');
  const queue = useMemo(
    () =>
      buildApprovalQueue(dataset, selectedBranchId).filter(
        (item) => typeFilter === 'ALL' || item.entityType === typeFilter
      ),
    [dataset, selectedBranchId, typeFilter]
  );

  const otherActor = dataset.actors.find((a) => a.id !== activeActor.id);

  return (
    <div className="space-y-4">
      {cap && (
        <FinanceCapabilityBanner
          status={cap.status}
          existingEndpoints={cap.existingEndpoints}
          missingBackend={cap.missingBackend}
        />
      )}

      {/* Dual-Control Governance Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#0B1336]/20 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B1336] text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#0B1336]">
              ZemiFix Dual-Control Enforcement (Maker-Checker)
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Active reviewer:{' '}
              <strong className="text-[#0B1336]">
                {activeActor.name} ({activeActor.roleName})
              </strong>
              . Financial records cannot be approved by their creator (
              <span className="font-mono">createdByUserId !== approvedByUserId</span>).
            </p>
          </div>
        </div>

        {otherActor && (
          <button
            type="button"
            onClick={() => onSwitchActor(otherActor.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B1336] hover:bg-slate-100"
          >
            <UserCheck className="h-3.5 w-3.5 text-[#FF5B00]" />
            Switch to {otherActor.name} ({otherActor.roleName})
          </button>
        )}
      </div>

      {/* Main Approvals Card */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 pt-2">
          <nav className="-mb-px flex gap-1" aria-label="Approval queues">
            <button
              type="button"
              onClick={() => setTab('pending')}
              className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                tab === 'pending'
                  ? 'border-[#FF5B00] text-[#0B1336]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Pending Queue ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                tab === 'history'
                  ? 'border-[#FF5B00] text-[#0B1336]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Approval Audit History ({dataset.approvalHistory.length})
            </button>
          </nav>

          {tab === 'pending' && (
            <div className="mb-2 flex items-center gap-2">
              <select
                aria-label="Filter approval entity type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ApprovalEntityType)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="ALL">All Document Types</option>
                <option value="INVOICE">Customer Invoices</option>
                <option value="EXPENSE">Expense Claims</option>
                <option value="SUPPLIER_PAYMENT">Supplier Payments</option>
              </select>
            </div>
          )}
        </div>

        {tab === 'pending' && (
          <>
            {queue.length === 0 ? (
              <FinanceEmptyState
                icon={FileCheck2}
                title="Approval queue is clear"
                description="All submitted customer invoices, expenses, and supplier disbursements have been actioned."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {queue.map((item) => {
                  const check = validateMakerCheckerApproval(
                    activeActor,
                    item.makerUserId,
                    item.amount
                  );

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-slate-200 bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0B1336]">
                            {item.entityType.replace(/_/g, ' ')}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#0B1336]">
                            {item.referenceNumber}
                          </span>
                          <FinanceStatusBadge status="PENDING_APPROVAL" label={item.stepLabel} />
                        </div>

                        <h4 className="mt-1.5 text-sm font-bold text-[#0F172A]">
                          {item.title}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-600">{item.payloadSummary}</p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Maker: <strong className="text-slate-700">{item.makerUserName}</strong> ·{' '}
                          Branch: {item.branchName} · Submitted {formatShortDate(item.submittedAt)}
                        </p>

                        {!check.allowed && check.reason && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>{check.reason}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center lg:shrink-0">
                        <div className="text-left sm:mr-3 sm:text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Value (GHS)
                          </p>
                          <p className="font-mono text-base font-bold text-[#0B1336] tabular-nums">
                            {formatGhs(item.amount)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectSource(item)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestRejectItem(item)}
                            disabled={!activeActor.canApprove || activeActor.id === item.makerUserId}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => onApproveItem(item)}
                            disabled={!check.allowed}
                            title={check.reason ?? 'Approve record'}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0B1336] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#080E29] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'history' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Type & Title</th>
                  <th className="px-4 py-3">Maker</th>
                  <th className="px-4 py-3">Checker</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Decision</th>
                  <th className="px-4 py-3">Timestamp & Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.approvalHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">
                      {h.referenceNumber}
                    </td>
                    <td className="max-w-[220px] px-4 py-3">
                      <p className="truncate font-semibold text-[#0F172A]">{h.title}</p>
                      <p className="text-[10px] text-slate-500">
                        {h.entityType.replace(/_/g, ' ')} · {h.branchName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{h.makerName}</td>
                    <td className="px-4 py-3 font-medium text-[#0B1336]">{h.checkerName}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums">
                      {formatGhs(h.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <FinanceStatusBadge status={h.decision} />
                    </td>
                    <td className="max-w-[220px] px-4 py-3 text-[11px] text-slate-500">
                      <p>{formatShortDate(h.decidedAt.slice(0, 10))}</p>
                      {h.reason && <p className="truncate text-rose-700">{h.reason}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

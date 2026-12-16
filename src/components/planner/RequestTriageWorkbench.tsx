'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  CheckCircle2,
  Inbox,
  MapPin,
  QrCode,
  Search,
} from 'lucide-react';
import { PriorityTag, RequestStatusTag } from '@/src/components/planner/uiPrimitives';
import type {
  MaintenanceRequestItem,
  PriorityLevel,
  RequestReviewStatus,
} from '@/src/types/planner';

interface RequestTriageWorkbenchProps {
  requests: MaintenanceRequestItem[];
  onOpenTriageModal: (req: MaintenanceRequestItem) => void;
  onQuickStatusChange: (
    reqId: string,
    status: RequestReviewStatus
  ) => void;
}

export const RequestTriageWorkbench: React.FC<RequestTriageWorkbenchProps> = ({
  requests,
  onOpenTriageModal,
  onQuickStatusChange,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RequestReviewStatus>(
    'ALL'
  );
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>(
    'ALL'
  );

  const counts = useMemo(() => {
    return {
      ALL: requests.length,
      SUBMITTED: requests.filter((r) => r.reviewStatus === 'SUBMITTED').length,
      UNDER_REVIEW: requests.filter((r) => r.reviewStatus === 'UNDER_REVIEW')
        .length,
      CONVERTED: requests.filter((r) => r.reviewStatus === 'CONVERTED').length,
      DEFERRED: requests.filter((r) => r.reviewStatus === 'DEFERRED').length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.reviewStatus !== statusFilter) {
        return false;
      }
      if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay =
          `${r.reference} ${r.description} ${r.location} ${r.assetName} ${r.branchName} ${r.submittedBy}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, statusFilter, priorityFilter, search]);

  const formatSubmissionDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { date: iso, time: '' };
    return {
      date: d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      time: d.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  };

  return (
    <div className="space-y-4">
      {/* Triage Filter Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#F1F5F9] p-1">
          {(
            [
              { id: 'ALL', label: 'All Requests' },
              { id: 'SUBMITTED', label: 'Awaiting Review' },
              { id: 'UNDER_REVIEW', label: 'Under Review' },
              { id: 'CONVERTED', label: 'Converted' },
              { id: 'DEFERRED', label: 'Deferred' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-[#0B1336] font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {counts[tab.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, asset, location..."
              aria-label="Search maintenance requests"
              className="h-9 w-56 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)
            }
            aria-label="Filter requests by priority"
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#FF5B00] focus:outline-none cursor-pointer"
          >
            <option value="ALL">Priority: All</option>
            <option value="EMERGENCY">Emergency</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[#E2E8F0] bg-white px-6 py-14 text-center">
          <Inbox className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-[#0B1336]">
            No requests match the active triage filter
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Incoming QR scan and staff portal requests appear here for planner review.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Triage Table */}
          <div className="hidden md:block overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-slate-600">
                    <th className="px-4 py-2.5 whitespace-nowrap">
                      Request Ref
                    </th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5">Location</th>
                    <th className="px-3 py-2.5">Asset</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Priority</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Submitted</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">
                      Review Status
                    </th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">
                      Triage Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((req) => {
                    const dt = formatSubmissionDate(req.submittedAt);
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className="font-mono font-bold text-[#0B1336] tabular-nums">
                            {req.reference}
                          </span>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500 block">
                            <QrCode className="h-3 w-3" aria-hidden="true" />
                            {req.source}
                          </p>
                        </td>
                        <td className="max-w-[280px] px-3 py-3 align-top">
                          <p className="line-clamp-2 font-medium text-[#0F172A]">
                            {req.description}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            By {req.submittedBy}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="font-medium text-[#0F172A]">
                            {req.location}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {req.branchName}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="font-medium text-[#0F172A]">
                            {req.assetName}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {req.assetTag}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <PriorityTag priority={req.priority} />
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap font-mono tabular-nums">
                          <p className="text-[#0F172A]">{dt.date}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {dt.time}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <RequestStatusTag status={req.reviewStatus} />
                          {req.convertedWoNumber && (
                            <p className="mt-1 font-mono text-[11px] font-semibold text-emerald-700">
                              → {req.convertedWoNumber}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          {req.reviewStatus === 'CONVERTED' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Dispatched to Queue
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {req.reviewStatus === 'SUBMITTED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onQuickStatusChange(req.id, 'UNDER_REVIEW')
                                  }
                                  className="h-8 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Mark Reviewing
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenTriageModal(req)}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#FF5B00] px-3 text-[11px] font-semibold text-white transition hover:bg-[#E65200] cursor-pointer"
                              >
                                <ArrowRightCircle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Review & Convert
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((req) => {
              const dt = formatSubmissionDate(req.submittedAt);
              return (
                <article
                  key={req.id}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0B1336]">
                      {req.reference}
                    </span>
                    <PriorityTag priority={req.priority} />
                  </div>
                  <p className="text-sm font-medium text-[#0F172A]">
                    {req.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {req.location}
                    </span>
                    <span>·</span>
                    <span>{req.assetName}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <div>
                      <RequestStatusTag status={req.reviewStatus} />
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        {dt.date} · {dt.time}
                      </p>
                    </div>
                    {req.reviewStatus !== 'CONVERTED' && (
                      <button
                        type="button"
                        onClick={() => onOpenTriageModal(req)}
                        className="h-9 rounded-md bg-[#FF5B00] px-3.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Review & Convert
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

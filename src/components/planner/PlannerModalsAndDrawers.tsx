'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  PackageCheck,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  formatShortDate,
  formatTimeRange,
  getTechnicianMetrics,
  getTodayIsoDate,
} from '@/src/lib/utils/plannerHelpers';
import {
  AvailabilityTag,
  PartsReadinessText,
  PmComplianceTag,
  PriorityTag,
  WorkOrderStatusTag,
} from '@/src/components/planner/uiPrimitives';
import type {
  BranchOption,
  MaintenanceRequestItem,
  MaintenanceType,
  PreventivePlan,
  PriorityLevel,
  TechnicianProfile,
  WorkOrderItem,
  WorkOrderStatus,
} from '@/src/types/planner';

/* ========================================================================== */
/* 1. Assign & Dispatch Technician Modal                                      */
/* ========================================================================== */
interface AssignDispatchModalProps {
  workOrder: WorkOrderItem | null;
  technicians: TechnicianProfile[];
  allWorkOrders: WorkOrderItem[];
  presetDate?: string;
  presetHour?: number;
  onClose: () => void;
  onConfirm: (payload: {
    woId: string;
    techId: string;
    scheduledDate: string;
    startHour: number;
    notes: string;
  }) => void;
}

export const AssignDispatchModal: React.FC<AssignDispatchModalProps> = ({
  workOrder,
  technicians,
  allWorkOrders,
  presetDate,
  presetHour,
  onClose,
  onConfirm,
}) => {
  const [techId, setTechId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(getTodayIsoDate());
  const [startHour, setStartHour] = useState(9);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!workOrder) return;
    setTechId(workOrder.assignedTechId ?? '');
    setScheduledDate(presetDate ?? workOrder.scheduledDate ?? getTodayIsoDate());
    setStartHour(presetHour ?? workOrder.startHour ?? 9);
    setNotes(workOrder.notes ?? '');
  }, [workOrder, presetDate, presetHour]);

  if (!workOrder) return null;

  // Live conflict check for selected technician & slot
  const checkTechConflict = (candidateId: string) => {
    if (!candidateId || !scheduledDate) return null;
    const newStart = startHour;
    const newEnd = startHour + workOrder.durationHours;
    return allWorkOrders.find((other) => {
      if (other.id === workOrder.id) return false;
      if (other.assignedTechId !== candidateId) return false;
      if (other.scheduledDate !== scheduledDate || other.startHour === null) {
        return false;
      }
      const oStart = other.startHour;
      const oEnd = oStart + other.durationHours;
      return newStart < oEnd && oStart < newEnd;
    });
  };

  const selectedConflict = techId ? checkTechConflict(techId) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-modal-title"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white">
          <div>
            <p className="font-mono text-[11px] font-semibold text-orange-300">
              {workOrder.number} · Dispatch & Schedule
            </p>
            <h3 id="assign-modal-title" className="mt-0.5 text-sm font-bold">
              {workOrder.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dispatch dialog"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-5 space-y-4">
          {workOrder.customerName && (
            <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3.5 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold text-blue-900 uppercase tracking-wider">
                  Customer Account & Contract
                </p>
                {workOrder.contractNumber && (
                  <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-900 border border-blue-300">
                    Contract: {workOrder.contractNumber}
                  </span>
                )}
              </div>
              <p className="font-semibold text-blue-950">
                {workOrder.customerName} {workOrder.customerCode ? `(${workOrder.customerCode})` : ''}
              </p>
              {workOrder.siteName && (
                <p className="text-[11px] text-blue-800">Site: {workOrder.siteName}</p>
              )}
            </div>
          )}

          {/* Asset & Material Readiness Check */}
          <div className="grid grid-cols-1 gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[11px] text-slate-500">Asset & Branch</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">
                {workOrder.assetName}
              </p>
              <p className="text-[11px] text-slate-500">
                {workOrder.branchName} · Required {formatShortDate(workOrder.requiredDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Material Availability</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <PackageCheck
                  className="h-3.5 w-3.5 text-slate-500"
                  aria-hidden="true"
                />
                <PartsReadinessText status={workOrder.partsStatus} />
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {workOrder.partsSummary}
              </p>
            </div>
          </div>

          {/* Schedule Date & Time Slot */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#0B1336] mb-1">
                Scheduled Date
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B1336] mb-1">
                Start Hour ({workOrder.durationHours}h duration)
              </label>
              <select
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
              >
                {[7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((h) => (
                  <option key={h} value={h}>
                    {formatTimeRange(h, workOrder.durationHours)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Technician Selection Roster */}
          <div>
            <label className="block text-xs font-semibold text-[#0B1336] mb-1.5">
              Select Technician (Live Capacity & Conflict Check)
            </label>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {technicians.map((tech) => {
                const m = getTechnicianMetrics(tech, allWorkOrders, scheduledDate);
                const conflict = checkTechConflict(tech.id);
                const selected = techId === tech.id;
                return (
                  <button
                    key={tech.id}
                    type="button"
                    disabled={!tech.onShift}
                    onClick={() => setTechId(tech.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      selected
                        ? 'border-[#FF5B00] bg-orange-50/50'
                        : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0B1336]">
                          {tech.name}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {tech.trade}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {tech.branchName} ·{' '}
                        <span className="font-mono tabular-nums">
                          {m.activeCount} active WOs · {m.todayHours}h/{tech.shiftCapacityHours}h today
                        </span>
                      </p>
                      {conflict && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          Overlaps {conflict.number} ({formatTimeRange(conflict.startHour, conflict.durationHours)})
                        </p>
                      )}
                    </div>
                    <AvailabilityTag availability={m.availability} />
                  </button>
                );
              })}
            </div>
          </div>

          {selectedConflict && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Warning: Dispatching at this time creates an overlap with{' '}
                <strong className="font-mono">{selectedConflict.number}</strong>.
                Consider adjusting the start hour or selecting another technician.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#0B1336] mb-1">
              Dispatch Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lockout/tagout instructions, permit-to-work notes, or gate access..."
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!techId}
            onClick={() =>
              onConfirm({
                woId: workOrder.id,
                techId,
                scheduledDate,
                startHour,
                notes,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-semibold text-white transition hover:bg-[#E65200] disabled:opacity-40 cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Confirm Dispatch
          </button>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 2. Work Order Detail Drawer                                                */
/* ========================================================================== */
interface WorkOrderDetailDrawerProps {
  workOrder: WorkOrderItem | null;
  technicians: TechnicianProfile[];
  onClose: () => void;
  onAssignClick: (wo: WorkOrderItem) => void;
  onStatusUpdate: (woId: string, status: WorkOrderStatus) => void;
}

export const WorkOrderDetailDrawer: React.FC<WorkOrderDetailDrawerProps> = ({
  workOrder,
  technicians,
  onClose,
  onAssignClick,
  onStatusUpdate,
}) => {
  if (!workOrder) return null;
  const tech = workOrder.assignedTechId
    ? technicians.find((t) => t.id === workOrder.assignedTechId)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#080E29]/50"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white">
          <div>
            <p className="font-mono text-xs font-semibold text-orange-300">
              {workOrder.number} · {workOrder.type}
            </p>
            <h3 className="mt-1 text-base font-bold leading-snug">
              {workOrder.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <PriorityTag priority={workOrder.priority} />
            <WorkOrderStatusTag status={workOrder.status} />
            {workOrder.pmPlanCode && (
              <span className="font-mono text-[11px] font-semibold text-emerald-700">
                Linked {workOrder.pmPlanCode}
              </span>
            )}
            {workOrder.sourceRequestRef && (
              <span className="font-mono text-[11px] font-semibold text-sky-700">
                From {workOrder.sourceRequestRef}
              </span>
            )}
          </div>

          <div>
            <h4 className="font-semibold text-[#0B1336]">Scope of Work</h4>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              {workOrder.description}
            </p>
          </div>

          {workOrder.customerName && (
            <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-blue-900 uppercase tracking-wider">
                  Customer & Contract Details
                </p>
                {workOrder.contractNumber && (
                  <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-900 border border-blue-300">
                    Contract {workOrder.contractNumber}
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-blue-950">
                {workOrder.customerName} {workOrder.customerCode ? `(${workOrder.customerCode})` : ''}
              </p>
              {workOrder.siteName && (
                <p className="text-[11px] text-blue-800">
                  Site: {workOrder.siteName}
                </p>
              )}
              {workOrder.slaPolicyName && (
                <p className="text-[11px] text-blue-800">
                  SLA Policy: {workOrder.slaPolicyName}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 border-y border-slate-100 py-4">
            <div>
              <p className="text-[11px] text-slate-500">Asset</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">
                {workOrder.assetName}
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                {workOrder.assetTag}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Branch & Location</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">
                {workOrder.branchName}
              </p>
              <p className="text-[11px] text-slate-500">{workOrder.location}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Target Required Date</p>
              <p className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                {formatShortDate(workOrder.requiredDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Scheduled Window</p>
              <p className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                {workOrder.scheduledDate
                  ? `${formatShortDate(workOrder.scheduledDate)} · ${formatTimeRange(
                      workOrder.startHour,
                      workOrder.durationHours
                    )}`
                  : 'Unscheduled'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Assigned Technician</p>
              <p className="mt-0.5 font-semibold text-[#0F172A]">
                {tech ? `${tech.name} (${tech.trade})` : 'Unassigned'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Estimated Cost</p>
              <p className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                GHS {workOrder.estimatedCostGhs.toLocaleString()}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-[#0B1336]">
              Material & Parts Check
            </h4>
            <div className="mt-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <PartsReadinessText status={workOrder.partsStatus} />
              <p className="mt-1 text-slate-600">{workOrder.partsSummary}</p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-[#0B1336] mb-2">
              Quick Workflow Transition
            </h4>
            <div className="flex flex-wrap gap-2">
              {(
                ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'] as WorkOrderStatus[]
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusUpdate(workOrder.id, st)}
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    workOrder.status === st
                      ? 'border-[#0B1336] bg-[#0B1336] text-white'
                      : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAssignClick(workOrder);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-semibold text-white hover:bg-[#E65200] cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5" />
            {workOrder.assignedTechId
              ? 'Reassign / Reschedule'
              : 'Assign & Schedule'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 3. Request Triage & Convert Modal                                          */
/* ========================================================================== */
interface RequestTriageModalProps {
  request: MaintenanceRequestItem | null;
  technicians: TechnicianProfile[];
  onClose: () => void;
  onConvert: (payload: {
    requestId: string;
    priority: PriorityLevel;
    techId: string;
    requiredDate: string;
    notes: string;
  }) => void;
  onDefer: (requestId: string, notes: string) => void;
}

export const RequestTriageModal: React.FC<RequestTriageModalProps> = ({
  request,
  technicians,
  onClose,
  onConvert,
  onDefer,
}) => {
  const [priority, setPriority] = useState<PriorityLevel>('HIGH');
  const [techId, setTechId] = useState('');
  const [requiredDate, setRequiredDate] = useState(getTodayIsoDate());
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!request) return;
    setPriority(request.priority);
    setTechId('');
    setRequiredDate(getTodayIsoDate());
    setNotes(request.triageNotes ?? '');
  }, [request]);

  if (!request) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white">
          <div>
            <p className="font-mono text-[11px] font-semibold text-orange-300">
              {request.reference} · {request.source}
            </p>
            <h3 className="mt-0.5 text-sm font-bold">
              Review & Convert Maintenance Request
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close triage dialog"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <p className="font-semibold text-[#0F172A]">{request.description}</p>
            <p className="text-[11px] text-slate-500">
              {request.location} · {request.assetName} ({request.assetTag}) · By {request.submittedBy}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Confirmed Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
              >
                <option value="EMERGENCY">Emergency</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Target Required Date
              </label>
              <input
                type="date"
                value={requiredDate}
                onChange={(e) => setRequiredDate(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0B1336] mb-1">
              Pre-assign Technician (Optional — leave blank for Dispatch Queue)
            </label>
            <select
              value={techId}
              onChange={(e) => setTechId(e.target.value)}
              className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
            >
              <option value="">Send to Unassigned Dispatch Queue</option>
              {technicians
                .filter((t) => t.onShift)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.trade} ({t.branchName})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0B1336] mb-1">
              Planner Triage Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Diagnostic notes, parts needed, or deferral justification..."
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={() => onDefer(request.id, notes)}
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Defer Request
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-md border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                onConvert({
                  requestId: request.id,
                  priority,
                  techId,
                  requiredDate,
                  notes,
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 text-xs font-semibold text-white hover:bg-[#E65200] cursor-pointer"
            >
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              Convert to Work Order
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 4. Technician Schedule Drawer                                              */
/* ========================================================================== */
interface TechnicianDrawerProps {
  technician: TechnicianProfile | null;
  workOrders: WorkOrderItem[];
  onClose: () => void;
  onInspectWorkOrder: (wo: WorkOrderItem) => void;
}

export const TechnicianScheduleDrawer: React.FC<TechnicianDrawerProps> = ({
  technician,
  workOrders,
  onClose,
  onInspectWorkOrder,
}) => {
  if (!technician) return null;
  const metrics = getTechnicianMetrics(technician, workOrders);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#080E29]/50"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xs font-bold">
              {technician.initials}
            </div>
            <div>
              <h3 className="text-sm font-bold">{technician.name}</h3>
              <p className="text-xs text-slate-300">{technician.trade}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close technician drawer"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <div className="flex items-center justify-between">
            <AvailabilityTag availability={metrics.availability} />
            <span className="font-mono text-slate-600 tabular-nums">
              {metrics.todayHours}h / {technician.shiftCapacityHours}h today (
              {metrics.utilizationPct}%)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div>
              <p className="text-[11px] text-slate-500">Branch</p>
              <p className="font-semibold text-[#0F172A]">
                {technician.branchName}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Shift Window</p>
              <p className="font-mono font-semibold text-[#0F172A]">
                {technician.shiftWindow}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-[11px] text-slate-500">Certifications</p>
              <p className="font-medium text-[#0F172A]">
                {technician.certifications.join(' · ')}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-[#0B1336] mb-2.5">
              Assigned Work Orders ({metrics.assignedWorkOrders.length})
            </h4>
            {metrics.assignedWorkOrders.length === 0 ? (
              <p className="rounded-md border border-dashed border-slate-200 py-8 text-center text-slate-500">
                No active work orders currently assigned.
              </p>
            ) : (
              <div className="space-y-2.5">
                {metrics.assignedWorkOrders.map((wo) => (
                  <button
                    key={wo.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectWorkOrder(wo);
                    }}
                    className="w-full rounded-md border border-[#E2E8F0] bg-white p-3 text-left transition hover:border-[#FF5B00] cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0B1336] tabular-nums">
                        {wo.number}
                      </span>
                      <PriorityTag priority={wo.priority} />
                    </div>
                    <p className="mt-1 font-semibold text-[#0F172A]">
                      {wo.title}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{wo.assetName}</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        {wo.scheduledDate
                          ? `${formatShortDate(wo.scheduledDate)} · ${formatTimeRange(
                              wo.startHour,
                              wo.durationHours
                            )}`
                          : 'Unscheduled'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 5. PM Plan Inspection Drawer                                               */
/* ========================================================================== */
interface PmPlanDrawerProps {
  plan: PreventivePlan | null;
  technicians: TechnicianProfile[];
  onClose: () => void;
  onGenerateWo: (plan: PreventivePlan) => void;
}

export const PmPlanDrawer: React.FC<PmPlanDrawerProps> = ({
  plan,
  technicians,
  onClose,
  onGenerateWo,
}) => {
  if (!plan) return null;
  const tech = technicians.find((t) => t.id === plan.assignedTechId);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#080E29]/50"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white">
          <div>
            <p className="font-mono text-xs font-semibold text-orange-300">
              {plan.code} · {plan.frequency}
            </p>
            <h3 className="mt-1 text-sm font-bold leading-snug">
              {plan.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PM plan drawer"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <div className="flex items-center justify-between">
            <PmComplianceTag status={plan.complianceStatus} />
            <span className="font-mono font-semibold text-slate-600 tabular-nums">
              {plan.complianceRate}% Historical Compliance
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div>
              <p className="text-[11px] text-slate-500">Asset</p>
              <p className="font-semibold text-[#0F172A]">{plan.assetName}</p>
              <p className="font-mono text-[11px] text-slate-500">
                {plan.assetTag}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Lead Technician</p>
              <p className="font-semibold text-[#0F172A]">
                {tech?.name ?? 'General Team'}
              </p>
              <p className="text-[11px] text-slate-500">{plan.branchName}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Last Serviced</p>
              <p className="font-mono font-semibold text-[#0F172A] tabular-nums">
                {formatShortDate(plan.lastServicedDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Next Servicing Due</p>
              <p className="font-mono font-semibold text-[#0F172A] tabular-nums">
                {formatShortDate(plan.nextServicingDate)}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-[#0B1336] mb-2">
              Standard Task Checklist ({plan.checklist.length} Steps)
            </h4>
            <ul className="space-y-2">
              {plan.checklist.map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-md border border-[#E2E8F0] bg-white p-2.5"
                >
                  <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[#FF5B00] shrink-0" />
                  <span className="text-slate-700">{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onGenerateWo(plan);
              onClose();
            }}
            className="h-9 rounded-md bg-[#FF5B00] px-4 text-xs font-semibold text-white hover:bg-[#E65200] cursor-pointer"
          >
            Generate Scheduled WO
          </button>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 6. New Work Order Creation Modal                                           */
/* ========================================================================== */
interface NewWorkOrderModalProps {
  open: boolean;
  branches: BranchOption[];
  technicians: TechnicianProfile[];
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    description: string;
    priority: PriorityLevel;
    type: MaintenanceType;
    assetName: string;
    assetTag: string;
    branchId: string;
    requiredDate: string;
    durationHours: number;
    assignedTechId: string | null;
  }) => void;
}

export const NewWorkOrderModal: React.FC<NewWorkOrderModalProps> = ({
  open,
  branches,
  technicians,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('HIGH');
  const [type, setType] = useState<MaintenanceType>('CORRECTIVE');
  const [assetName, setAssetName] = useState('Facility Asset');
  const [branchId, setBranchId] = useState('');
  const [requiredDate, setRequiredDate] = useState(getTodayIsoDate());
  const [durationHours, setDurationHours] = useState(2);
  const [assignedTechId, setAssignedTechId] = useState('');

  useEffect(() => {
    if (branches.length > 0 && !branchId) {
      const valid = branches.find((b) => b.id !== 'ALL') ?? branches[0];
      setBranchId(valid.id);
    }
  }, [branches, branchId]);

  if (!open) return null;

  const branchOptions = branches.filter((b) => b.id !== 'ALL');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      description: description.trim() || 'Work order created from Planner Command Center.',
      priority,
      type,
      assetName: assetName.trim() || 'General Facility Asset',
      assetTag: 'AST-GEN',
      branchId,
      requiredDate,
      durationHours,
      assignedTechId: assignedTechId || null,
    });
    setTitle('');
    setDescription('');
    setAssignedTechId('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#080E29] px-5 py-4 text-white">
          <div>
            <p className="font-mono text-[11px] font-semibold text-orange-300">
              Planner Quick Create
            </p>
            <h3 className="text-sm font-bold">Create & Schedule Work Order</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new work order modal"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#0B1336] mb-1">
              Work Order Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Inspect chilled water pump mechanical seal leak"
              className="h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
              >
                <option value="EMERGENCY">Emergency</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Maintenance Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as MaintenanceType)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
              >
                <option value="CORRECTIVE">Corrective</option>
                <option value="PREVENTIVE">Preventive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Asset Name
              </label>
              <input
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Branch
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
              >
                {branchOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Target Required Date
              </label>
              <input
                type="date"
                value={requiredDate}
                onChange={(e) => setRequiredDate(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0B1336] mb-1">
                Est. Duration (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={8}
                step={0.5}
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 font-mono text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#0B1336] mb-1">
              Assign Technician (Optional)
            </label>
            <select
              value={assignedTechId}
              onChange={(e) => setAssignedTechId(e.target.value)}
              className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none cursor-pointer"
            >
              <option value="">Leave Unassigned (Add to Dispatch Queue)</option>
              {technicians
                .filter((t) => t.onShift)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.trade}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0B1336] mb-1">
              Scope / Instructions
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Diagnostic details or safety permit requirements..."
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-9 rounded-md bg-[#FF5B00] px-4 text-xs font-semibold text-white hover:bg-[#E65200] cursor-pointer"
          >
            Create Work Order
          </button>
        </div>
      </form>
    </div>
  );
};

'use client';

import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Minus,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type {
  PartsStatus,
  PmComplianceStatus,
  PriorityLevel,
  RequestReviewStatus,
  TechnicianAvailability,
  WorkOrderStatus,
} from '@/src/types/planner';

/* -------------------------------------------------------------------------- */
/* Priority Indicator (explicit icon + label, crisp 4px structural chip)       */
/* -------------------------------------------------------------------------- */
export const PriorityTag: React.FC<{ priority: PriorityLevel }> = ({ priority }) => {
  const styles: Record<
    PriorityLevel,
    { label: string; cls: string; Icon: React.ElementType }
  > = {
    EMERGENCY: {
      label: 'Emergency',
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      Icon: AlertOctagon,
    },
    HIGH: {
      label: 'High',
      cls: 'bg-orange-50 text-[#D94D00] border-orange-200',
      Icon: ArrowUp,
    },
    MEDIUM: {
      label: 'Medium',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: Minus,
    },
    LOW: {
      label: 'Low',
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
      Icon: ArrowDown,
    },
  };

  const { label, cls, Icon } = styles[priority] ?? styles.MEDIUM;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* Work Order Status Indicator                                                */
/* -------------------------------------------------------------------------- */
export const WorkOrderStatusTag: React.FC<{ status: WorkOrderStatus }> = ({ status }) => {
  const map: Record<
    WorkOrderStatus,
    { label: string; cls: string; Icon: React.ElementType }
  > = {
    OPEN: {
      label: 'Open',
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
      Icon: Clock,
    },
    APPROVED: {
      label: 'Approved',
      cls: 'bg-sky-50 text-sky-800 border-sky-200',
      Icon: CheckCircle2,
    },
    ASSIGNED: {
      label: 'Assigned',
      cls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      Icon: UserCheck,
    },
    IN_PROGRESS: {
      label: 'In Progress',
      cls: 'bg-orange-50 text-[#D94D00] border-orange-200',
      Icon: PlayCircle,
    },
    ON_HOLD: {
      label: 'On Hold',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: PauseCircle,
    },
    COMPLETED: {
      label: 'Completed',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: CheckCircle2,
    },
  };

  const { label, cls, Icon } = map[status] ?? map.OPEN;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* Parts Readiness inline indicator                                           */
/* -------------------------------------------------------------------------- */
export const PartsReadinessText: React.FC<{ status: PartsStatus }> = ({ status }) => {
  const map: Record<PartsStatus, { label: string; cls: string }> = {
    IN_STOCK: { label: 'Parts In Stock', cls: 'text-emerald-700' },
    RESERVED: { label: 'Parts Reserved', cls: 'text-sky-700' },
    LOW_STOCK: { label: 'Parts Low Stock', cls: 'text-amber-700 font-semibold' },
    NOT_REQUIRED: { label: 'No Parts Needed', cls: 'text-slate-500' },
  };
  const { label, cls } = map[status] ?? map.IN_STOCK;
  return <span className={`text-[11px] ${cls}`}>{label}</span>;
};

/* -------------------------------------------------------------------------- */
/* PM Compliance Tag                                                          */
/* -------------------------------------------------------------------------- */
export const PmComplianceTag: React.FC<{ status: PmComplianceStatus }> = ({ status }) => {
  const map: Record<
    PmComplianceStatus,
    { label: string; cls: string; Icon: React.ElementType }
  > = {
    ON_TRACK: {
      label: 'On Track',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: CheckCircle2,
    },
    DUE_SOON: {
      label: 'Due Soon',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: Clock,
    },
    OVERDUE: {
      label: 'Overdue',
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      Icon: ShieldAlert,
    },
  };
  const { label, cls, Icon } = map[status] ?? map.ON_TRACK;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* Request Triage Review Status                                               */
/* -------------------------------------------------------------------------- */
export const RequestStatusTag: React.FC<{ status: RequestReviewStatus }> = ({ status }) => {
  const map: Record<
    RequestReviewStatus,
    { label: string; cls: string; Icon: React.ElementType }
  > = {
    SUBMITTED: {
      label: 'Awaiting Review',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: AlertTriangle,
    },
    UNDER_REVIEW: {
      label: 'Under Review',
      cls: 'bg-sky-50 text-sky-800 border-sky-200',
      Icon: Clock,
    },
    CONVERTED: {
      label: 'Converted to WO',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: Wrench,
    },
    DEFERRED: {
      label: 'Deferred',
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
      Icon: PauseCircle,
    },
  };
  const { label, cls, Icon } = map[status] ?? map.SUBMITTED;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* Technician Availability Tag                                                */
/* -------------------------------------------------------------------------- */
export const AvailabilityTag: React.FC<{ availability: TechnicianAvailability }> = ({
  availability,
}) => {
  const map: Record<
    TechnicianAvailability,
    { label: string; cls: string; Icon: React.ElementType }
  > = {
    AVAILABLE: {
      label: 'Available',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: CheckCircle2,
    },
    MODERATE: {
      label: 'Moderate Load',
      cls: 'bg-sky-50 text-sky-800 border-sky-200',
      Icon: UserCheck,
    },
    NEAR_CAPACITY: {
      label: 'Near Capacity',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: Clock,
    },
    OVERLOADED: {
      label: 'Overloaded',
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      Icon: ShieldAlert,
    },
    OFF_SHIFT: {
      label: 'Off Shift',
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
      Icon: PauseCircle,
    },
  };

  const { label, cls, Icon } = map[availability] ?? map.AVAILABLE;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};

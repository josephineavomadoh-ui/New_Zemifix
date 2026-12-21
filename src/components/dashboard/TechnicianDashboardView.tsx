'use client';

import React, { useEffect, useState } from 'react';
import { KpiCard } from '@/src/components/dashboard/KpiCard';
import { WorkOrderDetailModal } from '@/src/components/dashboard/WorkOrderDetailModal';
import { useAuth, type UserSession } from '@/src/lib/auth-context';
import {
  ClipboardList,
  PlayCircle,
  AlertTriangle,
  CalendarDays,
  RefreshCw,
  Clock,
  MapPin,
} from 'lucide-react';

interface TechnicianWorkOrder {
  id: string;
  workOrderNumber: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  plannedStart: string | Date | null;
  plannedEnd: string | Date | null;
  assignedUserId: string | null;
  supervisorUserId: string | null;
  customer?: { id: string; name: string } | null;
  site?: { id: string; name: string } | null;
  contract?: { id: string; contractNumber: string } | null;
  asset?: { id: string; name: string; assetTag: string } | null;
  location?: { id: string; name: string; code: string } | null;
}

interface WorkOrdersResponse {
  workOrders?: TechnicianWorkOrder[];
  error?: string;
  message?: string;
}

interface TechnicianKpis {
  assigned: number;
  inProgress: number;
  overdue: number;
  today: number;
}

const ACTIVE_STATUSES = [
  'OPEN',
  'ASSIGNED',
  'APPROVED',
  'SCHEDULED',
  'IN_PROGRESS',
  'ON_HOLD',
];

function parseDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isToday(date: Date, start: Date, end: Date): boolean {
  return date >= start && date <= end;
}

function formatTime(value: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return 'Time not set';

  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function priorityStyle(priority: string): string {
  switch (priority.toUpperCase()) {
    case 'EMERGENCY':
    case 'URGENT':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'HIGH':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'MEDIUM':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export const TechnicianDashboardView: React.FC = () => {
  const { user, loading } = useAuth();

  const [workOrders, setWorkOrders] = useState<TechnicianWorkOrder[]>([]);
  const [selectedWO, setSelectedWO] = useState<TechnicianWorkOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      setWorkOrders([]);
      setLoadingData(false);
      return;
    }

    const controller = new AbortController();

    async function loadWorkOrders() {
      setLoadingData(true);
      setError(null);

      try {
        const response = await fetch('/api/work-orders', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
          cache: 'no-store',
        });

        const data: WorkOrdersResponse = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || data.error || `Unable to load work orders (${response.status}).`
          );
        }

        setWorkOrders(Array.isArray(data.workOrders) ? data.workOrders : []);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;

        console.error('Technician dashboard loading error:', err);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your work orders. Please try again.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingData(false);
        }
      }
    }

    void loadWorkOrders();

    return () => controller.abort();
  }, [loading, user, refreshKey]);

  const technician = user as UserSession | null;
  const technicianId = technician?.id;

  const assignedWorkOrders = technicianId
    ? workOrders.filter(
        (workOrder) =>
          workOrder.assignedUserId === technicianId &&
          ACTIVE_STATUSES.includes(workOrder.status)
      )
    : [];

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );

  const kpis: TechnicianKpis = {
    assigned: assignedWorkOrders.length,
    inProgress: assignedWorkOrders.filter(
      (workOrder) => workOrder.status === 'IN_PROGRESS'
    ).length,
    overdue: assignedWorkOrders.filter((workOrder) => {
      const endDate = parseDate(workOrder.plannedEnd);
      return endDate !== null && endDate < now;
    }).length,
    today: assignedWorkOrders.filter((workOrder) => {
      const startDate = parseDate(workOrder.plannedStart);
      return startDate !== null && isToday(startDate, todayStart, todayEnd);
    }).length,
  };

  const todaySchedule = assignedWorkOrders
    .filter((workOrder) => {
      const startDate = parseDate(workOrder.plannedStart);
      return startDate !== null && isToday(startDate, todayStart, todayEnd);
    })
    .sort((a, b) => {
      const dateA = parseDate(a.plannedStart)?.getTime() ?? 0;
      const dateB = parseDate(b.plannedStart)?.getTime() ?? 0;
      return dateA - dateB;
    });

  if (loading) {
    return (
      <div className="space-y-4 p-4" aria-label="Loading technician dashboard">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-32 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (!technician) {
    return (
      <div className="m-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        Your staff session could not be loaded. Please sign in again.
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">Technician workspace</p>
          <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            My Work
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Your assigned jobs and daily schedule.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loadingData}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loadingData ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            className="font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          category="MY WORK"
          title="Assigned"
          value={loadingData ? '—' : kpis.assigned}
          href="/work-orders"
          icon={ClipboardList}
          tone="navy"
          footerText="View active assigned jobs"
        />

        <KpiCard
          category="WORK STATUS"
          title="In Progress"
          value={loadingData ? '—' : kpis.inProgress}
          href="/work-orders"
          icon={PlayCircle}
          tone="emerald"
          footerText="View jobs being worked on"
        />

        <KpiCard
          category="ATTENTION REQUIRED"
          title="Overdue"
          value={loadingData ? '—' : kpis.overdue}
          href="/work-orders"
          icon={AlertTriangle}
          tone="rose"
          footerText="Review overdue assigned jobs"
        />

        <KpiCard
          category="DAILY SCHEDULE"
          title="Due Today"
          value={loadingData ? '—' : kpis.today}
          href="/work-orders"
          icon={CalendarDays}
          tone="orange"
          footerText="View today's scheduled jobs"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div>
            <h2 className="font-semibold text-slate-900">Today's Schedule</h2>
            <p className="mt-1 text-xs text-slate-500">
              {now.toLocaleDateString([], {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {loadingData ? 'Loading…' : `${todaySchedule.length} scheduled`}
          </span>
        </div>

        {loadingData ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-16 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : todaySchedule.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 font-semibold text-slate-800">
              No jobs scheduled today
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Your assigned work orders scheduled for today will appear here.
            </p>
            <a
              href="/work-orders"
              className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:underline"
            >
              View all work orders
            </a>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {todaySchedule.map((workOrder) => (
              <div
                key={workOrder.id}
                className="flex flex-col gap-3 px-4 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {workOrder.workOrderNumber}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${priorityStyle(workOrder.priority)}`}
                    >
                      {workOrder.priority}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {workOrder.status.replaceAll('_', ' ')}
                    </span>
                  </div>

                  <p className="mt-1 truncate text-sm font-medium text-slate-800">
                    {workOrder.title}
                  </p>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTime(workOrder.plannedStart)}
                    </span>

                    {(workOrder.site?.name || workOrder.location?.name) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {workOrder.site?.name || workOrder.location?.name}
                      </span>
                    )}

                    {workOrder.customer?.name && (
                      <span>Customer: {workOrder.customer.name}</span>
                    )}

                    {workOrder.contract?.contractNumber && (
                      <span>Contract: {workOrder.contract.contractNumber}</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedWO(workOrder)}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  View details
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedWO && (
        <WorkOrderDetailModal
          woId={selectedWO.id}
          onClose={() => setSelectedWO(null)}
        />
      )}
    </div>
  );
};

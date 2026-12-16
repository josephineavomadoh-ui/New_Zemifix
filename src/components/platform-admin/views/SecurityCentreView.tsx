'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserX,
} from 'lucide-react';
import { HorizontalDistributionBars } from '../components/PlatformCharts';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { SecurityIncidentDrawer } from '../components/SecurityIncidentDrawer';
import { StatusBadge } from '../components/StatusBadge';
import { usePlatformAdmin } from '../store';
import type { SecurityEvent, SecurityEventStatus, SecuritySeverity } from '../types';
import { formatDateTime } from '../utils';

export function SecurityCentreView() {
  const {
    securityEvents,
    platformUsers,
    selectedSecurityId,
    setSelectedSecurityId,
  } = usePlatformAdmin();

  const [severityFilter, setSeverityFilter] = useState<'All' | SecuritySeverity>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | SecurityEventStatus>('All');

  const activeIncident = useMemo(
    () => securityEvents.find((e) => e.id === selectedSecurityId) ?? null,
    [securityEvents, selectedSecurityId]
  );

  const filteredEvents = useMemo(() => {
    return securityEvents.filter((e) => {
      if (severityFilter !== 'All' && e.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      return true;
    });
  }, [securityEvents, severityFilter, statusFilter]);

  const mfaEnrolledCount = platformUsers.filter((u) => u.mfaStatus !== 'Enrollment Pending').length;
  const mfaPct = Math.round((mfaEnrolledCount / Math.max(platformUsers.length, 1)) * 100);
  const lockedAccounts = platformUsers.filter((u) => u.status === 'Suspended').length;
  const activeIncidentsCount = securityEvents.filter((e) => e.status !== 'Resolved').length;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of securityEvents) {
      map.set(ev.category, (map.get(ev.category) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([label, value], i) => ({
      label,
      value,
      color: i % 2 === 0 ? '#0B1336' : '#DC2626',
    }));
  }, [securityEvents]);

  const columns: TableColumn<SecurityEvent>[] = [
    {
      key: 'reference',
      label: 'Incident Ref',
      sortable: true,
      sortValue: (r) => r.reference,
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#0B1336]">{r.reference}</p>
          <p className="text-[11px] text-[#64748B]">{r.category}</p>
        </div>
      ),
    },
    {
      key: 'eventType',
      label: 'Security Event',
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F172A]">{r.eventType}</p>
          <p className="text-[11px] text-[#64748B]">{r.tenantName ?? 'Platform Control Plane'}</p>
        </div>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      sortable: true,
      sortValue: (r) => r.severity,
      render: (r) => <StatusBadge label={r.severity} />,
    },
    {
      key: 'actor',
      label: 'Actor / Source IP',
      render: (r) => (
        <div>
          <p className="font-mono text-[11px] text-[#0F172A]">{r.actor}</p>
          <p className="font-mono text-[11px] text-[#64748B]">{r.ipAddress}</p>
        </div>
      ),
    },
    {
      key: 'timestamp',
      label: 'Timestamp',
      sortable: true,
      sortValue: (r) => r.timestamp,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatDateTime(r.timestamp)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'action',
      label: 'Investigate',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedSecurityId(r.id);
          }}
          className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1336] hover:border-[#FF5B00]"
        >
          Open SOC File
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Failed Logins (24h)</span>
            <UserX className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">14</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Suspicious Alerts</span>
            <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{securityEvents.length}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Platform MFA Rate</span>
            <KeyRound className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{mfaPct}%</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Locked / Suspended</span>
            <Lock className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{lockedAccounts}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Active Incidents</span>
            <Activity className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{activeIncidentsCount}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">RLS Isolation Checks</span>
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#16A34A] tabular-nums">100%</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">Security Monitoring Categories</h2>
          <HorizontalDistributionBars items={categoryBreakdown} />
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#FF5B00]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">Zero-Secret Exposure Policy</h3>
          </div>
          <p className="leading-relaxed text-[#64748B]">
            Platform security views intentionally redact credentials, session tokens, private keys, and tenant database passwords.
          </p>
          <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#0F172A]">
            Cross-tenant RLS boundary enforcement verified across all tenant schemas.
          </div>
        </div>
      </section>

      <PlatformDataTable
        rows={filteredEvents}
        columns={columns}
        searchPlaceholder="Search security events by reference, actor, or tenant..."
        searchFilter={(r, q) =>
          r.reference.toLowerCase().includes(q) ||
          r.eventType.toLowerCase().includes(q) ||
          r.actor.toLowerCase().includes(q) ||
          (r.tenantName ?? '').toLowerCase().includes(q)
        }
        onRowClick={(r) => setSelectedSecurityId(r.id)}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'All' | SecuritySeverity)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | SecurityEventStatus)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Investigating">Investigating</option>
              <option value="Escalated">Escalated</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        }
      />

      <SecurityIncidentDrawer
        event={activeIncident}
        onClose={() => setSelectedSecurityId(null)}
      />
    </div>
  );
}

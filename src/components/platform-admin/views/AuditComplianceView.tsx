'use client';

import React, { useMemo, useState } from 'react';
import {
  Download,
  FileJson,
  Lock,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { AuditRecordDrawer } from '../components/AuditRecordDrawer';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { usePlatformAdmin } from '../store';
import type { AuditActionCategory, AuditLogRecord } from '../types';
import { downloadCsv, downloadJson, formatDateTime } from '../utils';

const CATEGORIES: AuditActionCategory[] = [
  'Tenant Provisioning',
  'Tenant Lifecycle',
  'Subscription & Billing',
  'Role & Access',
  'Security Action',
  'Configuration',
  'Support Governance',
];

export function AuditComplianceView() {
  const {
    auditLogs,
    selectedAuditId,
    setSelectedAuditId,
    config,
    notify,
  } = usePlatformAdmin();

  const [categoryFilter, setCategoryFilter] = useState<'All' | AuditActionCategory>('All');
  const [outcomeFilter, setOutcomeFilter] = useState<'All' | AuditLogRecord['outcome']>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | AuditLogRecord['severity']>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const activeRecord = useMemo(
    () => auditLogs.find((r) => r.id === selectedAuditId) ?? null,
    [auditLogs, selectedAuditId]
  );

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (categoryFilter !== 'All' && log.category !== categoryFilter) return false;
      if (outcomeFilter !== 'All' && log.outcome !== outcomeFilter) return false;
      if (severityFilter !== 'All' && log.severity !== severityFilter) return false;
      const day = log.timestamp.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });
  }, [auditLogs, categoryFilter, outcomeFilter, severityFilter, dateFrom, dateTo]);

  const handleExportCsv = () => {
    downloadCsv(
      `zemifix-audit-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Ref', 'Timestamp', 'Actor', 'Role', 'Category', 'Action', 'Resource', 'Tenant', 'Outcome', 'Severity', 'Checksum'],
      filteredLogs.map((l) => [
        l.referenceId,
        l.timestamp,
        l.actor,
        l.role,
        l.category,
        l.action,
        l.resource,
        l.tenantAffected,
        l.outcome,
        l.severity,
        l.checksum,
      ])
    );
    notify({ type: 'success', title: 'Audit CSV digest exported' });
  };

  const handleExportJson = () => {
    downloadJson(
      `zemifix-compliance-pack-${new Date().toISOString().slice(0, 10)}.json`,
      {
        exportedAt: new Date().toISOString(),
        framework: 'Ghana Data Protection Act, 2012 (Act 843)',
        retentionYears: config.governance.auditLogRetentionYears,
        immutableHashVerification: true,
        records: filteredLogs,
      }
    );
    notify({ type: 'success', title: 'Compliance JSON pack exported' });
  };

  const columns: TableColumn<AuditLogRecord>[] = [
    {
      key: 'ref',
      label: 'Reference',
      sortable: true,
      sortValue: (r) => r.referenceId,
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#0B1336]">{r.referenceId}</p>
          <p className="text-[11px] text-[#64748B]">{r.category}</p>
        </div>
      ),
    },
    {
      key: 'timestamp',
      label: 'Timestamp (GMT)',
      sortable: true,
      sortValue: (r) => r.timestamp,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatDateTime(r.timestamp)}</span>,
    },
    {
      key: 'actor',
      label: 'Actor & Role',
      sortable: true,
      sortValue: (r) => r.actor,
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F172A]">{r.actor}</p>
          <p className="text-[11px] text-[#64748B]">{r.role}</p>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action & Resource',
      render: (r) => (
        <div>
          <p className="font-mono text-[11px] font-semibold text-[#0F172A]">{r.action}</p>
          <p className="text-[11px] text-[#64748B]">{r.resource}</p>
        </div>
      ),
    },
    {
      key: 'tenantAffected',
      label: 'Tenant / Scope',
      sortable: true,
      sortValue: (r) => r.tenantAffected,
      render: (r) => <span className="text-[#0F172A]">{r.tenantAffected}</span>,
    },
    {
      key: 'outcome',
      label: 'Outcome',
      render: (r) => <StatusBadge label={r.outcome} />,
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (r) => <StatusBadge label={r.severity} showIcon={false} />,
    },
    {
      key: 'inspect',
      label: 'Chain',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedAuditId(r.id);
          }}
          className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1336] hover:border-[#FF5B00]"
        >
          Inspect
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#0B1336] text-white">
              <Lock className="h-4 w-4 text-[#FF5B00]" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Immutable Platform Governance Audit Ledger
                </h2>
                <StatusBadge label="Append-Only Hash Chain" tone="success" />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                Every administrative lifecycle mutation, RBAC change, billing adjustment, and support authorization request is cryptographically chained (`checksum` → `previousChecksum`) and retained for{' '}
                <strong className="text-[#0F172A]">{config.governance.auditLogRetentionYears} years</strong> without silent deletion.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#FF5B00]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Ghana Data Protection Act (Act 843)
            </h3>
          </div>
          <p className="mt-1.5 text-xs text-[#64748B]">
            Compliance Mode:{' '}
            <strong className="text-[#16A34A]">
              {config.governance.ghanaAct843ComplianceMode ? 'Enforced' : 'Advisory'}
            </strong>{' '}
            · Dual-approval exports:{' '}
            <strong className="text-[#0F172A]">
              {config.governance.requireDualApprovalForExport ? 'Required' : 'Standard'}
            </strong>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1336] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1336] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#16204E]"
            >
              <FileJson className="h-3.5 w-3.5 text-[#FF5B00]" />
              <span>Act 843 JSON Pack</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-xs">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | AuditActionCategory)}
          className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
        >
          <option value="All">All Governance Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value as 'All' | AuditLogRecord['outcome'])}
          className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
        >
          <option value="All">All Outcomes</option>
          <option value="Success">Success</option>
          <option value="Denied">Denied</option>
          <option value="Failed">Failed</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'All' | AuditLogRecord['severity'])}
          className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
        >
          <option value="All">All Severities</option>
          <option value="Info">Info</option>
          <option value="Warning">Warning</option>
          <option value="High">High</option>
        </select>

        <div className="flex items-center gap-1.5">
          <span className="text-[#64748B]">From</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-md border border-[#E2E8F0] px-2 py-1 text-xs"
          />
          <span className="text-[#64748B]">To</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-md border border-[#E2E8F0] px-2 py-1 text-xs"
          />
        </div>

        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span className="tabular-nums">{filteredLogs.length} immutable entries</span>
        </span>
      </div>

      <PlatformDataTable
        rows={filteredLogs}
        columns={columns}
        searchPlaceholder="Search audit logs by actor, action, resource, or tenant..."
        searchFilter={(r, q) =>
          r.referenceId.toLowerCase().includes(q) ||
          r.actor.toLowerCase().includes(q) ||
          r.action.toLowerCase().includes(q) ||
          r.resource.toLowerCase().includes(q) ||
          r.tenantAffected.toLowerCase().includes(q)
        }
        onRowClick={(r) => setSelectedAuditId(r.id)}
      />

      <AuditRecordDrawer
        record={activeRecord}
        onClose={() => setSelectedAuditId(null)}
      />
    </div>
  );
}

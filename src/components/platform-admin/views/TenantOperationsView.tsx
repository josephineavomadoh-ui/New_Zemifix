'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  LifeBuoy,
  Users,
  X,
} from 'lucide-react';
import { InteractiveAreaChart } from '../components/PlatformCharts';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { usePlatformAdmin } from '../store';
import type { SupportPriority, SupportTicket, TenantRecord } from '../types';
import { formatDateTime, formatNumber } from '../utils';

export function TenantOperationsView() {
  const {
    tenants,
    selectedTenantId,
    setSelectedTenantId,
    createSupportTicket,
    navigateTo,
  } = usePlatformAdmin();

  const [usageFilter, setUsageFilter] = useState<'All' | 'Near Quota' | 'Attention Required'>('All');
  const [trendMetric, setTrendMetric] = useState<'activeUsers' | 'storageGb' | 'apiCallsK'>('activeUsers');
  const [escalateTenant, setEscalateTenant] = useState<TenantRecord | null>(null);
  const [escalateSubject, setEscalateSubject] = useState('');
  const [escalateCategory, setEscalateCategory] = useState<SupportTicket['category']>('Tenant configuration');
  const [escalatePriority, setEscalatePriority] = useState<SupportPriority>('High');
  const [escalateBody, setEscalateBody] = useState('');

  const inspectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) ?? tenants[0] ?? null,
    [tenants, selectedTenantId]
  );

  const usageAlerts = useMemo(() => {
    const alerts: Array<{
      id: string;
      tenant: TenantRecord;
      severity: 'Critical' | 'Warning';
      metric: string;
      detail: string;
    }> = [];

    for (const t of tenants) {
      const userPct = (t.usersCount / Math.max(t.userLimit, 1)) * 100;
      const storagePct = (t.storageUsedGb / Math.max(t.storageLimitGb, 1)) * 100;
      const apiPct = (t.apiCalls24h / Math.max(t.apiLimit24h, 1)) * 100;

      if (storagePct >= 85) {
        alerts.push({
          id: `${t.id}-storage`,
          tenant: t,
          severity: storagePct >= 92 ? 'Critical' : 'Warning',
          metric: `Storage ${storagePct.toFixed(0)}%`,
          detail: `${t.storageUsedGb} GB of ${t.storageLimitGb} GB used`,
        });
      }
      if (userPct >= 85) {
        alerts.push({
          id: `${t.id}-users`,
          tenant: t,
          severity: userPct >= 95 ? 'Critical' : 'Warning',
          metric: `Users ${userPct.toFixed(0)}%`,
          detail: `${t.usersCount} of ${t.userLimit} licensed seats allocated`,
        });
      }
      if (apiPct >= 85) {
        alerts.push({
          id: `${t.id}-api`,
          tenant: t,
          severity: apiPct >= 92 ? 'Critical' : 'Warning',
          metric: `API Quota ${apiPct.toFixed(0)}%`,
          detail: `${formatNumber(t.apiCalls24h)} / ${formatNumber(t.apiLimit24h)} daily calls`,
        });
      }
      if (t.status === 'Trial') {
        alerts.push({
          id: `${t.id}-trial`,
          tenant: t,
          severity: 'Warning',
          metric: 'Trial Expiry Window',
          detail: `Trial window closes ${t.renewalDate}`,
        });
      }
    }
    return alerts;
  }, [tenants]);

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (usageFilter === 'Attention Required') {
        return t.configStatus !== 'Verified' || t.status === 'Suspended' || t.status === 'Expired';
      }
      if (usageFilter === 'Near Quota') {
        return (
          t.usersCount / Math.max(t.userLimit, 1) >= 0.85 ||
          t.storageUsedGb / Math.max(t.storageLimitGb, 1) >= 0.85 ||
          t.apiCalls24h / Math.max(t.apiLimit24h, 1) >= 0.85
        );
      }
      return true;
    });
  }, [tenants, usageFilter]);

  const openEscalateModal = (tenant: TenantRecord) => {
    setEscalateTenant(tenant);
    setEscalateSubject(`Operational threshold review for ${tenant.tradingName}`);
    setEscalatePriority('High');
    setEscalateCategory('Tenant configuration');
    setEscalateBody(
      `Automated platform telemetry review for ${tenant.name} (${tenant.tenantCode}). Current allocation: Users ${tenant.usersCount}/${tenant.userLimit}, Storage ${tenant.storageUsedGb}/${tenant.storageLimitGb} GB, API 24h ${formatNumber(tenant.apiCalls24h)}/${formatNumber(tenant.apiLimit24h)}.`
    );
  };

  const handleSubmitEscalation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateTenant || !escalateSubject.trim()) return;
    const created = createSupportTicket({
      tenantId: escalateTenant.id,
      subject: escalateSubject.trim(),
      category: escalateCategory,
      priority: escalatePriority,
      body: escalateBody.trim(),
    });
    setEscalateTenant(null);
    navigateTo({ workspace: 'support', selectedTicketId: created.id });
  };

  const columns: TableColumn<TenantRecord>[] = [
    {
      key: 'tenant',
      label: 'Tenant Organization',
      sortable: true,
      sortValue: (r) => r.tradingName,
      render: (r) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{r.tradingName}</p>
          <p className="font-mono text-[11px] text-[#64748B]">
            {r.tenantCode} · {r.planName}
          </p>
        </div>
      ),
    },
    {
      key: 'users',
      label: 'Users / Limit',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.usersCount / Math.max(r.userLimit, 1),
      render: (r) => {
        const pct = Math.round((r.usersCount / Math.max(r.userLimit, 1)) * 100);
        return (
          <div className="text-right tabular-nums">
            <span className="font-semibold text-[#0F172A]">
              {r.usersCount} / {r.userLimit}
            </span>
            <span className={`ml-1.5 text-[11px] ${pct >= 85 ? 'font-semibold text-[#D97706]' : 'text-[#64748B]'}`}>
              ({pct}%)
            </span>
          </div>
        );
      },
    },
    {
      key: 'branches',
      label: 'Branches / Limit',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.branchesCount,
      render: (r) => (
        <span className="tabular-nums text-[#0F172A]">
          {r.branchesCount} / {r.branchLimit}
        </span>
      ),
    },
    {
      key: 'storage',
      label: 'Storage Used',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.storageUsedGb / Math.max(r.storageLimitGb, 1),
      render: (r) => {
        const pct = Math.round((r.storageUsedGb / Math.max(r.storageLimitGb, 1)) * 100);
        return (
          <div className="text-right tabular-nums">
            <span className="font-medium text-[#0F172A]">
              {r.storageUsedGb} / {r.storageLimitGb} GB
            </span>
            <span className={`ml-1.5 text-[11px] ${pct >= 85 ? 'font-semibold text-[#DC2626]' : 'text-[#64748B]'}`}>
              ({pct}%)
            </span>
          </div>
        );
      },
    },
    {
      key: 'api',
      label: 'API Calls (24h)',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.apiCalls24h,
      render: (r) => (
        <span className="tabular-nums text-[#0F172A]">
          {formatNumber(r.apiCalls24h)}{' '}
          <span className="text-[11px] text-[#64748B]">/ {formatNumber(r.apiLimit24h)}</span>
        </span>
      ),
    },
    {
      key: 'uptime',
      label: 'Uptime',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.uptimePct,
      render: (r) => <span className="tabular-nums font-medium text-[#16A34A]">{r.uptimePct.toFixed(2)}%</span>,
    },
    {
      key: 'configStatus',
      label: 'Config Status',
      sortable: true,
      sortValue: (r) => r.configStatus,
      render: (r) => <StatusBadge label={r.configStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setSelectedTenantId(r.id)}
            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B1336] hover:border-[#FF5B00]"
          >
            Trend
          </button>
          <button
            type="button"
            onClick={() => openEscalateModal(r)}
            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#FF5B00] hover:bg-orange-50"
          >
            Escalate
          </button>
        </div>
      ),
    },
  ];

  const chartData = useMemo(() => {
    if (!inspectedTenant) return [];
    return inspectedTenant.usageHistory.map((h) => ({
      label: h.month,
      value: h[trendMetric],
    }));
  }, [inspectedTenant, trendMetric]);

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Licensed Tenant Users</span>
            <Users className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatNumber(tenants.reduce((acc, t) => acc + t.usersCount, 0))}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {formatNumber(tenants.reduce((acc, t) => acc + t.activeUsersCount, 0))} active in last 30d
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Aggregate Storage Used</span>
            <HardDrive className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {tenants.reduce((acc, t) => acc + t.storageUsedGb, 0).toFixed(1)} GB
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Across {formatNumber(tenants.reduce((acc, t) => acc + t.assetsCount, 0))} managed CMMS assets
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">24h API Throughput</span>
            <Cpu className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatNumber(tenants.reduce((acc, t) => acc + t.apiCalls24h, 0))}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">Simulated multi-tenant telemetry window</p>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Quota & Expiry Alerts</span>
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{usageAlerts.length}</p>
          <p className="mt-1 text-[11px] text-[#64748B]">Tenants at or above 85% threshold</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Quota & Operational Alerts</h2>
            <span className="text-xs text-[#64748B] tabular-nums">{usageAlerts.length} active</span>
          </div>
          <div className="max-h-[300px] divide-y divide-[#E2E8F0] overflow-y-auto rounded-md border border-[#E2E8F0]">
            {usageAlerts.map((al) => (
              <div key={al.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge label={al.severity} />
                    <span className="truncate font-semibold text-[#0F172A]">{al.tenant.tradingName}</span>
                  </div>
                  <p className="mt-1 text-[#64748B]">
                    <span className="font-medium text-[#0F172A]">{al.metric}</span> · {al.detail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEscalateModal(al.tenant)}
                  className="shrink-0 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B1336] hover:border-[#FF5B00] hover:text-[#FF5B00]"
                >
                  Escalate
                </button>
              </div>
            ))}
          </div>
        </div>

        {inspectedTenant && (
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-3">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#FF5B00]" />
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    6-Month Usage Trend: {inspectedTenant.tradingName}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {inspectedTenant.tenantCode} · Last admin activity {formatDateTime(inspectedTenant.lastAdminActivity)} ·{' '}
                  {formatNumber(inspectedTenant.loginCount30d)} logins (30d)
                </p>
              </div>
              <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
                {(
                  [
                    { key: 'activeUsers', label: 'Active Users' },
                    { key: 'storageGb', label: 'Storage (GB)' },
                    { key: 'apiCallsK', label: 'API Calls (K)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTrendMetric(tab.key)}
                    className={`rounded px-2.5 py-1 font-medium transition-colors ${
                      trendMetric === tab.key
                        ? 'bg-[#0B1336] text-white'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <InteractiveAreaChart
              data={chartData}
              stroke="#0B1336"
              valueFormatter={(v) =>
                trendMetric === 'storageGb'
                  ? `${v} GB`
                  : trendMetric === 'apiCallsK'
                  ? `${v}k calls`
                  : `${v} users`
              }
            />

            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-4 text-xs sm:grid-cols-4">
              {[
                { label: 'Isolation Mode', value: inspectedTenant.provisioningMethod, ok: true },
                { label: 'Config Verification', value: inspectedTenant.configStatus, ok: inspectedTenant.configStatus === 'Verified' },
                { label: 'Work Orders', value: formatNumber(inspectedTenant.workOrdersCount), ok: true },
                { label: 'Assets Registered', value: formatNumber(inspectedTenant.assetsCount), ok: true },
              ].map((item) => (
                <div key={item.label} className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                  <p className="text-[11px] text-[#64748B]">{item.label}</p>
                  <p className="mt-0.5 flex items-center gap-1 font-semibold text-[#0F172A] tabular-nums">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${item.ok ? 'text-[#16A34A]' : 'text-[#D97706]'}`} />
                    <span className="truncate">{item.value}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <PlatformDataTable
        rows={filteredTenants}
        columns={columns}
        searchPlaceholder="Search tenant by name, code, or plan..."
        searchFilter={(row, q) =>
          row.name.toLowerCase().includes(q) ||
          row.tradingName.toLowerCase().includes(q) ||
          row.tenantCode.toLowerCase().includes(q) ||
          row.planName.toLowerCase().includes(q)
        }
        onRowClick={(row) => setSelectedTenantId(row.id)}
        toolbarExtra={
          <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
            {(['All', 'Near Quota', 'Attention Required'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setUsageFilter(f)}
                className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  usageFilter === f ? 'bg-[#0B1336] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        }
      />

      {escalateTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <form
            onSubmit={handleSubmitEscalation}
            className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <LifeBuoy className="h-4 w-4 text-[#FF5B00]" />
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Escalate Tenant Issue — {escalateTenant.tradingName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEscalateTenant(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Ticket Subject</label>
                <input
                  required
                  value={escalateSubject}
                  onChange={(e) => setEscalateSubject(e.target.value)}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Category</label>
                  <select
                    value={escalateCategory}
                    onChange={(e) => setEscalateCategory(e.target.value as SupportTicket['category'])}
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    <option value="Tenant configuration">Tenant configuration</option>
                    <option value="Technical issues">Technical issues</option>
                    <option value="Billing">Billing</option>
                    <option value="Data issues">Data issues</option>
                    <option value="Security concerns">Security concerns</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Priority</label>
                  <select
                    value={escalatePriority}
                    onChange={(e) => setEscalatePriority(e.target.value as SupportPriority)}
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Diagnostic Context</label>
                <textarea
                  rows={3}
                  required
                  value={escalateBody}
                  onChange={(e) => setEscalateBody(e.target.value)}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setEscalateTenant(null)}
                className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
              >
                Create Escalated Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

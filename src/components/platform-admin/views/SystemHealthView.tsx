'use client';

import React from 'react';
import { Activity, Cpu, Database, HardDrive, RefreshCw, Server, Terminal } from 'lucide-react';
import { HorizontalDistributionBars, InteractiveAreaChart } from '../components/PlatformCharts';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { API_LATENCY_SERIES, REQUEST_VOLUME_SERIES } from '../mockData';
import { usePlatformAdmin } from '../store';
import type { BackgroundJobFailure, PlatformServiceStatus } from '../types';
import { formatDateTime, formatNumber } from '../utils';

const DEPLOYMENTS = [
  { id: 'rel-1', version: 'rel-2026.11.4', environment: 'eu-west1-prod', deployedAt: '2026-11-24T04:15:00Z', author: 'Ama Darko', summary: 'Tenant schema pool tuning & audit hash verification' },
  { id: 'rel-2', version: 'rel-2026.11.3', environment: 'accra-relay-01', deployedAt: '2026-11-21T22:10:00Z', author: 'Ama Darko', summary: 'Ghana SMS carrier failover route update' },
  { id: 'rel-3', version: 'rel-2026.11.2', environment: 'eu-west1-prod', deployedAt: '2026-11-18T03:40:00Z', author: 'Yaw Kyei-Baffour', summary: 'TOTP clock-drift tolerance & strict RLS checks' },
];

export function SystemHealthView() {
  const { services, failedJobs, updateServiceState, retryBackgroundJob } = usePlatformAdmin();

  const operationalCount = services.filter((s) => s.status === 'Operational').length;
  const avgLatency = Math.round(
    services.reduce((acc, s) => acc + s.latencyMs, 0) / Math.max(services.length, 1)
  );

  const jobColumns: TableColumn<BackgroundJobFailure>[] = [
    {
      key: 'jobName',
      label: 'Worker Job',
      sortable: true,
      sortValue: (r) => r.jobName,
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#0B1336]">{r.jobName}</p>
          <p className="text-[11px] text-[#64748B]">Queue: {r.queue}</p>
        </div>
      ),
    },
    {
      key: 'tenantCode',
      label: 'Tenant Code',
      render: (r) => <span className="font-mono text-[#0F172A]">{r.tenantCode}</span>,
    },
    {
      key: 'errorSummary',
      label: 'Error Summary',
      render: (r) => <span className="text-[#64748B]">{r.errorSummary}</span>,
    },
    {
      key: 'attempts',
      label: 'Attempts',
      align: 'right',
      render: (r) => <span className="tabular-nums font-medium text-[#0F172A]">{r.attempts}</span>,
    },
    {
      key: 'failedAt',
      label: 'Timestamp',
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatDateTime(r.failedAt)}</span>,
    },
    {
      key: 'status',
      label: 'State',
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'action',
      label: 'Action',
      render: (r) =>
        r.status === 'Resolved' ? (
          <span className="text-[11px] text-[#64748B]">Completed</span>
        ) : (
          <button
            type="button"
            onClick={() => retryBackgroundJob(r.id)}
            className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1336] hover:border-[#FF5B00] hover:text-[#FF5B00]"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry Job</span>
          </button>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
        <div>
          <strong>Simulated Platform Telemetry & Operations View:</strong> Infrastructure health metrics, latency series, and worker retries shown here represent demonstration telemetry for prototype control-plane validation.
        </div>
        <span className="font-mono font-semibold tabular-nums">
          {operationalCount}/{services.length} Services Operational
        </span>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Mean Service Latency</span>
            <Activity className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{avgLatency} ms</p>
          <p className="mt-1 text-[11px] text-[#64748B]">Target SLA ceiling: &lt; 150 ms</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Database Query p95</span>
            <Database className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">11.4 ms</p>
          <p className="mt-1 text-[11px] text-[#16A34A]">PostgreSQL HA cluster nominal</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Active Platform Sessions</span>
            <Server className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{formatNumber(1748)}</p>
          <p className="mt-1 text-[11px] text-[#64748B]">Across 14 multi-tenant organizations</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Platform Error Rate</span>
            <Cpu className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">0.27%</p>
          <p className="mt-1 text-[11px] text-[#64748B]">Driven by Ghana SMS relay retries</p>
        </div>
      </section>

      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">Core Platform Services</h2>
          <span className="text-xs text-[#64748B]">Use status selector to simulate operational states</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {services.map((svc) => (
            <div key={svc.id} className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-[#0F172A]">{svc.name}</span>
                <StatusBadge label={svc.status} />
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                {svc.region} · {svc.version}
              </p>
              <div className="mt-3 flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                <span>Uptime: {svc.uptimePct.toFixed(2)}%</span>
                <span>{svc.latencyMs}ms · {svc.errorRatePct}% err</span>
              </div>
              <div className="mt-2.5 border-t border-[#E2E8F0] pt-2">
                <select
                  aria-label={`Simulate state for ${svc.name}`}
                  value={svc.status}
                  onChange={(e) =>
                    updateServiceState(svc.id, e.target.value as PlatformServiceStatus['status'])
                  }
                  className="w-full rounded border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] text-[#0F172A]"
                >
                  <option value="Operational">Operational</option>
                  <option value="Degraded">Degraded</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">API Response Latency (ms, Today GMT)</h3>
          <p className="mb-3 text-xs text-[#64748B]">P95 gateway latency across control plane & tenant routes</p>
          <InteractiveAreaChart
            data={API_LATENCY_SERIES}
            stroke="#0B1336"
            valueFormatter={(v) => `${v} ms`}
          />
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">Hourly Request Volume</h3>
          <p className="mb-3 text-xs text-[#64748B]">Authenticated API & PWA sync requests per hour</p>
          <InteractiveAreaChart
            data={REQUEST_VOLUME_SERIES}
            stroke="#FF5B00"
            valueFormatter={(v) => `${formatNumber(v)} req`}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[#0B1336]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">Cluster Resource Utilization</h3>
          </div>
          <HorizontalDistributionBars
            items={[
              { label: 'App Node CPU Utilization', value: 42, color: '#0B1336', sublabel: '16 vCPU pool' },
              { label: 'Memory Allocation', value: 64, color: '#FF5B00', sublabel: '41 / 64 GB' },
              { label: 'Object Storage Volume', value: 58, color: '#2563EB', sublabel: '2.9 / 5.0 TB' },
              { label: 'PostgreSQL Connection Pool', value: 39, color: '#16A34A', sublabel: '78 / 200 conns' },
            ]}
            formatter={(v) => `${v}%`}
          />
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#0B1336]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">Recent Release & Deployment History</h3>
          </div>
          <div className="divide-y divide-[#E2E8F0] rounded-md border border-[#E2E8F0]">
            {DEPLOYMENTS.map((dep) => (
              <div key={dep.id} className="px-4 py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#0B1336]">{dep.version}</span>
                  <span className="font-mono text-[11px] text-[#64748B]">{dep.environment}</span>
                </div>
                <p className="mt-1 text-[#0F172A]">{dep.summary}</p>
                <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  {dep.author} · {formatDateTime(dep.deployedAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#0F172A]">Background Worker & Queue Exceptions</h3>
        <PlatformDataTable
          rows={failedJobs}
          columns={jobColumns}
          searchPlaceholder="Search background job or tenant code..."
          searchFilter={(r, q) =>
            r.jobName.toLowerCase().includes(q) ||
            r.tenantCode.toLowerCase().includes(q) ||
            r.errorSummary.toLowerCase().includes(q)
          }
        />
      </section>
    </div>
  );
}

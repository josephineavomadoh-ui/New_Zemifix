'use client';

import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  Receipt,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  DonutBreakdownChart,
  GroupedBarChart,
  HorizontalDistributionBars,
  InteractiveAreaChart,
} from '../components/PlatformCharts';
import { PlatformKpiCard } from '../components/PlatformKpiCard';
import { StatusBadge } from '../components/StatusBadge';
import { MRR_TREND_SERIES, REGISTRATION_VS_CHURN_SERIES } from '../mockData';
import { usePlatformAdmin } from '../store';
import { formatDateTime, formatGhs, formatNumber } from '../utils';

export function PlatformOverviewView() {
  const {
    tenants,
    platformUsers,
    lifecycleItems,
    invoices,
    services,
    auditLogs,
    onboardingApps,
    securityEvents,
    tickets,
    navigateTo,
  } = usePlatformAdmin();

  const totalCompanies = tenants.length;
  const activeCompanies = tenants.filter((t) => t.status === 'Active').length;
  const trialCompanies = tenants.filter((t) => t.status === 'Trial').length;
  const suspendedCompanies = tenants.filter((t) => t.status === 'Suspended').length;
  const totalUsers = tenants.reduce((acc, t) => acc + t.usersCount, 0) + platformUsers.length;
  const activeSubscriptions = lifecycleItems.filter(
    (s) => s.status === 'Active' || s.status === 'Pending Renewal' || s.status === 'Pending Upgrade'
  ).length;
  const mrrGhs = tenants
    .filter((t) => t.status === 'Active')
    .reduce((acc, t) => acc + t.monthlyValueGhs, 0);
  const outstandingPaymentsGhs = invoices
    .filter((i) => i.status === 'Pending' || i.status === 'Overdue' || i.status === 'Failed')
    .reduce((acc, i) => acc + i.amountGhs, 0);

  const degradedServices = services.filter((s) => s.status !== 'Operational');
  const overallPlatformStatus =
    services.some((s) => s.status === 'Critical')
      ? 'Critical'
      : degradedServices.length > 0
      ? 'Degraded'
      : 'Operational';

  const industryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tenants) {
      map.set(t.industry, (map.get(t.industry) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, value], i) => ({
        label,
        value,
        color: i % 2 === 0 ? '#0B1336' : '#FF5B00',
      }))
      .sort((a, b) => b.value - a.value);
  }, [tenants]);

  const planDistribution = useMemo(() => {
    const colors: Record<string, string> = {
      Enterprise: '#0B1336',
      Business: '#FF5B00',
      Professional: '#2563EB',
      Starter: '#16A34A',
      'Free Trial': '#D97706',
    };
    const map = new Map<string, number>();
    for (const t of tenants) {
      map.set(t.planName, (map.get(t.planName) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([label, value]) => ({
      label,
      value,
      color: colors[label] ?? '#64748B',
    }));
  }, [tenants]);

  const statusDistribution = useMemo(() => {
    const colors: Record<string, string> = {
      Active: '#16A34A',
      Trial: '#D97706',
      'Pending Onboarding': '#2563EB',
      Suspended: '#DC2626',
      Expired: '#9333EA',
      Cancelled: '#64748B',
    };
    const map = new Map<string, number>();
    for (const t of tenants) {
      map.set(t.status, (map.get(t.status) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([label, value]) => ({
      label,
      value,
      color: colors[label] ?? '#64748B',
    }));
  }, [tenants]);

  const regionBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tenants) {
      const key = `${t.region}, ${t.country}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value, color: '#0B1336' }))
      .sort((a, b) => b.value - a.value);
  }, [tenants]);

  const attentionItems = useMemo(() => {
    const items: Array<{
      id: string;
      severity: 'Critical' | 'Warning';
      title: string;
      detail: string;
      actionLabel: string;
      onAction: () => void;
    }> = [];

    const openSec = securityEvents.find((s) => s.status !== 'Resolved' && s.severity === 'Critical');
    if (openSec) {
      items.push({
        id: 'att-sec',
        severity: 'Critical',
        title: `${openSec.reference}: ${openSec.eventType}`,
        detail: `${openSec.tenantName ?? 'Platform'} · ${openSec.actor}`,
        actionLabel: 'Investigate Incident',
        onAction: () => navigateTo({ workspace: 'security', selectedSecurityId: openSec.id }),
      });
    }

    const overdueInv = invoices.find((i) => i.status === 'Overdue' || i.status === 'Failed');
    if (overdueInv) {
      items.push({
        id: 'att-inv',
        severity: 'Critical',
        title: `${overdueInv.invoiceNumber} (${overdueInv.status})`,
        detail: `${overdueInv.tenantName} · ${formatGhs(overdueInv.amountGhs)}`,
        actionLabel: 'Review Billing',
        onAction: () => navigateTo('billing'),
      });
    }

    const nearQuota = tenants.find(
      (t) =>
        t.storageUsedGb / Math.max(t.storageLimitGb, 1) >= 0.9 ||
        t.usersCount / Math.max(t.userLimit, 1) >= 0.9
    );
    if (nearQuota) {
      items.push({
        id: 'att-quota',
        severity: 'Warning',
        title: `${nearQuota.tradingName} approaching resource limits`,
        detail: `Users ${nearQuota.usersCount}/${nearQuota.userLimit} · Storage ${nearQuota.storageUsedGb}/${nearQuota.storageLimitGb} GB`,
        actionLabel: 'Inspect Telemetry',
        onAction: () => navigateTo({ workspace: 'tenant-ops', selectedTenantId: nearQuota.id }),
      });
    }

    const escalatedTicket = tickets.find((t) => t.status === 'Escalated' || t.priority === 'Critical');
    if (escalatedTicket) {
      items.push({
        id: 'att-tkt',
        severity: 'Warning',
        title: `Escalated Ticket ${escalatedTicket.ticketCode}`,
        detail: `${escalatedTicket.tenantName} · ${escalatedTicket.subject}`,
        actionLabel: 'Open Ticket',
        onAction: () => navigateTo({ workspace: 'support', selectedTicketId: escalatedTicket.id }),
      });
    }

    if (degradedServices.length > 0) {
      items.push({
        id: 'att-svc',
        severity: 'Warning',
        title: `${degradedServices[0].name} is ${degradedServices[0].status}`,
        detail: `Latency ${degradedServices[0].latencyMs}ms · Error rate ${degradedServices[0].errorRatePct}%`,
        actionLabel: 'System Health',
        onAction: () => navigateTo('system-health'),
      });
    }

    const pendingOnb = onboardingApps.find((o) => o.stage === 'Approved' || o.stage === 'Documents Under Review');
    if (pendingOnb) {
      items.push({
        id: 'att-onb',
        severity: 'Warning',
        title: `Onboarding ${pendingOnb.referenceCode} awaiting action`,
        detail: `${pendingOnb.companyName} · Stage: ${pendingOnb.stage}`,
        actionLabel: 'Review Application',
        onAction: () => navigateTo({ workspace: 'onboarding', selectedOnboardingId: pendingOnb.id }),
      });
    }

    return items;
  }, [securityEvents, invoices, tenants, tickets, degradedServices, onboardingApps, navigateTo]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
          <span className="font-semibold text-[#0B1336]">Demonstration Control Plane</span>
          <span aria-hidden="true">·</span>
          <span>
            Showing realistic multi-tenant demonstration figures (separate from live production tenant databases)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('onboarding')}
            className="rounded-md bg-[#FF5B00] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#E65200] whitespace-nowrap"
          >
            Review Onboarding Queue
          </button>
          <button
            type="button"
            onClick={() => navigateTo('tenants')}
            className="rounded-md border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
          >
            Manage Tenants
          </button>
        </div>
      </div>

      <section aria-label="Platform Executive KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PlatformKpiCard
          title="Total Registered Companies"
          value={totalCompanies}
          comparisonLabel="vs. 12 last month"
          percentChange={16.7}
          trend="up"
          icon={Building2}
          onClick={() => navigateTo({ workspace: 'tenants', tenantStatusFilter: 'All' })}
          actionHint="All tenants"
        />
        <PlatformKpiCard
          title="Active Companies"
          value={activeCompanies}
          comparisonLabel="vs. 7 last month"
          percentChange={14.3}
          trend="up"
          icon={CheckCircle2}
          onClick={() => navigateTo({ workspace: 'tenants', tenantStatusFilter: 'Active' })}
          actionHint="View active"
        />
        <PlatformKpiCard
          title="Trial Companies"
          value={trialCompanies}
          comparisonLabel="38.5% trial-to-paid avg"
          percentChange={12.5}
          trend="up"
          icon={UserCheck}
          onClick={() => navigateTo({ workspace: 'tenants', tenantStatusFilter: 'Trial' })}
          actionHint="View trials"
        />
        <PlatformKpiCard
          title="Suspended Companies"
          value={suspendedCompanies}
          comparisonLabel="Delinquency / compliance hold"
          percentChange={0.0}
          trend="flat"
          trendPolarity="negative-good"
          icon={PauseCircle}
          onClick={() => navigateTo({ workspace: 'tenants', tenantStatusFilter: 'Suspended' })}
          actionHint="Review holds"
        />
        <PlatformKpiCard
          title="Total Platform Users"
          value={formatNumber(totalUsers)}
          comparisonLabel="Tenant staff + 7 platform admins"
          percentChange={9.8}
          trend="up"
          icon={Users}
          onClick={() => navigateTo('tenant-ops')}
          actionHint="Usage telemetry"
        />
        <PlatformKpiCard
          title="Active Subscriptions"
          value={activeSubscriptions}
          comparisonLabel="94.2% gross retention"
          percentChange={11.1}
          trend="up"
          icon={CreditCard}
          onClick={() => navigateTo('subscriptions')}
          actionHint="Manage plans"
        />
        <PlatformKpiCard
          title="Monthly Recurring Revenue"
          value={formatGhs(mrrGhs)}
          comparisonLabel="vs. GHS 81,600 prior month"
          percentChange={7.0}
          trend="up"
          icon={TrendingUp}
          onClick={() => navigateTo('executive-insights')}
          actionHint="Revenue view"
        />
        <PlatformKpiCard
          title="Outstanding Payments"
          value={formatGhs(outstandingPaymentsGhs)}
          comparisonLabel="3 open / overdue / failed invoices"
          percentChange={-18.4}
          trend="down"
          trendPolarity="negative-good"
          icon={Receipt}
          onClick={() => navigateTo('billing')}
          actionHint="Open ledger"
        />
      </section>

      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Platform Infrastructure & Service Health</h2>
            <StatusBadge label={overallPlatformStatus} />
            <span className="text-xs text-[#64748B]">
              Recent deployment: <strong className="font-mono text-[#0F172A]">rel-2026.11.4</strong> (Verified)
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('system-health')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B00] hover:underline"
          >
            <span>Open System Health Console</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {services.slice(0, 6).map((svc) => (
            <div
              key={svc.id}
              className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Activity className="h-3.5 w-3.5 text-[#0B1336]" />
                <StatusBadge label={svc.status} />
              </div>
              <p className="mt-2 truncate text-xs font-semibold text-[#0F172A]" title={svc.name}>
                {svc.name}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                {svc.uptimePct.toFixed(2)}% uptime · {svc.latencyMs}ms
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Monthly Recurring Revenue Trend (GHS)</h2>
              <p className="text-xs text-[#64748B]">
                6-month subscription run-rate · Trial-to-paid conversion at 38.5%
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#16A34A] tabular-nums">+49.6% 6M</span>
          </div>
          <InteractiveAreaChart
            data={MRR_TREND_SERIES}
            stroke="#FF5B00"
            valueFormatter={(v) => formatGhs(v)}
          />
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">Tenant Registrations vs. Upgrades & Cancellations</h2>
            <p className="text-xs text-[#64748B]">
              Monthly cohort movement across active subscription tiers
            </p>
          </div>
          <GroupedBarChart
            data={REGISTRATION_VS_CHURN_SERIES}
            series={[
              { key: 'registrations', label: 'New Registrations', color: '#0B1336' },
              { key: 'upgrades', label: 'Plan Upgrades', color: '#FF5B00' },
              { key: 'cancellations', label: 'Cancellations', color: '#DC2626' },
            ]}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-[#0F172A]">Tenant Distribution by Industry</h2>
          <HorizontalDistributionBars items={industryBreakdown} />
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-6">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">Distribution by Subscription Plan</h2>
            <DonutBreakdownChart
              data={planDistribution}
              centreValue={String(totalCompanies)}
              centreLabel="Tenants"
            />
          </div>
          <div className="border-t border-[#E2E8F0] pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              By Region & Country
            </h3>
            <HorizontalDistributionBars items={regionBreakdown} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
              <h2 className="text-sm font-semibold text-[#0F172A]">Critical Attention Panel</h2>
            </div>
            <span className="text-xs text-[#64748B] tabular-nums">{attentionItems.length} active items</span>
          </div>

          <div className="divide-y divide-[#E2E8F0] rounded-md border border-[#E2E8F0]">
            {attentionItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge label={item.severity} />
                    <span className="font-semibold text-[#0F172A] truncate">{item.title}</span>
                  </div>
                  <p className="mt-1 text-[#64748B] truncate">{item.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={item.onAction}
                  className="shrink-0 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1336] hover:border-[#FF5B00] hover:text-[#FF5B00]"
                >
                  {item.actionLabel}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Recent Platform Activities</h2>
            <button
              type="button"
              onClick={() => navigateTo('audit')}
              className="text-xs font-semibold text-[#FF5B00] hover:underline"
            >
              Audit Ledger
            </button>
          </div>
          <div className="space-y-3">
            {auditLogs.slice(0, 5).map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => navigateTo({ workspace: 'audit', selectedAuditId: log.id })}
                className="block w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left text-xs transition-colors hover:border-[#0B1336]/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#0B1336] truncate">
                    {log.action}
                  </span>
                  <StatusBadge label={log.outcome} showIcon={false} />
                </div>
                <p className="mt-1 truncate text-[#0F172A]">{log.tenantAffected}</p>
                <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  {log.actor} · {formatDateTime(log.timestamp)}
                </p>
              </button>
            ))}
          </div>

          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <h3 className="mb-2.5 text-xs font-semibold text-[#0F172A]">Tenant Account Status Breakdown</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {statusDistribution.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between rounded border border-[#E2E8F0] px-2.5 py-1.5"
                >
                  <span className="flex items-center gap-1.5 truncate text-[#64748B]">
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

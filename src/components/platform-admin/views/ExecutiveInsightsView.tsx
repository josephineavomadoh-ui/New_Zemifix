'use client';

import React, { useMemo, useState } from 'react';
import { Download, Eye, Lock, TrendingUp } from 'lucide-react';
import {
  DonutBreakdownChart,
  GroupedBarChart,
  HorizontalDistributionBars,
  InteractiveAreaChart,
} from '../components/PlatformCharts';
import { StatusBadge } from '../components/StatusBadge';
import { MRR_TREND_SERIES, REGISTRATION_VS_CHURN_SERIES } from '../mockData';
import { usePlatformAdmin } from '../store';
import { downloadCsv, formatGhs, formatShortDate } from '../utils';

type ReportingPeriod = '30D' | 'QTD' | 'YTD' | 'Annual';

export function ExecutiveInsightsView() {
  const { tenants, invoices, lifecycleItems, notify } = usePlatformAdmin();
  const [period, setPeriod] = useState<ReportingPeriod>('QTD');

  const multiplier = period === '30D' ? 1 : period === 'QTD' ? 3 : period === 'YTD' ? 11 : 12;

  const activeMrr = tenants
    .filter((t) => t.status === 'Active')
    .reduce((sum, t) => sum + t.monthlyValueGhs, 0);
  const arr = activeMrr * 12;
  const periodRevenue = activeMrr * multiplier;
  const activeCount = Math.max(tenants.filter((t) => t.status === 'Active').length, 1);
  const arpt = Math.round(activeMrr / activeCount);
  const outstandingTotal = invoices
    .filter((i) => i.status === 'Pending' || i.status === 'Overdue' || i.status === 'Failed')
    .reduce((sum, i) => sum + i.amountGhs, 0);

  const revenueByPlan = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tenants.filter((x) => x.status === 'Active')) {
      map.set(t.planName, (map.get(t.planName) ?? 0) + t.monthlyValueGhs);
    }
    return Array.from(map.entries())
      .map(([label, value], i) => ({
        label,
        value,
        color: i === 0 ? '#0B1336' : i === 1 ? '#FF5B00' : '#2563EB',
      }))
      .sort((a, b) => b.value - a.value);
  }, [tenants]);

  const revenueByIndustry = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tenants.filter((x) => x.status === 'Active')) {
      map.set(t.industry, (map.get(t.industry) ?? 0) + t.monthlyValueGhs);
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value, color: '#0B1336' }))
      .sort((a, b) => b.value - a.value);
  }, [tenants]);

  const planShare = useMemo(() => {
    const colors: Record<string, string> = {
      Enterprise: '#0B1336',
      Business: '#FF5B00',
      Professional: '#2563EB',
      Starter: '#16A34A',
      'Free Trial': '#D97706',
    };
    const map = new Map<string, number>();
    for (const s of lifecycleItems) {
      map.set(s.planName, (map.get(s.planName) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([label, value]) => ({
      label,
      value,
      color: colors[label] ?? '#64748B',
    }));
  }, [lifecycleItems]);

  const renewalPipeline = lifecycleItems.filter(
    (s) => s.status === 'Active' || s.status === 'Pending Renewal' || s.status === 'Pending Upgrade'
  );

  const handleExportReport = (reportName: string) => {
    downloadCsv(
      `zemifix-${reportName.toLowerCase().replace(/\s+/g, '-')}-${period.toLowerCase()}.csv`,
      ['Report Type', 'Period', 'Metric', 'Value', 'Classification'],
      [
        [reportName, period, 'Monthly Recurring Revenue (GHS)', activeMrr, 'Demonstration Estimate'],
        [reportName, period, 'Annualized Run Rate (GHS)', arr, 'Demonstration Estimate'],
        [reportName, period, 'Period Subscription Revenue (GHS)', periodRevenue, 'Demonstration Estimate'],
        [reportName, period, 'Average Revenue Per Tenant (GHS)', arpt, 'Demonstration Estimate'],
        [reportName, period, 'Customer Retention Rate (%)', '94.2%', 'Demonstration Estimate'],
        [reportName, period, 'Monthly Churn Rate (%)', '2.1%', 'Demonstration Estimate'],
        [reportName, period, 'Trial Conversion Rate (%)', '38.5%', 'Demonstration Estimate'],
      ]
    );
    notify({
      type: 'success',
      title: `Exported ${reportName} (${period})`,
      description: 'CSV marked clearly as demonstration intelligence estimate.',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-semibold text-[#0B1336]">
            <Eye className="h-3.5 w-3.5" />
            Read-Only Executive View
          </span>
          <span>
            Projections, LTV, and retention figures are illustrative estimates and not audited statutory financial statements.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
            {(['30D', 'QTD', 'YTD', 'Annual'] as ReportingPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded px-3 py-1 font-medium transition-colors ${
                  period === p ? 'bg-[#0B1336] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleExportReport('Executive Summary')}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">Monthly Recurring Revenue (MRR)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{formatGhs(activeMrr)}</p>
          <p className="mt-1 text-[11px] text-[#16A34A] tabular-nums">+7.0% MoM · Demonstration figure</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">Annual Recurring Revenue (ARR Est.)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{formatGhs(arr)}</p>
          <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
            {period} Cumulative Est.: {formatGhs(periodRevenue)}
          </p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">Avg Revenue Per Tenant (ARPT)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{formatGhs(arpt)}</p>
          <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
            Est. Customer LTV: {formatGhs(arpt * 28)} (Estimate)
          </p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">Retention · Churn · Trial Conversion</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">94.2%</p>
          <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
            Churn 2.1% · Trial-to-Paid 38.5%
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Subscription Revenue Growth Curve</h2>
              <p className="text-xs text-[#64748B]">Monthly recurring run-rate trajectory (GHS)</p>
            </div>
            <TrendingUp className="h-4 w-4 text-[#FF5B00]" />
          </div>
          <InteractiveAreaChart
            data={MRR_TREND_SERIES}
            stroke="#0B1336"
            valueFormatter={(v) => formatGhs(v)}
          />
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">Tenant Acquisition & Expansion Trend</h2>
            <p className="text-xs text-[#64748B]">Registrations, plan upgrades, and cancellations</p>
          </div>
          <GroupedBarChart
            data={REGISTRATION_VS_CHURN_SERIES}
            series={[
              { key: 'registrations', label: 'New Acquisitions', color: '#0B1336' },
              { key: 'upgrades', label: 'Expansions', color: '#FF5B00' },
              { key: 'cancellations', label: 'Churn', color: '#DC2626' },
            ]}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-[#0F172A]">Revenue by Subscription Plan</h2>
          <HorizontalDistributionBars items={revenueByPlan} formatter={(v) => formatGhs(v)} />
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-[#0F172A]">Revenue by Industry</h2>
          <HorizontalDistributionBars items={revenueByIndustry} formatter={(v) => formatGhs(v)} />
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-[#0F172A]">Subscription Plan Mix</h2>
          <DonutBreakdownChart
            data={planShare}
            centreValue={String(lifecycleItems.length)}
            centreLabel="Contracts"
          />
          <div className="mt-4 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B] flex items-center justify-between">
            <span>Outstanding Invoices</span>
            <strong className="text-[#DC2626] tabular-nums">{formatGhs(outstandingTotal)}</strong>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">Upcoming Renewal Pipeline</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] text-[#64748B]">
                  <th className="py-2 pr-3 font-semibold">Organization</th>
                  <th className="py-2 pr-3 font-semibold">Tier</th>
                  <th className="py-2 pr-3 font-semibold">Renewal Date</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 text-right font-semibold">MRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {renewalPipeline.slice(0, 6).map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-medium text-[#0F172A]">{row.tenantName}</td>
                    <td className="py-2.5 pr-3 text-[#64748B]">{row.planName}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-[#64748B]">
                      {formatShortDate(row.renewalDate)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge label={row.status} />
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#0F172A] tabular-nums">
                      {formatGhs(row.mrrGhs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Executive Report Packs</h2>
            <Lock className="h-3.5 w-3.5 text-[#64748B]" />
          </div>
          <div className="space-y-2.5">
            {[
              'Monthly Performance Pack',
              'Quarterly Performance Review',
              'Annual Commercial Summary',
              'Customer Growth & Churn Report',
              'Revenue Performance Breakdown',
            ].map((name) => (
              <div
                key={name}
                className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs"
              >
                <span className="font-medium text-[#0F172A]">{name}</span>
                <button
                  type="button"
                  onClick={() => handleExportReport(name)}
                  className="inline-flex items-center gap-1 font-semibold text-[#FF5B00] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

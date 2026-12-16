'use client';

import React, { useMemo, useState } from 'react';
import { Check, Layers, Pencil, Power, Sparkles } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { PlanEditorModal, SubscriptionDetailsDrawer } from '../components/SubscriptionDetailsDrawer';
import { usePlatformAdmin } from '../store';
import type { SubscriptionLifecycleItem, SubscriptionPlan } from '../types';
import { formatGhs, formatNumber, formatShortDate } from '../utils';

const LIFECYCLE_TABS: Array<'All' | SubscriptionLifecycleItem['status']> = [
  'All',
  'Active',
  'Trial',
  'Pending Renewal',
  'Pending Upgrade',
  'Pending Downgrade',
  'Expired',
  'Cancelled',
];

export function SubscriptionsPlansView() {
  const { plans, lifecycleItems, togglePlanActive } = usePlatformAdmin();

  const [billingCycleView, setBillingCycleView] = useState<'Monthly' | 'Annual'>('Monthly');
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [planToToggle, setPlanToToggle] = useState<SubscriptionPlan | null>(null);
  const [lifecycleTab, setLifecycleTab] = useState<'All' | SubscriptionLifecycleItem['status']>('All');
  const [selectedLifecycle, setSelectedLifecycle] = useState<SubscriptionLifecycleItem | null>(null);

  const filteredLifecycle = useMemo(() => {
    if (lifecycleTab === 'All') return lifecycleItems;
    return lifecycleItems.filter((item) => item.status === lifecycleTab);
  }, [lifecycleItems, lifecycleTab]);

  const lifecycleColumns: TableColumn<SubscriptionLifecycleItem>[] = [
    {
      key: 'tenant',
      label: 'Tenant Organization',
      sortable: true,
      sortValue: (r) => r.tenantName,
      render: (r) => <span className="font-semibold text-[#0F172A]">{r.tenantName}</span>,
    },
    {
      key: 'plan',
      label: 'Plan & Cycle',
      sortable: true,
      sortValue: (r) => r.planName,
      render: (r) => (
        <div>
          <span className="font-medium text-[#0F172A]">{r.planName}</span>
          <span className="ml-1.5 text-[11px] text-[#64748B]">({r.billingCycle})</span>
          {r.targetPlanName && (
            <p className="text-[11px] font-medium text-[#FF5B00]">Requested: {r.targetPlanName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Lifecycle Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'mrr',
      label: 'MRR (GHS)',
      sortable: true,
      align: 'right',
      sortValue: (r) => r.mrrGhs,
      render: (r) => <span className="font-semibold tabular-nums text-[#0F172A]">{formatGhs(r.mrrGhs)}</span>,
    },
    {
      key: 'renewal',
      label: 'Renewal / Expiry',
      sortable: true,
      sortValue: (r) => r.renewalDate,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatShortDate(r.renewalDate)}</span>,
    },
    {
      key: 'autoRenew',
      label: 'Auto-Renew',
      render: (r) => (
        <span className="text-xs text-[#64748B]">{r.autoRenew ? 'Enabled' : 'Manual'}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Control',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedLifecycle(r);
          }}
          className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B1336] hover:border-[#FF5B00]"
        >
          Manage
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#FF5B00]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Commercial Plan Catalog & Entitlements
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Pricing shown in Ghana Cedis (GHS). Changes update entitlement ceilings across demonstration workspaces.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
            {(['Monthly', 'Annual'] as const).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setBillingCycleView(cycle)}
                className={`rounded px-3 py-1 font-medium transition-colors ${
                  billingCycleView === cycle
                    ? 'bg-[#0B1336] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {cycle}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingPlan(null);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E65200]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Configure Plan Tier</span>
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {plans.map((plan) => {
          const displayedPrice =
            billingCycleView === 'Monthly' ? plan.monthlyPriceGhs : plan.annualPriceGhs;
          return (
            <div
              key={plan.code}
              className={`flex flex-col justify-between rounded-lg border bg-white p-4 ${
                plan.isActive ? 'border-[#E2E8F0]' : 'border-slate-200 opacity-75'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">{plan.name}</h3>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">{plan.tagline}</p>
                  </div>
                  <StatusBadge label={plan.isActive ? 'Active' : 'Suspended'} showIcon={false} />
                </div>

                <div className="mt-4 border-y border-[#F1F5F9] py-3">
                  <p className="text-xl font-bold text-[#0B1336] tabular-nums">
                    {formatGhs(displayedPrice)}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    per {billingCycleView === 'Monthly' ? 'month' : 'year'} ·{' '}
                    <span className="font-semibold text-[#0F172A]">{plan.activeSubscribers}</span> subscribers
                  </p>
                </div>

                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Users</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{formatNumber(plan.userAllowance)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Branches</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{plan.branchAllowance}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Storage</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{formatNumber(plan.storageAllowanceGb)} GB</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#64748B]">Daily API</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{formatNumber(plan.apiQuotaDaily)}</dd>
                  </div>
                </dl>

                <ul className="mt-3 space-y-1 border-t border-[#F1F5F9] pt-3 text-[11px] text-[#64748B]">
                  {plan.entitlements.map((ent) => (
                    <li key={ent} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#16A34A]" />
                      <span>{ent}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[#F1F5F9] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlan(plan);
                    setEditorOpen(true);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B1336] hover:bg-slate-50"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlanToToggle(plan)}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:border-[#FF5B00] hover:text-[#FF5B00]"
                  title={plan.isActive ? 'Deactivate plan' : 'Activate plan'}
                >
                  <Power className="h-3 w-3" />
                  <span>{plan.isActive ? 'Pause' : 'Enable'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#0F172A]">Entitlement Comparison Matrix</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                <th className="px-4 py-2.5">Capability / Allowance</th>
                {plans.map((p) => (
                  <th key={p.code} className="px-4 py-2.5 text-right whitespace-nowrap">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              <tr>
                <td className="px-4 py-2.5 font-medium text-[#0F172A]">Monthly Rate (GHS)</td>
                {plans.map((p) => (
                  <td key={p.code} className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                    {formatGhs(p.monthlyPriceGhs)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-[#0F172A]">User Seat Ceiling</td>
                {plans.map((p) => (
                  <td key={p.code} className="px-4 py-2.5 text-right tabular-nums text-[#64748B]">
                    {formatNumber(p.userAllowance)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-[#0F172A]">Branch / Facility Sites</td>
                {plans.map((p) => (
                  <td key={p.code} className="px-4 py-2.5 text-right tabular-nums text-[#64748B]">
                    {p.branchAllowance}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-[#0F172A]">Document & Photo Storage</td>
                {plans.map((p) => (
                  <td key={p.code} className="px-4 py-2.5 text-right tabular-nums text-[#64748B]">
                    {formatNumber(p.storageAllowanceGb)} GB
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-[#0F172A]">Support SLA</td>
                {plans.map((p) => (
                  <td key={p.code} className="px-4 py-2.5 text-right text-[#64748B]">
                    {p.supportLevel}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">Tenant Subscription Lifecycle Queue</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {LIFECYCLE_TABS.map((tab) => {
              const count =
                tab === 'All'
                  ? lifecycleItems.length
                  : lifecycleItems.filter((i) => i.status === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLifecycleTab(tab)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    lifecycleTab === tab
                      ? 'border-[#0B1336] bg-[#0B1336] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tab} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <PlatformDataTable
          rows={filteredLifecycle}
          columns={lifecycleColumns}
          searchPlaceholder="Search subscriptions by tenant or plan..."
          searchFilter={(r, q) =>
            r.tenantName.toLowerCase().includes(q) || r.planName.toLowerCase().includes(q)
          }
          onRowClick={(r) => setSelectedLifecycle(r)}
        />
      </section>

      <PlanEditorModal
        plan={editingPlan}
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingPlan(null);
        }}
      />

      <SubscriptionDetailsDrawer
        item={selectedLifecycle}
        onClose={() => setSelectedLifecycle(null)}
      />

      <ConfirmationDialog
        open={Boolean(planToToggle)}
        title={
          planToToggle?.isActive
            ? `Deactivate Plan Tier: ${planToToggle?.name}`
            : `Activate Plan Tier: ${planToToggle?.name}`
        }
        description={
          planToToggle?.isActive
            ? 'Deactivating this tier removes it from new tenant onboarding selections while keeping existing active subscribers unaffected.'
            : 'Re-activating this plan makes it selectable during tenant onboarding and plan upgrades.'
        }
        variant={planToToggle?.isActive ? 'warning' : 'primary'}
        confirmLabel={planToToggle?.isActive ? 'Deactivate Plan' : 'Activate Plan'}
        onCancel={() => setPlanToToggle(null)}
        onConfirm={() => {
          if (planToToggle) togglePlanActive(planToToggle.code);
          setPlanToToggle(null);
        }}
      />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { usePlatformAdmin } from '../store';
import type { SubscriptionLifecycleItem, SubscriptionPlan, SubscriptionPlanCode } from '../types';
import { formatGhs, formatShortDate } from '../utils';
import { StatusBadge } from './StatusBadge';

export function PlanEditorModal({
  plan,
  open,
  onClose,
}: {
  plan: SubscriptionPlan | null;
  open: boolean;
  onClose: () => void;
}) {
  const { savePlan } = usePlatformAdmin();
  const [form, setForm] = useState<SubscriptionPlan>(
    plan ?? {
      code: 'PROFESSIONAL',
      name: '',
      tagline: '',
      monthlyPriceGhs: 3800,
      annualPriceGhs: 38000,
      userAllowance: 50,
      branchAllowance: 10,
      storageAllowanceGb: 100,
      apiQuotaDaily: 100000,
      supportLevel: 'Priority Support (8h SLA)',
      isActive: true,
      activeSubscribers: 0,
      entitlements: ['Work order lifecycle', 'Asset register'],
    }
  );
  const [entitlementText, setEntitlementText] = useState(
    (plan?.entitlements ?? ['Work order lifecycle', 'Asset register']).join('\n')
  );

  React.useEffect(() => {
    if (plan) {
      setForm(plan);
      setEntitlementText(plan.entitlements.join('\n'));
    }
  }, [plan]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    savePlan({
      ...form,
      entitlements: entitlementText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            {plan ? `Edit Plan: ${plan.name}` : 'Configure Subscription Plan'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Plan Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Support SLA Level</label>
            <input
              required
              value={form.supportLevel}
              onChange={(e) => setForm((f) => ({ ...f, supportLevel: e.target.value }))}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Monthly Price (GHS)</label>
            <input
              type="number"
              min={0}
              value={form.monthlyPriceGhs}
              onChange={(e) => setForm((f) => ({ ...f, monthlyPriceGhs: Number(e.target.value) }))}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs tabular-nums focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Annual Price (GHS)</label>
            <input
              type="number"
              min={0}
              value={form.annualPriceGhs}
              onChange={(e) => setForm((f) => ({ ...f, annualPriceGhs: Number(e.target.value) }))}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs tabular-nums focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">User Allowance</label>
            <input
              type="number"
              min={1}
              value={form.userAllowance}
              onChange={(e) => setForm((f) => ({ ...f, userAllowance: Number(e.target.value) }))}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs tabular-nums focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Branch Allowance</label>
            <input
              type="number"
              min={1}
              value={form.branchAllowance}
              onChange={(e) => setForm((f) => ({ ...f, branchAllowance: Number(e.target.value) }))}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs tabular-nums focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">
              Feature Entitlements (one per line)
            </label>
            <textarea
              rows={4}
              value={entitlementText}
              onChange={(e) => setEntitlementText(e.target.value)}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
          >
            Save Plan Configuration
          </button>
        </div>
      </form>
    </div>
  );
}

export function SubscriptionDetailsDrawer({
  item,
  onClose,
}: {
  item: SubscriptionLifecycleItem | null;
  onClose: () => void;
}) {
  const { plans, updateLifecycleStatus, changeTenantPlan } = usePlatformAdmin();
  const [targetPlan, setTargetPlan] = useState<SubscriptionPlanCode>('PROFESSIONAL');

  React.useEffect(() => {
    if (item) setTargetPlan(item.planCode);
  }, [item]);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#080E29]/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-5 py-4 text-white">
          <div>
            <p className="text-[11px] text-slate-300">Subscription Lifecycle Control</p>
            <h3 className="text-sm font-semibold">{item.tenantName}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div>
              <p className="text-[11px] text-[#64748B]">Current Status</p>
              <div className="mt-1">
                <StatusBadge label={item.status} />
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-[#64748B]">MRR Contribution</p>
              <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums">
                {formatGhs(item.mrrGhs)}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] p-4">
            <div>
              <dt className="text-[11px] text-[#64748B]">Assigned Plan</dt>
              <dd className="mt-0.5 font-semibold text-[#0F172A]">{item.planName}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Billing Cycle</dt>
              <dd className="mt-0.5 font-semibold text-[#0F172A]">{item.billingCycle}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Start Date</dt>
              <dd className="mt-0.5 tabular-nums text-[#0F172A]">{formatShortDate(item.startDate)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Renewal Date</dt>
              <dd className="mt-0.5 tabular-nums text-[#0F172A]">{formatShortDate(item.renewalDate)}</dd>
            </div>
          </dl>

          <div className="space-y-2.5 rounded-lg border border-[#E2E8F0] p-4">
            <label className="block font-semibold text-[#0F172A]">Controlled Plan Transition</label>
            <select
              value={targetPlan}
              onChange={(e) => setTargetPlan(e.target.value as SubscriptionPlanCode)}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            >
              {plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} — {formatGhs(p.monthlyPriceGhs)}/mo
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                changeTenantPlan(item.tenantId, targetPlan);
                onClose();
              }}
              className="w-full rounded-md bg-[#FF5B00] py-2 text-xs font-semibold text-white hover:bg-[#E65200]"
            >
              Apply Plan Transition
            </button>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#0F172A]">Lifecycle Status Controls</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  updateLifecycleStatus(item.id, 'Active');
                  onClose();
                }}
                className="rounded-md border border-emerald-200 bg-emerald-50 py-2 font-medium text-emerald-800 hover:bg-emerald-100"
              >
                Mark Active
              </button>
              <button
                type="button"
                onClick={() => {
                  updateLifecycleStatus(item.id, 'Cancelled');
                  onClose();
                }}
                className="rounded-md border border-rose-200 bg-rose-50 py-2 font-medium text-[#DC2626] hover:bg-rose-100"
              >
                Cancel Subscription
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

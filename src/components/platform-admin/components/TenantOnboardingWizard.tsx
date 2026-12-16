'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, ShieldCheck, X } from 'lucide-react';
import { usePlatformAdmin } from '../store';
import type { BillingCycle, SubscriptionPlanCode, TenantIndustry } from '../types';
import { formatGhs } from '../utils';

const STEPS = [
  'Company Information',
  'Contact & Admin',
  'Business Verification',
  'Subscription Plan',
  'Tenant Configuration',
  'Review & Provision',
];

const INDUSTRIES: TenantIndustry[] = [
  'Hospital & Healthcare',
  'Hospitality & Hotels',
  'Manufacturing',
  'University & Education',
  'Commercial Property',
  'Facilities Management',
  'Shopping Centre & Retail',
  'Government & Public Sector',
];

export function TenantOnboardingWizard({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { plans, createOnboardingApp, provisionTenantFromOnboarding, notify } = usePlatformAdmin();

  const [step, setStep] = useState(0);
  const [provisioningState, setProvisioningState] = useState<'idle' | 'running' | 'completed'>('idle');
  const [provisionProgress, setProvisionProgress] = useState(0);
  const [provisionStepsLog, setProvisionStepsLog] = useState<string[]>([]);

  const [form, setForm] = useState({
    companyName: '',
    tradingName: '',
    registrationNumber: '',
    tinNumber: '',
    industry: 'Hospital & Healthcare' as TenantIndustry,
    country: 'Ghana',
    region: 'Greater Accra',
    address: '',
    contactEmail: '',
    contactPhone: '',
    primaryAdminName: '',
    primaryAdminEmail: '',
    primaryAdminPhone: '',
    requestedPlan: 'PROFESSIONAL' as SubscriptionPlanCode,
    billingCycle: 'Monthly' as BillingCycle,
    estimatedUsers: 45,
    estimatedBranches: 4,
    isolationMode: 'Dedicated Schema',
    enforceMfa: true,
    businessRegistrationVerified: true,
    taxIdValidated: true,
    adminIdentityConfirmed: true,
    domainSlugReserved: true,
    complianceScreeningPassed: true,
  });

  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const validateStep = (idx: number): boolean => {
    setError(null);
    if (idx === 0) {
      if (!form.companyName.trim() || !form.tradingName.trim() || !form.registrationNumber.trim()) {
        setError('Please complete Registered Company Name, Trading Name, and Registration Number.');
        return false;
      }
    }
    if (idx === 1) {
      if (!form.contactEmail.includes('@') || !form.primaryAdminName.trim() || !form.primaryAdminEmail.includes('@')) {
        setError('Valid organization contact email and primary administrator details are required.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSaveDraft = () => {
    if (!form.companyName.trim()) {
      setError('Enter at least a Company Name before saving a draft.');
      return;
    }
    createOnboardingApp({
      companyName: form.companyName.trim(),
      tradingName: form.tradingName.trim() || form.companyName.trim(),
      registrationNumber: form.registrationNumber.trim() || 'DRAFT-PENDING',
      tinNumber: form.tinNumber.trim() || 'PENDING',
      industry: form.industry,
      country: form.country,
      region: form.region,
      address: form.address.trim() || 'Accra, Ghana',
      contactEmail: form.contactEmail.trim() || 'pending@example.gh',
      contactPhone: form.contactPhone.trim() || '+233 30 000 0000',
      primaryAdminName: form.primaryAdminName.trim() || 'Pending Admin',
      primaryAdminEmail: form.primaryAdminEmail.trim() || 'admin@example.gh',
      primaryAdminPhone: form.primaryAdminPhone.trim() || '+233 24 000 0000',
      requestedPlan: form.requestedPlan,
      billingCycle: form.billingCycle,
      estimatedUsers: form.estimatedUsers,
      estimatedBranches: form.estimatedBranches,
      stage: 'Verification Pending',
      assignedReviewer: 'Kwame Boateng',
      checklist: {
        businessRegistrationVerified: form.businessRegistrationVerified,
        taxIdValidated: form.taxIdValidated,
        adminIdentityConfirmed: form.adminIdentityConfirmed,
        domainSlugReserved: form.domainSlugReserved,
        complianceScreeningPassed: form.complianceScreeningPassed,
      },
    });
    onClose();
  };

  const handleProvision = () => {
    setProvisioningState('running');
    setProvisionProgress(15);
    setProvisionStepsLog(['Validating onboarding checks and unique tenant slug...']);

    const app = createOnboardingApp({
      companyName: form.companyName.trim(),
      tradingName: form.tradingName.trim(),
      registrationNumber: form.registrationNumber.trim(),
      tinNumber: form.tinNumber.trim() || 'C0009912041',
      industry: form.industry,
      country: form.country,
      region: form.region,
      address: form.address.trim() || 'Accra, Ghana',
      contactEmail: form.contactEmail.trim(),
      contactPhone: form.contactPhone.trim() || '+233 30 200 1122',
      primaryAdminName: form.primaryAdminName.trim(),
      primaryAdminEmail: form.primaryAdminEmail.trim(),
      primaryAdminPhone: form.primaryAdminPhone.trim() || '+233 24 000 1122',
      requestedPlan: form.requestedPlan,
      billingCycle: form.billingCycle,
      estimatedUsers: form.estimatedUsers,
      estimatedBranches: form.estimatedBranches,
      stage: 'Provisioning',
      assignedReviewer: 'Kwame Boateng',
      checklist: {
        businessRegistrationVerified: form.businessRegistrationVerified,
        taxIdValidated: form.taxIdValidated,
        adminIdentityConfirmed: form.adminIdentityConfirmed,
        domainSlugReserved: form.domainSlugReserved,
        complianceScreeningPassed: form.complianceScreeningPassed,
      },
    });

    setTimeout(() => {
      setProvisionProgress(55);
      setProvisionStepsLog((l) => [
        ...l,
        `Simulating ${form.isolationMode.toLowerCase()} isolation boundary & storage bucket...`,
      ]);
    }, 450);

    setTimeout(() => {
      setProvisionProgress(85);
      setProvisionStepsLog((l) => [
        ...l,
        'Attaching subscription entitlements and primary admin MFA policy...',
      ]);
    }, 900);

    setTimeout(() => {
      setProvisionProgress(100);
      provisionTenantFromOnboarding(app.id);
      setProvisionStepsLog((l) => [
        ...l,
        'Demonstration tenant record activated in prototype registry.',
      ]);
      setProvisioningState('completed');
      notify({
        type: 'info',
        title: 'Controlled Simulation Complete',
        description: 'Frontend prototype state updated; no live production database was mutated.',
      });
    }, 1350);
  };

  const selectedPlan = plans.find((p) => p.code === form.requestedPlan) ?? plans[2];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4 backdrop-blur-[1px]">
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-lg border border-[#E2E8F0] bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="New Tenant Onboarding Wizard"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-6 py-4 text-white">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FF5B00]">
              Controlled Tenant Onboarding
            </p>
            <h2 className="text-base font-semibold">New Organization Provisioning Wizard</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wizard"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3 sm:grid-cols-6">
          {STEPS.map((label, idx) => {
            const done = idx < step || provisioningState === 'completed';
            const active = idx === step && provisioningState !== 'completed';
            return (
              <div key={label} className="flex items-center gap-1.5 text-[11px]">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                    done
                      ? 'bg-[#16A34A] text-white'
                      : active
                      ? 'bg-[#FF5B00] text-white'
                      : 'border border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  {done ? '✓' : idx + 1}
                </span>
                <span className={`truncate ${active ? 'font-semibold text-[#0F172A]' : 'text-[#64748B]'}`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-[#DC2626]">
              {error}
            </div>
          )}

          {step === 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Registered Legal Organization Name *
                </label>
                <input
                  value={form.companyName}
                  onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                  placeholder="e.g., Kumasi Metro Water & Estates Ltd"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Trading Name *</label>
                <input
                  value={form.tradingName}
                  onChange={(e) => setForm((f) => ({ ...f, tradingName: e.target.value }))}
                  placeholder="e.g., Kumasi Metro Estates"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Industry Sector</label>
                <select
                  value={form.industry}
                  onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value as TenantIndustry }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {INDUSTRIES.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Company Registration Number *
                </label>
                <input
                  value={form.registrationNumber}
                  onChange={(e) => setForm((f) => ({ ...f, registrationNumber: e.target.value }))}
                  placeholder="e.g., CS482912026"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 font-mono text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Tax Identification Number (GRA TIN)
                </label>
                <input
                  value={form.tinNumber}
                  onChange={(e) => setForm((f) => ({ ...f, tinNumber: e.target.value }))}
                  placeholder="e.g., C0049182012"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 font-mono text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Country</label>
                <input
                  value={form.country}
                  onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Region / City</label>
                <input
                  value={form.region}
                  onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Head Office Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Street address & digital post code"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Organization Contact Email *
                </label>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                  placeholder="facilities@company.com.gh"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Organization Phone</label>
                <input
                  value={form.contactPhone}
                  onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                  placeholder="+233 30 200 0000"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Primary Company Administrator *
                </label>
                <input
                  value={form.primaryAdminName}
                  onChange={(e) => setForm((f) => ({ ...f, primaryAdminName: e.target.value }))}
                  placeholder="Full name of designated Company Admin"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">
                  Primary Admin Email *
                </label>
                <input
                  type="email"
                  value={form.primaryAdminEmail}
                  onChange={(e) => setForm((f) => ({ ...f, primaryAdminEmail: e.target.value }))}
                  placeholder="admin@company.com.gh"
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                Verify statutory registration, tax clearance, and compliance screening before approving tenant workspace provisioning.
              </p>
              {(
                [
                  ['businessRegistrationVerified', 'Registrar General incorporation certificate verified'],
                  ['taxIdValidated', 'GRA Tax Identification Number (TIN) validated'],
                  ['adminIdentityConfirmed', 'Primary Company Administrator mandate confirmed'],
                  ['domainSlugReserved', 'Unique tenant identifier & storage prefix reserved'],
                  ['complianceScreeningPassed', 'Ghana Data Protection Act (Act 843) baseline check passed'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-[#E2E8F0] p-3 text-xs hover:bg-[#F8FAFC]"
                >
                  <input
                    type="checkbox"
                    checked={form[key]}
                    onChange={() => setForm((f) => ({ ...f, [key]: !f[key] }))}
                    className="h-4 w-4 accent-[#FF5B00]"
                  />
                  <span className="font-medium text-[#0F172A]">{label}</span>
                </label>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#64748B]">Select initial commercial tier and billing cadence.</p>
                <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
                  {(['Monthly', 'Annual'] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, billingCycle: cycle }))}
                      className={`rounded px-3 py-1 font-medium transition-colors ${
                        form.billingCycle === cycle
                          ? 'bg-white text-[#0B1336] shadow-xs'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {cycle}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {plans.map((plan) => (
                  <label
                    key={plan.code}
                    className={`flex cursor-pointer flex-col justify-between rounded-md border p-3.5 text-xs transition-colors ${
                      form.requestedPlan === plan.code
                        ? 'border-[#FF5B00] bg-orange-50/40'
                        : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="wizardPlan"
                          checked={form.requestedPlan === plan.code}
                          onChange={() => setForm((f) => ({ ...f, requestedPlan: plan.code }))}
                          className="accent-[#FF5B00]"
                        />
                        <span className="font-semibold text-[#0F172A]">{plan.name}</span>
                      </div>
                      <span className="font-bold text-[#0B1336] tabular-nums">
                        {formatGhs(
                          form.billingCycle === 'Annual' ? plan.annualPriceGhs : plan.monthlyPriceGhs
                        )}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#64748B]">
                      {plan.userAllowance} users · {plan.branchAllowance} branches · {plan.storageAllowanceGb} GB
                    </p>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Tenant Isolation Architecture</label>
                <select
                  value={form.isolationMode}
                  onChange={(e) => setForm((f) => ({ ...f, isolationMode: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  <option value="Dedicated Schema">Dedicated Schema (Standard Multi-Tenant)</option>
                  <option value="Isolated Database">Isolated PostgreSQL Database (Enterprise)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Initial Branch Allocation</label>
                <input
                  type="number"
                  min={1}
                  max={150}
                  value={form.estimatedBranches}
                  onChange={(e) => setForm((f) => ({ ...f, estimatedBranches: Number(e.target.value) || 1 }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Estimated Initial Users</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={form.estimatedUsers}
                  onChange={(e) => setForm((f) => ({ ...f, estimatedUsers: Number(e.target.value) || 1 }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-md border border-[#E2E8F0] px-3 py-2 text-xs">
                  <input
                    type="checkbox"
                    checked={form.enforceMfa}
                    onChange={() => setForm((f) => ({ ...f, enforceMfa: !f.enforceMfa }))}
                    className="h-4 w-4 accent-[#FF5B00]"
                  />
                  <span className="font-medium text-[#0F172A]">Require MFA for Company Admin</span>
                </label>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                <strong>Controlled Provisioning Notice:</strong> Provisioning initializes workspace records and activates subscription entitlements in the registry.
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] p-4 text-xs">
                <div>
                  <dt className="text-[11px] text-[#64748B]">Organization</dt>
                  <dd className="font-semibold text-[#0F172A]">{form.companyName}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Primary Administrator</dt>
                  <dd className="font-semibold text-[#0F172A]">
                    {form.primaryAdminName} ({form.primaryAdminEmail})
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Subscription Tier</dt>
                  <dd className="font-semibold text-[#0F172A]">
                    {selectedPlan.name} ({form.billingCycle})
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Isolation Mode</dt>
                  <dd className="font-semibold text-[#0F172A]">{form.isolationMode}</dd>
                </div>
              </dl>

              {provisioningState !== 'idle' && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                      {provisioningState === 'running' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5B00]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                      )}
                      <span>
                        {provisioningState === 'running'
                          ? 'Executing Controlled Provisioning Sequence...'
                          : 'Provisioning Simulation Complete'}
                      </span>
                    </span>
                    <span className="font-mono text-xs tabular-nums">{provisionProgress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-sm bg-[#E2E8F0]">
                    <div
                      className="h-full bg-[#FF5B00] transition-all duration-300"
                      style={{ width: `${provisionProgress}%` }}
                    />
                  </div>
                  <ul className="mt-3 space-y-1 text-[11px] text-[#64748B]">
                    {provisionStepsLog.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={provisioningState === 'running'}
            className="rounded-md border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-40"
          >
            Save Draft
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && provisioningState === 'idle' && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
            )}

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1 rounded-md bg-[#0B1336] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#16204E]"
              >
                <span>Continue</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : provisioningState === 'completed' ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-md bg-[#16A34A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Done
              </button>
            ) : (
              <button
                type="button"
                disabled={provisioningState === 'running'}
                onClick={handleProvision}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200] disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Provision Tenant</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

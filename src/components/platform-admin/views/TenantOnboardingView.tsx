'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Loader2, MessageSquareWarning, Plus, ShieldCheck, X, XCircle } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { StatusBadge } from '../components/StatusBadge';
import { TenantOnboardingWizard } from '../components/TenantOnboardingWizard';
import { usePlatformAdmin } from '../store';
import type { OnboardingApplication, OnboardingStage } from '../types';
import { formatDateTime, formatShortDate } from '../utils';

const PIPELINE_STAGES: OnboardingStage[] = [
  'Registration Received',
  'Verification Pending',
  'Documents Under Review',
  'Approved',
  'Provisioning',
  'Active',
  'Rejected',
];

export function TenantOnboardingView() {
  const {
    onboardingApps,
    selectedOnboardingId,
    setSelectedOnboardingId,
    updateOnboardingStage,
    toggleOnboardingCheck,
    provisionTenantFromOnboarding,
    notify,
  } = usePlatformAdmin();

  const [stageFilter, setStageFilter] = useState<OnboardingStage | 'All'>('All');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<OnboardingApplication | null>(null);
  const [infoTarget, setInfoTarget] = useState<OnboardingApplication | null>(null);
  const [provisioningId, setProvisioningId] = useState<string | null>(null);

  const selectedApp = useMemo(
    () =>
      onboardingApps.find((a) => a.id === selectedOnboardingId) ?? onboardingApps[0] ?? null,
    [onboardingApps, selectedOnboardingId]
  );

  const filteredApps = useMemo(() => {
    if (stageFilter === 'All') return onboardingApps;
    return onboardingApps.filter((a) => a.stage === stageFilter);
  }, [onboardingApps, stageFilter]);

  const handleControlledProvision = async (app: OnboardingApplication) => {
    setProvisioningId(app.id);
    updateOnboardingStage(app.id, 'Provisioning', 'Initiating tenant database provisioning...');
    try {
      const csrfRes = await fetch('/api/platform/auth/csrf');
      const csrfData = csrfRes.ok ? await csrfRes.json() : {};
      const csrfToken = csrfData.csrfToken ?? '';

      const res = await fetch(`/api/platform/tenants/${app.id}/provision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-platform-csrf': csrfToken,
        },
        body: JSON.stringify({
          mode: 'combined',
          adminEmail: app.primaryAdminEmail || app.contactEmail,
          adminName: app.primaryAdminName,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Provisioning failed');
      }

      provisionTenantFromOnboarding(app.id);
      notify({
        type: 'success',
        title: 'Tenant Database Provisioned',
        description: `${app.companyName} is now active and its tenant database has been provisioned.`,
      });
    } catch (err: any) {
      updateOnboardingStage(app.id, 'Approved', `Provisioning failed: ${err.message}`);
      notify({
        type: 'error',
        title: 'Provisioning Failed',
        description: err.message || 'Failed to provision tenant database.',
      });
    } finally {
      setProvisioningId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
        <div className="text-xs text-[#64748B]">
          <strong className="text-[#0F172A]">Controlled Onboarding Pipeline:</strong> Verify statutory registration & TIN before tenant schema provisioning.
        </div>
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E65200]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Launch 6-Step Onboarding Wizard</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {PIPELINE_STAGES.map((stage) => {
          const count = onboardingApps.filter((a) => a.stage === stage).length;
          const active = stageFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(active ? 'All' : stage)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                active
                  ? 'border-[#FF5B00] bg-orange-50/50'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <p className="text-lg font-bold text-[#0F172A] tabular-nums">{count}</p>
              <p className="mt-0.5 text-[11px] font-medium text-[#64748B] leading-tight">{stage}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Applications ({filteredApps.length})
            </h2>
            {stageFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setStageFilter('All')}
                className="text-xs font-medium text-[#FF5B00] hover:underline"
              >
                Show All
              </button>
            )}
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {filteredApps.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748B]">
                No applications currently in stage &ldquo;{stageFilter}&rdquo;.
              </p>
            ) : (
              filteredApps.map((app) => {
                const isSelected = selectedApp?.id === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedOnboardingId(app.id)}
                    className={`block w-full px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#0B1336]">
                        {app.referenceCode}
                      </span>
                      <StatusBadge label={app.stage} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#0F172A]">{app.companyName}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {app.industry} · {app.requestedPlan} ({app.billingCycle})
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                      Submitted {formatShortDate(app.submittedAt)} · Reviewer: {app.assignedReviewer}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          {!selectedApp ? (
            <p className="py-12 text-center text-xs text-[#64748B]">
              Select an onboarding application to inspect verification documents and review history.
            </p>
          ) : (
            <div className="space-y-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#0B1336]">
                      {selectedApp.referenceCode}
                    </span>
                    <StatusBadge label={selectedApp.stage} />
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#0F172A]">
                    {selectedApp.companyName}
                  </h2>
                  <p className="text-[#64748B]">
                    {selectedApp.industry} · {selectedApp.region}, {selectedApp.country}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedApp.stage !== 'Approved' &&
                    selectedApp.stage !== 'Active' &&
                    selectedApp.stage !== 'Rejected' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateOnboardingStage(
                              selectedApp.id,
                              'Approved',
                              'All verification checks approved by Super Administrator.'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInfoTarget(selectedApp)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-slate-50"
                        >
                          <MessageSquareWarning className="h-3.5 w-3.5 text-[#D97706]" />
                          <span>Request Info</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectTarget(selectedApp)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-[#DC2626] hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                  {selectedApp.stage === 'Approved' && (
                    <button
                      type="button"
                      disabled={provisioningId === selectedApp.id}
                      onClick={() => handleControlledProvision(selectedApp)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 py-1.5 font-semibold text-white hover:bg-[#E65200] disabled:opacity-60"
                    >
                      {provisioningId === selectedApp.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {provisioningId === selectedApp.id
                          ? 'Provisioning (Simulated)...'
                          : 'Provision Tenant'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {selectedApp.rejectionReason && (
                <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-900">
                  <strong>Rejection Reason:</strong> {selectedApp.rejectionReason}
                </div>
              )}
              {selectedApp.infoRequestNote && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <strong>Additional Information Requested:</strong> {selectedApp.infoRequestNote}
                </div>
              )}

              <dl className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] text-[#64748B]">Registration / GRA TIN</dt>
                  <dd className="mt-0.5 font-mono text-[#0F172A]">
                    {selectedApp.registrationNumber} · {selectedApp.tinNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Requested Plan</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {selectedApp.requestedPlan} ({selectedApp.billingCycle}) · ~{selectedApp.estimatedUsers} users
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Organization Contact</dt>
                  <dd className="mt-0.5 text-[#0F172A]">
                    {selectedApp.contactEmail} · {selectedApp.contactPhone}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#64748B]">Primary Company Admin</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {selectedApp.primaryAdminName} ({selectedApp.primaryAdminEmail})
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="mb-2 font-semibold text-[#0F172A]">Verification Checklist</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      ['businessRegistrationVerified', 'Business registration verified'],
                      ['taxIdValidated', 'Tax ID (GRA TIN) validated'],
                      ['adminIdentityConfirmed', 'Primary admin mandate confirmed'],
                      ['domainSlugReserved', 'Tenant slug & storage reserved'],
                      ['complianceScreeningPassed', 'Act 843 compliance screening passed'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center gap-2.5 rounded-md border border-[#E2E8F0] px-3 py-2 hover:bg-[#F8FAFC]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedApp.checklist[key]}
                        onChange={() => toggleOnboardingCheck(selectedApp.id, key)}
                        className="h-3.5 w-3.5 accent-[#FF5B00]"
                      />
                      <span className="text-[#0F172A]">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-semibold text-[#0F172A]">
                  Registration Documents ({selectedApp.documents.length})
                </h3>
                {selectedApp.documents.length === 0 ? (
                  <p className="rounded-md border border-[#E2E8F0] p-3 text-[#64748B]">
                    No registration documents uploaded.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] rounded-md border border-[#E2E8F0]">
                    {selectedApp.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between px-3.5 py-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 shrink-0 text-[#0B1336]" />
                          <div className="min-w-0">
                            <p className="truncate font-mono font-medium text-[#0F172A]">{doc.name}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {doc.type} · Uploaded {doc.uploadedAt}
                            </p>
                          </div>
                        </div>
                        <StatusBadge label={doc.verified ? 'Verified' : 'Verification Pending'} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 font-semibold text-[#0F172A]">Review History</h3>
                <div className="space-y-2">
                  {selectedApp.reviewHistory.map((item) => (
                    <div key={item.id} className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">{item.action}</span>
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[#64748B]">
                        {item.note} — <strong className="text-[#0F172A]">{item.actor}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <TenantOnboardingWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />

      <ConfirmationDialog
        open={Boolean(rejectTarget)}
        variant="danger"
        title={`Reject ${rejectTarget?.companyName ?? ''}?`}
        description="Rejecting this registration permanently closes the current onboarding ticket and notifies the applicant contact."
        confirmLabel="Reject Application"
        requireReason
        reasonLabel="Mandatory Rejection Reason"
        reasonPlaceholder="Specify missing documents or statutory verification failure..."
        onConfirm={(reason) => {
          if (rejectTarget) {
            updateOnboardingStage(rejectTarget.id, 'Rejected', reason);
          }
          setRejectTarget(null);
        }}
        onCancel={() => setRejectTarget(null)}
      />

      <ConfirmationDialog
        open={Boolean(infoTarget)}
        variant="warning"
        title={`Request Additional Information (${infoTarget?.referenceCode ?? ''})`}
        description="Returns the application to Verification Pending and records the required clarification."
        confirmLabel="Send Information Request"
        requireReason
        reasonLabel="Required Clarification Details"
        reasonPlaceholder="Specify the missing document or admin authorization required..."
        onConfirm={(note) => {
          if (infoTarget) {
            updateOnboardingStage(infoTarget.id, 'Verification Pending', note);
          }
          setInfoTarget(null);
        }}
        onCancel={() => setInfoTarget(null)}
      />
    </div>
  );
}

export const _unusedX = X;

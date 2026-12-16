'use client';

import React, { useState } from 'react';
import {
  Bell,
  Building2,
  Database,
  Globe,
  Lock,
  Save,
  Sliders,
  ToggleLeft,
} from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { usePlatformAdmin } from '../store';
import type { GlobalPlatformConfig } from '../types';

type ConfigTab = 'identity' | 'regional' | 'notifications' | 'policies' | 'features' | 'governance';

const TABS: Array<{ id: ConfigTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'identity', label: 'Platform Identity', icon: Building2 },
  { id: 'regional', label: 'Regional & Currency', icon: Globe },
  { id: 'notifications', label: 'Notification Relays', icon: Bell },
  { id: 'policies', label: 'Security Policies', icon: Lock },
  { id: 'features', label: 'Feature Management', icon: ToggleLeft },
  { id: 'governance', label: 'Data Governance (Act 843)', icon: Database },
];

export function GlobalConfigurationView() {
  const { config, updateConfig } = usePlatformAdmin();
  const [activeTab, setActiveTab] = useState<ConfigTab>('identity');
  const [draft, setDraft] = useState<GlobalPlatformConfig>(config);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  React.useEffect(() => {
    setDraft(config);
  }, [config]);

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(config);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-4">
        <div className="flex items-start gap-2.5">
          <Sliders className="mt-0.5 h-4 w-4 text-[#FF5B00]" />
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Global Control-Plane Configuration
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Platform-wide operational defaults, Ghana regional standards, security policy floors, and Act 843 retention governance.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasChanges && (
            <button
              type="button"
              onClick={() => setDraft(config)}
              className="rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
            >
              Reset Unsaved
            </button>
          )}
          <button
            type="button"
            disabled={!hasChanges}
            onClick={() => setConfirmSaveOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E65200] disabled:opacity-45"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Apply Global Configuration</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="space-y-1.5 lg:col-span-3">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#0B1336] bg-[#0B1336] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#FF5B00]' : 'text-[#64748B]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6 text-xs lg:col-span-9">
          {activeTab === 'identity' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">Platform Identity & Support Desk</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Platform Name</label>
                  <input
                    value={draft.identity.platformName}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, identity: { ...d.identity, platformName: e.target.value } }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Control-Plane Support Email</label>
                  <input
                    type="email"
                    value={draft.identity.supportEmail}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, identity: { ...d.identity, supportEmail: e.target.value } }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Default Language</label>
                  <input
                    value={draft.identity.defaultLanguage}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, identity: { ...d.identity, defaultLanguage: e.target.value } }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Default Timezone</label>
                  <input
                    value={draft.identity.defaultTimezone}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, identity: { ...d.identity, defaultTimezone: e.target.value } }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'regional' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">Regional & Commercial Currency Defaults</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Primary Operating Country</label>
                  <input
                    value={draft.regional.defaultCountry}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, regional: { ...d.regional, defaultCountry: e.target.value } }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Default Billing Currency</label>
                  <select
                    value={draft.regional.defaultCurrency}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        regional: { ...d.regional, defaultCurrency: e.target.value as 'GHS' | 'USD' },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    <option value="GHS">GHS — Ghana Cedi (Primary)</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Date Format</label>
                  <select
                    value={draft.regional.dateFormat}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, regional: { ...d.regional, dateFormat: e.target.value } }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    <option value="DD MMM YYYY">DD MMM YYYY (24 Nov 2026)</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD (2026-11-24)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Clock Display</label>
                  <select
                    value={draft.regional.timeFormat}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        regional: { ...d.regional, timeFormat: e.target.value as '24h' | '12h' },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    <option value="24h">24-hour (14:00 GMT)</option>
                    <option value="12h">12-hour (02:00 PM)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">Notification Relay Configuration</h3>
              <p className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B]">
                Gateway credentials and API secrets are managed exclusively in server-side environment variables and are never displayed in this UI.
              </p>
              <div className="space-y-3">
                {[
                  {
                    key: 'emailEnabled' as const,
                    title: 'Transactional Email Relay',
                    sub: draft.notifications.emailProviderLabel,
                  },
                  {
                    key: 'smsEnabled' as const,
                    title: 'Ghana Carrier SMS OTP & Alert Relay',
                    sub: draft.notifications.smsProviderLabel,
                  },
                  {
                    key: 'inAppEnabled' as const,
                    title: 'In-App Platform Operations Alerts',
                    sub: 'Real-time alert feed for platform staff',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between rounded-md border border-[#E2E8F0] p-3.5 hover:bg-[#F8FAFC]"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">{item.title}</p>
                      <p className="text-[11px] text-[#64748B]">{item.sub}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.notifications[item.key]}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          notifications: { ...d.notifications, [item.key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#FF5B00]"
                    />
                  </label>
                ))}
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Operations Digest Cadence</label>
                  <select
                    value={draft.notifications.digestFrequency}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        notifications: {
                          ...d.notifications,
                          digestFrequency: e.target.value as GlobalPlatformConfig['notifications']['digestFrequency'],
                        },
                      }))
                    }
                    className="w-full max-w-xs rounded-md border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <option value="Immediate">Immediate</option>
                    <option value="Hourly">Hourly</option>
                    <option value="Daily">Daily</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'policies' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">Platform Security & Access Policies</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Minimum Password Length</label>
                  <input
                    type="number"
                    min={8}
                    max={32}
                    value={draft.policies.minPasswordLength}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        policies: { ...d.policies, minPasswordLength: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Session Idle Timeout (Minutes)</label>
                  <input
                    type="number"
                    min={15}
                    max={480}
                    value={draft.policies.sessionTimeoutMinutes}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        policies: { ...d.policies, sessionTimeoutMinutes: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Max Failed Logins Before Lockout</label>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={draft.policies.maxFailedLogins}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        policies: { ...d.policies, maxFailedLogins: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Max Evidence Upload Size (MB)</label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={draft.policies.maxUploadSizeMb}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        policies: { ...d.policies, maxUploadSizeMb: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="space-y-2.5 pt-2">
                {[
                  { key: 'mandatoryPlatformMfa' as const, label: 'Enforce Mandatory MFA for all Platform Administrators' },
                  { key: 'mandatoryTenantAdminMfa' as const, label: 'Enforce Mandatory MFA for Tenant Company Administrators' },
                  { key: 'ipAllowlistEnabled' as const, label: 'Enable Control-Plane IP Allowlist Verification' },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex cursor-pointer items-center justify-between rounded-md border border-[#E2E8F0] p-3"
                  >
                    <span className="font-medium text-[#0F172A]">{toggle.label}</span>
                    <input
                      type="checkbox"
                      checked={draft.policies[toggle.key]}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          policies: { ...d.policies, [toggle.key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#FF5B00]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'features' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">Platform Feature Switches & Maintenance Mode</h3>
              <div className="space-y-3">
                <div className="rounded-md border border-amber-200 bg-amber-50/70 p-4">
                  <label className="flex cursor-pointer items-center justify-between">
                    <div>
                      <p className="font-semibold text-amber-950">Control-Plane Maintenance Banner Mode</p>
                      <p className="text-[11px] text-amber-800">
                        Displays a global maintenance notice across platform administration workspaces.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.features.maintenanceMode}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          features: { ...d.features, maintenanceMode: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#D97706]"
                    />
                  </label>
                  <input
                    value={draft.features.maintenanceBannerText}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        features: { ...d.features, maintenanceBannerText: e.target.value },
                      }))
                    }
                    className="mt-3 w-full rounded-md border border-amber-200 bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                  />
                </div>

                {[
                  { key: 'selfServiceOnboarding' as const, label: 'Self-Service Organization Onboarding Intake' },
                  { key: 'contractorModeAvailable' as const, label: 'Dual Contractor Operations Mode Availability' },
                  { key: 'mobileMoneyGatewayPreview' as const, label: 'Ghana Mobile Money (MTN / Telecel) Commercial Preview' },
                  { key: 'automatedSlaEscalation' as const, label: 'Automated SLA Breach Escalation Worker' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between rounded-md border border-[#E2E8F0] p-3.5"
                  >
                    <span className="font-medium text-[#0F172A]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={draft.features[item.key]}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          features: { ...d.features, [item.key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#FF5B00]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'governance' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Data Governance & Ghana Data Protection Act, 2012 (Act 843)
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Cancelled Tenant Retention (Days)</label>
                  <input
                    type="number"
                    min={90}
                    max={3650}
                    value={draft.governance.tenantDataRetentionDays}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        governance: { ...d.governance, tenantDataRetentionDays: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Immutable Audit Retention (Years)</label>
                  <input
                    type="number"
                    min={3}
                    max={15}
                    value={draft.governance.auditLogRetentionYears}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        governance: { ...d.governance, auditLogRetentionYears: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Anonymize Deleted Admin PII (Days)</label>
                  <input
                    type="number"
                    min={30}
                    max={365}
                    value={draft.governance.anonymizeDeletedAdminAfterDays}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        governance: { ...d.governance, anonymizeDeletedAdminAfterDays: Number(e.target.value) },
                      }))
                    }
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="space-y-2.5 pt-2">
                <label className="flex cursor-pointer items-center justify-between rounded-md border border-[#E2E8F0] p-3.5">
                  <span className="font-medium text-[#0F172A]">
                    Enforce Ghana Data Protection Act (Act 843) Governance Safeguards
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.governance.ghanaAct843ComplianceMode}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        governance: { ...d.governance, ghanaAct843ComplianceMode: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[#FF5B00]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-md border border-[#E2E8F0] p-3.5">
                  <span className="font-medium text-[#0F172A]">
                    Require Dual Platform Approval for Bulk Tenant Data Exports
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.governance.requireDualApprovalForExport}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        governance: { ...d.governance, requireDualApprovalForExport: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[#FF5B00]"
                  />
                </label>
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmationDialog
        open={confirmSaveOpen}
        title="Confirm Global Control-Plane Configuration Change"
        description="Saving global settings updates security floors, regional defaults, or feature switches across the ZemiFix Platform Administration Console."
        consequences={[
          'Configuration changes are cryptographically recorded in the immutable audit ledger.',
          'Enabling Maintenance Mode displays an immediate operational banner across control-plane workspaces.',
        ]}
        variant="primary"
        requireReason
        confirmLabel="Apply & Audit Change"
        onCancel={() => setConfirmSaveOpen(false)}
        onConfirm={(reason) => {
          updateConfig(draft, reason);
          setConfirmSaveOpen(false);
        }}
      />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileClock,
  Lock,
  Mail,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { usePlatformAdmin } from '../store';
import type { SubscriptionPlanCode, TenantIndustry, TenantRecord } from '../types';
import { formatDateTime, formatGhs, formatNumber, formatShortDate, getInitials } from '../utils';
import { ConfirmationDialog } from './ConfirmationDialog';
import { StatusBadge } from './StatusBadge';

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

export function TenantDetailsDrawer({
  tenant,
  onClose,
}: {
  tenant: TenantRecord | null;
  onClose: () => void;
}) {
  const {
    plans,
    tickets,
    updateTenantStatus,
    updateTenantProfile,
    changeTenantPlan,
    requestSupportAccess,
    resendTenantActivationEmail,
    navigateTo,
  } = usePlatformAdmin();

  const [activeTab, setActiveTab] = useState<'profile' | 'subscription' | 'usage' | 'activity'>('profile');
  const [confirmAction, setConfirmAction] = useState<'suspend' | 'activate' | 'reactivate' | null>(null);
  const [resendConfirmOpen, setResendConfirmOpen] = useState(false);
  const [resendingActivation, setResendingActivation] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [supportAccessOpen, setSupportAccessOpen] = useState(false);

  const [editForm, setEditForm] = useState({
    name: '',
    tradingName: '',
    industry: 'Hospital & Healthcare' as TenantIndustry,
    country: '',
    region: '',
    address: '',
    contactEmail: '',
    contactPhone: '',
    primaryAdminName: '',
    primaryAdminEmail: '',
  });
  const [selectedPlanCode, setSelectedPlanCode] = useState<SubscriptionPlanCode>('PROFESSIONAL');
  const [accessReason, setAccessReason] = useState('');
  const [accessDuration, setAccessDuration] = useState(30);

  if (!tenant) return null;

  const tenantTickets = tickets.filter((t) => t.tenantId === tenant.id);

  const openEditModal = () => {
    setEditForm({
      name: tenant.name,
      tradingName: tenant.tradingName,
      industry: tenant.industry,
      country: tenant.country,
      region: tenant.region,
      address: tenant.address,
      contactEmail: tenant.contactEmail,
      contactPhone: tenant.contactPhone,
      primaryAdminName: tenant.primaryAdminName,
      primaryAdminEmail: tenant.primaryAdminEmail,
    });
    setEditOpen(true);
  };

  const openPlanModal = () => {
    setSelectedPlanCode(tenant.planCode);
    setPlanModalOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateTenantProfile(tenant.id, editForm);
    setEditOpen(false);
  };

  const handleChangePlan = (e: React.FormEvent) => {
    e.preventDefault();
    changeTenantPlan(tenant.id, selectedPlanCode);
    setPlanModalOpen(false);
  };

  const handleSupportAccess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessReason.trim()) return;
    requestSupportAccess(tenant.id, accessReason.trim(), accessDuration);
    setAccessReason('');
    setSupportAccessOpen(false);
  };

  const userPct = Math.min(100, Math.round((tenant.usersCount / Math.max(tenant.userLimit, 1)) * 100));
  const storagePct = Math.min(100, Math.round((tenant.storageUsedGb / Math.max(tenant.storageLimitGb, 1)) * 100));
  const apiPct = Math.min(100, Math.round((tenant.apiCalls24h / Math.max(tenant.apiLimit24h, 1)) * 100));

  return (
    <>
      <div className="fixed inset-0 z-40 flex justify-end bg-[#080E29]/50 backdrop-blur-[1px]">
        <div
          className="flex h-full w-full max-w-2xl flex-col border-l border-[#E2E8F0] bg-white shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-label={`Tenant inspection: ${tenant.name}`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#0B1336] px-6 py-4 text-white">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 text-sm font-bold text-white">
                {getInitials(tenant.tradingName)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-300">{tenant.tenantCode}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-[11px] text-slate-300">{tenant.provisioningMethod}</span>
                </div>
                <h2 className="mt-0.5 truncate text-base font-semibold text-white">{tenant.name}</h2>
                <p className="truncate text-xs text-slate-300">
                  {tenant.industry} · {tenant.region}, {tenant.country}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tenant drawer"
              className="rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge label={tenant.status} />
              <span className="text-xs text-[#64748B]">
                Plan: <strong className="text-[#0F172A]">{tenant.planName}</strong> ({tenant.billingCycle})
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-[#64748B] tabular-nums">
                MRR: <strong className="text-[#0F172A]">{formatGhs(tenant.monthlyValueGhs)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
              <Lock className="h-3.5 w-3.5 text-[#0B1336]" />
              <span>Isolated Tenant Inspection</span>
            </div>
          </div>

          <div className="flex items-center gap-1 border-b border-[#E2E8F0] px-6 pt-2">
            {(
              [
                { id: 'profile', label: 'Company Profile', icon: Building2 },
                { id: 'subscription', label: 'Subscription & Billing', icon: CreditCard },
                { id: 'usage', label: 'Tenant Usage', icon: Activity },
                { id: 'activity', label: 'Activity & Support', icon: FileClock },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#FF5B00] text-[#0B1336] font-semibold'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {activeTab === 'profile' && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Organization Registration & Contacts
                  </h3>
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-[#64748B]" />
                    <span>Edit Profile</span>
                  </button>
                </div>

                <dl className="grid grid-cols-1 gap-4 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Registered Legal Name</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-[#0F172A]">{tenant.name}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Trading Name</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-[#0F172A]">{tenant.tradingName}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Registration Reference</dt>
                    <dd className="mt-0.5 font-mono text-xs text-[#0F172A]">{tenant.registrationNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Industry Classification</dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A]">{tenant.industry}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Location & Address</dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A]">
                      {tenant.address} ({tenant.region}, {tenant.country})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Contact Email & Telephone</dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A]">
                      {tenant.contactEmail} · {tenant.contactPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Primary Company Administrator</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-[#0F172A]">{tenant.primaryAdminName}</dd>
                    <dd className="text-[11px] text-[#64748B]">{tenant.primaryAdminEmail}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Registered Date</dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A] tabular-nums">
                      {formatShortDate(tenant.registeredDate)}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Support Access & Tenant Isolation Boundary
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                        Unrestricted tenant impersonation is disabled. Platform administrators manage subscriptions and status from the control plane.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSupportAccessOpen(true)}
                      className="shrink-0 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1336] hover:bg-slate-50 whitespace-nowrap"
                    >
                      Request Bounded Access
                    </button>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'subscription' && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Commercial & Plan Entitlements
                  </h3>
                  <button
                    type="button"
                    onClick={openPlanModal}
                    className="rounded-md bg-[#FF5B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
                  >
                    Change Subscription
                  </button>
                </div>

                <dl className="grid grid-cols-2 gap-4 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Current Plan</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-[#0F172A]">{tenant.planName}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Billing Status</dt>
                    <dd className="mt-1">
                      <StatusBadge label={tenant.billingStatus} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Monthly Value</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-[#0F172A] tabular-nums">
                      {formatGhs(tenant.monthlyValueGhs)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Cycle Start Date</dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A] tabular-nums">
                      {formatShortDate(tenant.subscriptionStartDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Renewal Date</dt>
                    <dd className="mt-0.5 text-xs text-[#0F172A] tabular-nums">
                      {formatShortDate(tenant.renewalDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#64748B]">Configuration State</dt>
                    <dd className="mt-1">
                      <StatusBadge label={tenant.configStatus} />
                    </dd>
                  </div>
                </dl>

                <div>
                  <h4 className="mb-2 text-xs font-semibold text-[#0F172A]">Subscription History</h4>
                  {tenant.subscriptionHistory.length === 0 ? (
                    <p className="rounded-lg border border-[#E2E8F0] p-4 text-xs text-[#64748B]">
                      No commercial billing events recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                      {tenant.subscriptionHistory.map((item) => (
                        <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[#0F172A]">{item.event}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {formatShortDate(item.date)} · {item.plan}
                            </p>
                          </div>
                          <span className="font-semibold text-[#0F172A] tabular-nums">
                            {formatGhs(item.amountGhs)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === 'usage' && (
              <>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Operational Consumption & Quotas
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <p className="text-[11px] text-[#64748B]">Registered / Active Users</p>
                    <p className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                      {tenant.usersCount} / {tenant.activeUsersCount}
                    </p>
                    <p className="text-[11px] text-[#64748B] tabular-nums">Limit: {tenant.userLimit}</p>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <p className="text-[11px] text-[#64748B]">Branches / Departments</p>
                    <p className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                      {tenant.branchesCount} / {tenant.departmentsCount}
                    </p>
                    <p className="text-[11px] text-[#64748B] tabular-nums">Branch cap: {tenant.branchLimit}</p>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <p className="text-[11px] text-[#64748B]">Assets / Work Orders</p>
                    <p className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                      {formatNumber(tenant.assetsCount)} / {formatNumber(tenant.workOrdersCount)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">Cumulative records</p>
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border border-[#E2E8F0] p-4">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">User Seat Quota</span>
                      <span className="tabular-nums text-[#64748B]">
                        {tenant.usersCount} / {tenant.userLimit} ({userPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-sm bg-[#F1F5F9]">
                      <div
                        className="h-full rounded-sm"
                        style={{
                          width: `${userPct}%`,
                          backgroundColor: userPct >= 90 ? '#DC2626' : '#0B1336',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">Storage Consumption</span>
                      <span className="tabular-nums text-[#64748B]">
                        {tenant.storageUsedGb} GB / {tenant.storageLimitGb} GB ({storagePct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-sm bg-[#F1F5F9]">
                      <div
                        className="h-full rounded-sm"
                        style={{
                          width: `${storagePct}%`,
                          backgroundColor: storagePct >= 90 ? '#D97706' : '#FF5B00',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">24h API Consumption</span>
                      <span className="tabular-nums text-[#64748B]">
                        {formatNumber(tenant.apiCalls24h)} / {formatNumber(tenant.apiLimit24h)} ({apiPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-sm bg-[#F1F5F9]">
                      <div
                        className="h-full rounded-sm"
                        style={{
                          width: `${apiPct}%`,
                          backgroundColor: apiPct >= 90 ? '#DC2626' : '#16A34A',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateTo({ workspace: 'tenant-ops', selectedTenantId: tenant.id });
                    }}
                    className="text-xs font-semibold text-[#FF5B00] hover:underline"
                  >
                    Open full operational telemetry in Tenant Operations →
                  </button>
                </div>
              </>
            )}

            {activeTab === 'activity' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <p className="text-[11px] text-[#64748B]">30-Day Admin & Staff Logins</p>
                    <p className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                      {formatNumber(tenant.loginCount30d)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <p className="text-[11px] text-[#64748B]">Last Administrative Activity</p>
                    <p className="mt-1 text-xs font-semibold text-[#0F172A] tabular-nums">
                      {formatDateTime(tenant.lastAdminActivity)}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold text-[#0F172A]">Recent Tenant Control Events</h4>
                  <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                    {tenant.recentActivities.map((act) => (
                      <div key={act.id} className="px-4 py-2.5 text-xs">
                        <p className="font-medium text-[#0F172A]">{act.summary}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {act.actor} · {formatDateTime(act.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold text-[#0F172A]">
                    Support History ({tenantTickets.length})
                  </h4>
                  {tenantTickets.length === 0 ? (
                    <p className="rounded-lg border border-[#E2E8F0] p-4 text-xs text-[#64748B]">
                      No open or historical support tickets for this organization.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                      {tenantTickets.map((tkt) => (
                        <button
                          key={tkt.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            navigateTo({ workspace: 'support', selectedTicketId: tkt.id });
                          }}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-[#F8FAFC]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#0F172A]">
                              <span className="font-mono text-[#64748B]">{tkt.ticketCode}</span> · {tkt.subject}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {tkt.category} · Assigned: {tkt.assignedAdmin}
                            </p>
                          </div>
                          <StatusBadge label={tkt.status} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigateTo('audit');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1336] hover:text-[#FF5B00]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>View Audit History</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {tenant.status === 'Pending Onboarding' && (
                <button
                  type="button"
                  onClick={() => setConfirmAction('activate')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Activate Tenant</span>
                </button>
              )}
              {(tenant.status === 'Suspended' || tenant.status === 'Expired') && (
                <button
                  type="button"
                  onClick={() => setConfirmAction('reactivate')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span>Reactivate Tenant</span>
                </button>
              )}
              {(tenant.status === 'Active' || tenant.status === 'Trial') && (
                <>
                  <button
                    type="button"
                    disabled={resendingActivation}
                    onClick={() => setResendConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1336] hover:border-[#FF5B00] hover:text-[#FF5B00] disabled:opacity-50"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#FF5B00]" />
                    <span>{resendingActivation ? 'Resending...' : 'Resend Activation Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('suspend')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-rose-100"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>Suspend Tenant</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={resendConfirmOpen}
        variant="primary"
        title={`Resend Activation Link for ${tenant.tradingName}?`}
        description={`Generates a fresh single-use activation token for ${tenant.primaryAdminEmail} with 24-hour validity and invalidates any previous unused tokens.`}
        consequences={[
          `A fresh activation link will be delivered to ${tenant.primaryAdminEmail}.`,
          'Previous unredeemed activation tokens for this email will be invalidated.',
          'Action will be recorded in the immutable platform audit trail.',
        ]}
        confirmLabel="Resend Activation Link"
        onConfirm={async () => {
          setResendingActivation(true);
          try {
            await resendTenantActivationEmail(tenant.id);
          } finally {
            setResendingActivation(false);
            setResendConfirmOpen(false);
          }
        }}
        onCancel={() => setResendConfirmOpen(false)}
      />

      <ConfirmationDialog
        open={confirmAction === 'suspend'}
        variant="danger"
        title={`Suspend ${tenant.tradingName}?`}
        description="Suspending an organization immediately blocks tenant staff logins and external API calls while preserving all maintenance and financial data."
        consequences={[
          `All ${tenant.usersCount} staff and technician sessions will be terminated.`,
          'Preventive maintenance generation and QR portal intake will pause.',
          'Tenant database records, assets, and audit history remain preserved.',
        ]}
        confirmLabel="Suspend Organization"
        requireReason
        onConfirm={(reason) => {
          updateTenantStatus(tenant.id, 'Suspended', reason);
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmationDialog
        open={confirmAction === 'activate' || confirmAction === 'reactivate'}
        variant="primary"
        title={`${confirmAction === 'activate' ? 'Activate' : 'Reactivate'} ${tenant.tradingName}?`}
        description="Restores full Facility Mode and Contractor Mode operational access for authorized tenant users."
        consequences={[
          'Tenant login endpoints and scheduled maintenance jobs will resume immediately.',
          'Action will be recorded in the immutable platform audit trail.',
        ]}
        confirmLabel={confirmAction === 'activate' ? 'Activate Tenant' : 'Reactivate Tenant'}
        requireReason
        onConfirm={(reason) => {
          updateTenantStatus(tenant.id, 'Active', reason);
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-xl rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">Edit Tenant Organization Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Registered Name</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Trading Name</label>
                <input
                  required
                  value={editForm.tradingName}
                  onChange={(e) => setEditForm((f) => ({ ...f, tradingName: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Industry</label>
                <select
                  value={editForm.industry}
                  onChange={(e) => setEditForm((f) => ({ ...f, industry: e.target.value as TenantIndustry }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Country</label>
                <input
                  required
                  value={editForm.country}
                  onChange={(e) => setEditForm((f) => ({ ...f, country: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Region / City</label>
                <input
                  required
                  value={editForm.region}
                  onChange={(e) => setEditForm((f) => ({ ...f, region: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Primary Admin Name</label>
                <input
                  required
                  value={editForm.primaryAdminName}
                  onChange={(e) => setEditForm((f) => ({ ...f, primaryAdminName: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#0F172A]">Primary Admin Email</label>
                <input
                  type="email"
                  required
                  value={editForm.primaryAdminEmail}
                  onChange={(e) => setEditForm((f) => ({ ...f, primaryAdminEmail: e.target.value }))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <form
            onSubmit={handleChangePlan}
            className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">Change Tenant Subscription Plan</h3>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-xs text-[#64748B]">
                Select a target subscription tier for <strong className="text-[#0F172A]">{tenant.tradingName}</strong>.
              </p>
              <div className="space-y-2">
                {plans.map((p) => (
                  <label
                    key={p.code}
                    className={`flex cursor-pointer items-center justify-between rounded-md border p-3 text-xs transition-colors ${
                      selectedPlanCode === p.code
                        ? 'border-[#FF5B00] bg-orange-50/40'
                        : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="planCode"
                        value={p.code}
                        checked={selectedPlanCode === p.code}
                        onChange={() => setSelectedPlanCode(p.code)}
                        className="accent-[#FF5B00]"
                      />
                      <span>
                        <span className="block font-semibold text-[#0F172A]">{p.name}</span>
                        <span className="text-[11px] text-[#64748B]">
                          {p.userAllowance} users · {p.branchAllowance} branches · {p.storageAllowanceGb} GB
                        </span>
                      </span>
                    </span>
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {formatGhs(p.monthlyPriceGhs)}/mo
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
              >
                Apply Plan Change
              </button>
            </div>
          </form>
        </div>
      )}

      {supportAccessOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <form
            onSubmit={handleSupportAccess}
            className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Request Time-Limited Support Authorization
              </h3>
              <button
                type="button"
                onClick={() => setSupportAccessOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <p className="text-[#64748B]">
                ZemiFix prohibits silent tenant impersonation. Submitting this request logs a time-bound authorization request requiring tenant consent.
              </p>
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Duration Window</label>
                <select
                  value={accessDuration}
                  onChange={(e) => setAccessDuration(Number(e.target.value))}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  <option value={15}>15 minutes (Emergency Diagnostic)</option>
                  <option value={30}>30 minutes (Standard Support)</option>
                  <option value={60}>60 minutes (Configuration Audit)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">
                  Ticket Reference & Justification *
                </label>
                <textarea
                  required
                  rows={3}
                  value={accessReason}
                  onChange={(e) => setAccessReason(e.target.value)}
                  placeholder="e.g., Investigating SUP-4082 permission mapping with tenant admin approval..."
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setSupportAccessOpen(false)}
                className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#0B1336] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#16204E]"
              >
                Log Authorization Request
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

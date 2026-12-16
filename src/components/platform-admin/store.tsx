'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CONFIG,
  INITIAL_FAILED_JOBS,
  INITIAL_INVOICES,
  INITIAL_LIFECYCLE,
  INITIAL_NOTIFICATIONS,
  INITIAL_ONBOARDING,
  INITIAL_PAYMENTS,
  INITIAL_PLANS,
  INITIAL_PLATFORM_USERS,
  INITIAL_ROLES,
  INITIAL_SECURITY_EVENTS,
  INITIAL_SERVICES,
  INITIAL_TENANTS,
  INITIAL_TICKETS,
} from './mockData';
import type {
  AuditActionCategory,
  AuditLogRecord,
  BackgroundJobFailure,
  GlobalPlatformConfig,
  InvoiceStatus,
  OnboardingApplication,
  OnboardingStage,
  PaymentMethodType,
  PaymentTransaction,
  PermissionAction,
  PermissionCategory,
  PlatformAdminUser,
  PlatformInvoice,
  PlatformNotification,
  PlatformRoleCode,
  PlatformRoleDefinition,
  PlatformServiceStatus,
  PlatformWorkspaceId,
  SecurityEvent,
  SecurityEventStatus,
  SecuritySeverity,
  SubscriptionLifecycleItem,
  SubscriptionPlan,
  SubscriptionPlanCode,
  SupportPriority,
  SupportTicket,
  SupportTicketStatus,
  TenantAccountStatus,
  TenantRecord,
  ToastMessage,
} from './types';
import { pseudoChecksum } from './utils';

interface NavigationIntent {
  workspace: PlatformWorkspaceId;
  tenantStatusFilter?: TenantAccountStatus | 'All';
  selectedTenantId?: string;
  selectedOnboardingId?: string;
  selectedSecurityId?: string;
  selectedTicketId?: string;
  selectedAuditId?: string;
}

interface PlatformAdminStoreValue {
  activeWorkspace: PlatformWorkspaceId;
  navigateTo: (intent: NavigationIntent | PlatformWorkspaceId) => void;
  tenantStatusFilter: TenantAccountStatus | 'All';
  setTenantStatusFilter: (status: TenantAccountStatus | 'All') => void;

  // Deep-linked selections
  selectedTenantId: string | null;
  setSelectedTenantId: (id: string | null) => void;
  selectedOnboardingId: string | null;
  setSelectedOnboardingId: (id: string | null) => void;
  selectedSecurityId: string | null;
  setSelectedSecurityId: (id: string | null) => void;
  selectedTicketId: string | null;
  setSelectedTicketId: (id: string | null) => void;
  selectedAuditId: string | null;
  setSelectedAuditId: (id: string | null) => void;

  // Domain state
  tenants: TenantRecord[];
  onboardingApps: OnboardingApplication[];
  plans: SubscriptionPlan[];
  lifecycleItems: SubscriptionLifecycleItem[];
  invoices: PlatformInvoice[];
  payments: PaymentTransaction[];
  platformUsers: PlatformAdminUser[];
  roles: PlatformRoleDefinition[];
  services: PlatformServiceStatus[];
  failedJobs: BackgroundJobFailure[];
  securityEvents: SecurityEvent[];
  tickets: SupportTicket[];
  auditLogs: AuditLogRecord[];
  config: GlobalPlatformConfig;
  notifications: PlatformNotification[];
  toasts: ToastMessage[];
  currentAdmin: PlatformAdminUser;

  // Actions
  notify: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;

  updateTenantStatus: (tenantId: string, nextStatus: TenantAccountStatus, reason: string) => void;
  updateTenantProfile: (tenantId: string, updates: Partial<Pick<TenantRecord, 'name' | 'tradingName' | 'industry' | 'country' | 'region' | 'address' | 'contactEmail' | 'contactPhone' | 'primaryAdminName' | 'primaryAdminEmail'>>) => void;
  changeTenantPlan: (tenantId: string, nextPlanCode: SubscriptionPlanCode) => void;
  requestSupportAccess: (tenantId: string, justification: string, durationMinutes: number) => void;
  resendTenantActivationEmail: (tenantId: string) => Promise<{ success: boolean; message: string }>;

  updateOnboardingStage: (appId: string, nextStage: OnboardingStage, note: string) => void;
  toggleOnboardingCheck: (appId: string, key: keyof OnboardingApplication['checklist']) => void;
  createOnboardingApp: (app: Omit<OnboardingApplication, 'id' | 'referenceCode' | 'submittedAt' | 'documents' | 'reviewHistory'>) => OnboardingApplication;
  provisionTenantFromOnboarding: (appId: string) => TenantRecord | null;

  savePlan: (plan: SubscriptionPlan) => void;
  togglePlanActive: (code: SubscriptionPlanCode) => void;
  updateLifecycleStatus: (subId: string, status: SubscriptionLifecycleItem['status'], targetPlanCode?: SubscriptionPlanCode) => void;

  updateInvoiceStatus: (invoiceId: string, status: InvoiceStatus, method?: PaymentMethodType, note?: string) => void;
  recordDemoPayment: (invoiceId: string, method: PaymentMethodType) => void;

  invitePlatformUser: (input: { name: string; email: string; roleCode: PlatformRoleCode; department: string }) => void;
  updatePlatformUser: (userId: string, updates: Partial<Pick<PlatformAdminUser, 'name' | 'roleCode' | 'roleName' | 'department'>>) => void;
  togglePlatformUserStatus: (userId: string, nextStatus: 'Active' | 'Suspended', reason: string) => void;
  resetPlatformUserAccess: (userId: string) => void;

  toggleRolePermission: (roleCode: PlatformRoleCode, category: PermissionCategory, action: PermissionAction) => void;

  retryBackgroundJob: (jobId: string) => void;
  updateServiceState: (serviceId: string, status: PlatformServiceStatus['status']) => void;

  updateSecurityEvent: (eventId: string, updates: { status?: SecurityEventStatus; severity?: SecuritySeverity; assignedTo?: string; note?: string }) => void;

  updateTicket: (ticketId: string, updates: { status?: SupportTicketStatus; priority?: SupportPriority; assignedAdmin?: string; resolutionNotes?: string }) => void;
  addTicketMessage: (ticketId: string, visibility: 'customer' | 'internal', body: string) => void;
  createSupportTicket: (input: { tenantId: string; subject: string; category: SupportTicket['category']; priority: SupportPriority; body: string }) => SupportTicket;

  updateConfig: (nextConfig: GlobalPlatformConfig, summary: string) => void;
}

const PlatformAdminContext = createContext<PlatformAdminStoreValue | null>(null);

export function PlatformAdminProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspace] = useState<PlatformWorkspaceId>('overview');
  const [tenantStatusFilter, setTenantStatusFilter] = useState<TenantAccountStatus | 'All'>('All');

  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [selectedOnboardingId, setSelectedOnboardingId] = useState<string | null>(null);
  const [selectedSecurityId, setSelectedSecurityId] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);

  const [tenants, setTenants] = useState<TenantRecord[]>(INITIAL_TENANTS);
  const [onboardingApps, setOnboardingApps] = useState<OnboardingApplication[]>(INITIAL_ONBOARDING);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(INITIAL_PLANS);
  const [lifecycleItems, setLifecycleItems] = useState<SubscriptionLifecycleItem[]>(INITIAL_LIFECYCLE);
  const [invoices, setInvoices] = useState<PlatformInvoice[]>(INITIAL_INVOICES);
  const [payments, setPayments] = useState<PaymentTransaction[]>(INITIAL_PAYMENTS);
  const [platformUsers, setPlatformUsers] = useState<PlatformAdminUser[]>(INITIAL_PLATFORM_USERS);
  const [roles, setRoles] = useState<PlatformRoleDefinition[]>(INITIAL_ROLES);
  const [services, setServices] = useState<PlatformServiceStatus[]>(INITIAL_SERVICES);
  const [failedJobs, setFailedJobs] = useState<BackgroundJobFailure[]>(INITIAL_FAILED_JOBS);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>(INITIAL_SECURITY_EVENTS);
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(INITIAL_AUDIT_LOGS);
  const [config, setConfig] = useState<GlobalPlatformConfig>(INITIAL_CONFIG);
  const [notifications, setNotifications] = useState<PlatformNotification[]>(INITIAL_NOTIFICATIONS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Fetch live Platform Admin session and DB tenants on client mount
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;

    // Fetch authenticated Platform Admin profile
    fetch(`${origin}/api/platform/auth/me`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.admin) {
          setPlatformUsers((prev) => {
            const exists = prev.find((u) => u.email === data.admin.email);
            if (exists) {
              return prev.map((u) =>
                u.email === data.admin.email
                  ? { ...u, name: data.admin.name, roleName: data.admin.roleName, roleCode: data.admin.roleCode }
                  : u
              );
            }
            const liveUser: PlatformAdminUser = {
              id: data.admin.id,
              name: data.admin.name,
              email: data.admin.email,
              roleCode: data.admin.roleCode,
              roleName: data.admin.roleName,
              status: 'Active',
              mfaStatus: data.admin.mfaEnabled ? 'TOTP Enabled' : 'Enrollment Pending',
              lastLogin: 'Just now',
              createdDate: new Date().toISOString().slice(0, 10),
              department: 'Platform Control',
              loginHistory: [],
              recentActions: [],
            };
            return [liveUser, ...prev];
          });
        }
      })
      .catch(() => {});

    // Fetch live tenants from Platform DB (zemifix_platform_dev)
    fetch(`${origin}/api/platform/tenants`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.tenants && Array.isArray(data.tenants)) {
          const dbTenants: TenantRecord[] = data.tenants.map((t: any, idx: number) => {
            const planName = t.subscription?.plan?.name || 'Starter Trial';
            const planCode = t.subscription?.plan?.code || 'FREE_TRIAL';
            const statusLabel =
              t.status === 'ACTIVE' ? 'Active' : t.status === 'SUSPENDED' ? 'Suspended' : 'Trial';

            return {
              id: t.id,
              tenantCode: `ZMX-GH-0${160 + idx}`,
              name: t.name,
              tradingName: t.name,
              registrationNumber: `REG-${t.id.slice(0, 8).toUpperCase()}`,
              industry: 'Facilities Management',
              country: 'Ghana',
              region: 'Greater Accra',
              address: 'Commercial Building',
              contactEmail: `admin@${t.slug}.com`,
              contactPhone: '+233 24 000 0000',
              primaryAdminName: 'Company Administrator',
              primaryAdminEmail: `admin@${t.slug}.com`,
              planCode: planCode as any,
              planName,
              billingCycle: 'Monthly',
              status: statusLabel as any,
              billingStatus: statusLabel === 'Active' ? 'Current' : 'Trial',
              registeredDate: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '2026-12-01',
              subscriptionStartDate: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '2026-12-01',
              renewalDate: '2027-12-01',
              monthlyValueGhs: Number(t.subscription?.plan?.priceMonthly || 450),
              usersCount: 1,
              activeUsersCount: 1,
              userLimit: t.subscription?.plan?.maxUsers || 15,
              branchesCount: 1,
              branchLimit: 5,
              departmentsCount: 1,
              assetsCount: 10,
              workOrdersCount: 2,
              storageUsedGb: 0.5,
              storageLimitGb: 50,
              apiCalls24h: 300,
              apiLimit24h: 10000,
              uptimePct: 100,
              lastAdminActivity: t.updatedAt || t.createdAt,
              loginCount30d: 5,
              configStatus: 'Verified',
              provisioningMethod: 'Isolated Database',
              recentActivities: [],
              subscriptionHistory: [],
              usageHistory: [],
            };
          });

          setTenants((prev) => {
            // Deduplicate by ID
            const existingIds = new Set(dbTenants.map((t) => t.id));
            const remainingMocks = prev.filter((t) => !existingIds.has(t.id));
            return [...dbTenants, ...remainingMocks];
          });
        }
      })
      .catch(() => {});
  }, []);

  const currentAdmin = useMemo(() => platformUsers[0], [platformUsers]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const appendAudit = useCallback(
    (entry: {
      action: string;
      category: AuditActionCategory;
      resource: string;
      tenantAffected: string;
      outcome?: AuditLogRecord['outcome'];
      severity?: AuditLogRecord['severity'];
      details: Record<string, string | number | boolean>;
    }) => {
      setAuditLogs((prev) => {
        const latest = prev[0];
        const refNum = 90483 + prev.length;
        const ts = new Date().toISOString();
        const previousChecksum = latest ? latest.checksum : '00000000000000000000000000000000';
        const checksum = pseudoChecksum(`${previousChecksum}:${entry.action}:${ts}:${entry.resource}`);
        const newRecord: AuditLogRecord = {
          id: `aud-${Date.now()}`,
          referenceId: `AUD-${refNum}`,
          timestamp: ts,
          actor: currentAdmin.name,
          role: currentAdmin.roleName,
          action: entry.action,
          category: entry.category,
          resource: entry.resource,
          tenantAffected: entry.tenantAffected,
          ipAddress: '154.160.22.14',
          outcome: entry.outcome ?? 'Success',
          severity: entry.severity ?? 'Info',
          checksum,
          previousChecksum,
          details: entry.details,
        };
        return [newRecord, ...prev];
      });
    },
    [currentAdmin]
  );

  const navigateTo = useCallback((intent: NavigationIntent | PlatformWorkspaceId) => {
    if (typeof intent === 'string') {
      setActiveWorkspace(intent);
      return;
    }
    setActiveWorkspace(intent.workspace);
    if (intent.tenantStatusFilter !== undefined) {
      setTenantStatusFilter(intent.tenantStatusFilter);
    }
    if (intent.selectedTenantId !== undefined) setSelectedTenantId(intent.selectedTenantId);
    if (intent.selectedOnboardingId !== undefined) setSelectedOnboardingId(intent.selectedOnboardingId);
    if (intent.selectedSecurityId !== undefined) setSelectedSecurityId(intent.selectedSecurityId);
    if (intent.selectedTicketId !== undefined) setSelectedTicketId(intent.selectedTicketId);
    if (intent.selectedAuditId !== undefined) setSelectedAuditId(intent.selectedAuditId);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const updateTenantStatus = useCallback(
    (tenantId: string, nextStatus: TenantAccountStatus, reason: string) => {
      const target = tenants.find((t) => t.id === tenantId);
      if (!target) return;

      // Invoke API if endpoint exists
      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      if (nextStatus === 'Suspended') {
        fetch(`${origin}/api/platform/tenants/${tenantId}/suspend`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        }).catch((_e) => {});
      } else if (nextStatus === 'Active') {
        fetch(`${origin}/api/platform/tenants/${tenantId}/restore`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        }).catch((_e) => {});
      }

      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                status: nextStatus,
                billingStatus:
                  nextStatus === 'Suspended'
                    ? 'Suspended'
                    : nextStatus === 'Active'
                    ? 'Current'
                    : nextStatus === 'Cancelled'
                    ? 'Cancelled'
                    : t.billingStatus,
                recentActivities: [
                  {
                    id: `act-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    summary: `Account status changed from ${t.status} to ${nextStatus} (${reason})`,
                    actor: currentAdmin.name,
                  },
                  ...t.recentActivities,
                ],
              }
            : t
        )
      );
      appendAudit({
        action: `TENANT_STATUS_${nextStatus.toUpperCase().replace(/\s+/g, '_')}`,
        category: 'Tenant Lifecycle',
        resource: `Tenant (${target.tenantCode})`,
        tenantAffected: target.name,
        severity: nextStatus === 'Suspended' || nextStatus === 'Cancelled' ? 'High' : 'Info',
        details: { previousStatus: target.status, nextStatus, reason, dataPreserved: true },
      });
      notify({
        type: nextStatus === 'Suspended' ? 'warning' : 'success',
        title: `${target.tradingName} set to ${nextStatus}`,
        description: 'Action recorded in immutable audit ledger.',
      });
    },
    [tenants, currentAdmin.name, appendAudit, notify]
  );

  const resendTenantActivationEmail = useCallback(
    async (tenantId: string): Promise<{ success: boolean; message: string }> => {
      const target = tenants.find((t) => t.id === tenantId);
      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      const csrfToken =
        typeof window !== 'undefined'
          ? document.cookie
              .split('; ')
              .find((row) => row.startsWith('zemifix_platform_csrf='))
              ?.split('=')[1] ?? ''
          : '';

      try {
        const res = await fetch(`${origin}/api/platform/tenants/${tenantId}/resend-activation`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to resend activation link');
        }

        appendAudit({
          action: 'TENANT_ADMIN_ACTIVATION_RESENT',
          category: 'Tenant Lifecycle',
          resource: `Tenant (${target?.tenantCode ?? tenantId})`,
          tenantAffected: target?.name ?? tenantId,
          severity: 'Info',
          details: { adminEmail: data.adminEmail ?? target?.primaryAdminEmail ?? '' },
        });

        notify({
          type: 'success',
          title: 'Activation email sent',
          description: `Fresh activation link sent to ${data.adminEmail ?? target?.primaryAdminEmail ?? 'administrator'}.`,
        });

        return { success: true, message: data.message || 'Activation email sent.' };
      } catch (err: any) {
        notify({
          type: 'error',
          title: 'Resend activation failed',
          description: err.message || 'Failed to resend activation link.',
        });
        throw err;
      }
    },
    [tenants, appendAudit, notify]
  );

  const updateTenantProfile = useCallback(
    (
      tenantId: string,
      updates: Partial<
        Pick<
          TenantRecord,
          | 'name'
          | 'tradingName'
          | 'industry'
          | 'country'
          | 'region'
          | 'address'
          | 'contactEmail'
          | 'contactPhone'
          | 'primaryAdminName'
          | 'primaryAdminEmail'
        >
      >
    ) => {
      const target = tenants.find((t) => t.id === tenantId);
      if (!target) return;
      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                ...updates,
                recentActivities: [
                  {
                    id: `act-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    summary: 'Platform administrator updated organization profile metadata',
                    actor: currentAdmin.name,
                  },
                  ...t.recentActivities,
                ],
              }
            : t
        )
      );
      appendAudit({
        action: 'TENANT_PROFILE_UPDATED',
        category: 'Tenant Lifecycle',
        resource: `Tenant (${target.tenantCode})`,
        tenantAffected: target.name,
        details: { updatedFields: Object.keys(updates).join(', ') },
      });
      notify({ type: 'success', title: 'Tenant profile updated', description: target.name });
    },
    [tenants, currentAdmin.name, appendAudit, notify]
  );

  const changeTenantPlan = useCallback(
    (tenantId: string, nextPlanCode: SubscriptionPlanCode) => {
      const target = tenants.find((t) => t.id === tenantId);
      const nextPlan = plans.find((p) => p.code === nextPlanCode);
      if (!target || !nextPlan) return;

      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                planCode: nextPlan.code,
                planName: nextPlan.name,
                userLimit: nextPlan.userAllowance,
                branchLimit: nextPlan.branchAllowance,
                storageLimitGb: nextPlan.storageAllowanceGb,
                apiLimit24h: nextPlan.apiQuotaDaily,
                monthlyValueGhs: nextPlan.monthlyPriceGhs,
                subscriptionHistory: [
                  {
                    id: `sh-${Date.now()}`,
                    date: new Date().toISOString().slice(0, 10),
                    event: `Plan changed ${t.planName} -> ${nextPlan.name}`,
                    plan: nextPlan.name,
                    amountGhs: nextPlan.monthlyPriceGhs,
                  },
                  ...t.subscriptionHistory,
                ],
              }
            : t
        )
      );
      setLifecycleItems((prev) =>
        prev.map((s) =>
          s.tenantId === tenantId
            ? {
                ...s,
                planCode: nextPlan.code,
                planName: nextPlan.name,
                mrrGhs: nextPlan.monthlyPriceGhs,
                status: nextPlan.code === 'FREE_TRIAL' ? 'Trial' : 'Active',
                targetPlanName: undefined,
              }
            : s
        )
      );
      appendAudit({
        action: 'TENANT_SUBSCRIPTION_CHANGED',
        category: 'Subscription & Billing',
        resource: `Tenant (${target.tenantCode})`,
        tenantAffected: target.name,
        details: { previousPlan: target.planName, nextPlan: nextPlan.name, monthlyGhs: nextPlan.monthlyPriceGhs },
      });
      notify({
        type: 'success',
        title: `Subscription updated to ${nextPlan.name}`,
        description: `${target.tradingName} entitlements updated.`,
      });
    },
    [tenants, plans, appendAudit, notify]
  );

  const requestSupportAccess = useCallback(
    (tenantId: string, justification: string, durationMinutes: number) => {
      const target = tenants.find((t) => t.id === tenantId);
      if (!target) return;
      appendAudit({
        action: 'SUPPORT_ACCESS_REQUEST_LOGGED',
        category: 'Support Governance',
        resource: `Tenant (${target.tenantCode})`,
        tenantAffected: target.name,
        severity: 'Warning',
        details: {
          justification,
          requestedDurationMinutes: durationMinutes,
          requiresTenantApproval: true,
          unrestrictedImpersonationBlocked: true,
        },
      });
      notify({
        type: 'info',
        title: 'Time-limited support authorization logged',
        description: `Request queued for ${durationMinutes} min bounded access to ${target.tradingName}.`,
      });
    },
    [tenants, appendAudit, notify]
  );

  const updateOnboardingStage = useCallback(
    (appId: string, nextStage: OnboardingStage, note: string) => {
      const app = onboardingApps.find((a) => a.id === appId);
      if (!app) return;
      setOnboardingApps((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                stage: nextStage,
                rejectionReason: nextStage === 'Rejected' ? note : a.rejectionReason,
                infoRequestNote: nextStage === 'Verification Pending' ? note : a.infoRequestNote,
                reviewHistory: [
                  {
                    id: `rh-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    actor: currentAdmin.name,
                    action: nextStage,
                    note,
                  },
                  ...a.reviewHistory,
                ],
              }
            : a
        )
      );
      appendAudit({
        action: `ONBOARDING_${nextStage.toUpperCase().replace(/\s+/g, '_')}`,
        category: 'Tenant Provisioning',
        resource: `Onboarding (${app.referenceCode})`,
        tenantAffected: app.companyName,
        severity: nextStage === 'Rejected' ? 'Warning' : 'Info',
        details: { previousStage: app.stage, nextStage, note },
      });
      notify({
        type: nextStage === 'Rejected' ? 'warning' : 'success',
        title: `${app.referenceCode} moved to ${nextStage}`,
        description: app.companyName,
      });
    },
    [onboardingApps, currentAdmin.name, appendAudit, notify]
  );

  const toggleOnboardingCheck = useCallback(
    (appId: string, key: keyof OnboardingApplication['checklist']) => {
      setOnboardingApps((prev) =>
        prev.map((a) =>
          a.id === appId
            ? { ...a, checklist: { ...a.checklist, [key]: !a.checklist[key] } }
            : a
        )
      );
    },
    []
  );

  const createOnboardingApp = useCallback(
    (
      input: Omit<
        OnboardingApplication,
        'id' | 'referenceCode' | 'submittedAt' | 'documents' | 'reviewHistory'
      >
    ): OnboardingApplication => {
      const newApp: OnboardingApplication = {
        ...input,
        id: `onb-${Date.now()}`,
        referenceCode: `ONB-2026-0${88 + onboardingApps.length}`,
        submittedAt: new Date().toISOString(),
        documents: [
          {
            id: `doc-${Date.now()}`,
            name: `${input.tradingName.replace(/\s+/g, '_')}_Registration_Pack.pdf`,
            type: 'Registration Certificate',
            verified: input.checklist.businessRegistrationVerified,
            uploadedAt: new Date().toISOString().slice(0, 10),
          },
        ],
        reviewHistory: [
          {
            id: `rh-${Date.now()}`,
            timestamp: new Date().toISOString(),
            actor: currentAdmin.name,
            action: input.stage,
            note: 'Created via Super Admin Onboarding Wizard (Prototype Record).',
          },
        ],
      };
      setOnboardingApps((prev) => [newApp, ...prev]);
      appendAudit({
        action: 'ONBOARDING_APPLICATION_CREATED',
        category: 'Tenant Provisioning',
        resource: `Onboarding (${newApp.referenceCode})`,
        tenantAffected: newApp.companyName,
        details: { requestedPlan: newApp.requestedPlan, stage: newApp.stage },
      });
      notify({
        type: 'success',
        title: `Application ${newApp.referenceCode} saved`,
        description: `${newApp.companyName} added to pipeline.`,
      });
      return newApp;
    },
    [onboardingApps.length, currentAdmin.name, appendAudit, notify]
  );

  const provisionTenantFromOnboarding = useCallback(
    (appId: string): TenantRecord | null => {
      const app = onboardingApps.find((a) => a.id === appId);
      if (!app) return null;
      const plan = plans.find((p) => p.code === app.requestedPlan) ?? plans[1];
      const nextCodeNum = 161 + tenants.length;
      const newTenant: TenantRecord = {
        id: `ten-${Date.now()}`,
        tenantCode: `ZMX-GH-0${nextCodeNum}`,
        name: app.companyName,
        tradingName: app.tradingName,
        registrationNumber: app.registrationNumber,
        industry: app.industry,
        country: app.country,
        region: app.region,
        address: app.address,
        contactEmail: app.contactEmail,
        contactPhone: app.contactPhone,
        primaryAdminName: app.primaryAdminName,
        primaryAdminEmail: app.primaryAdminEmail,
        planCode: plan.code,
        planName: plan.name,
        billingCycle: app.billingCycle,
        status: plan.code === 'FREE_TRIAL' ? 'Trial' : 'Active',
        billingStatus: plan.code === 'FREE_TRIAL' ? 'Trial' : 'Current',
        registeredDate: new Date().toISOString().slice(0, 10),
        subscriptionStartDate: new Date().toISOString().slice(0, 10),
        renewalDate: '2027-11-24',
        monthlyValueGhs: plan.monthlyPriceGhs,
        usersCount: 1,
        activeUsersCount: 1,
        userLimit: plan.userAllowance,
        branchesCount: app.estimatedBranches,
        branchLimit: plan.branchAllowance,
        departmentsCount: 1,
        assetsCount: 0,
        workOrdersCount: 0,
        storageUsedGb: 0.2,
        storageLimitGb: plan.storageAllowanceGb,
        apiCalls24h: 120,
        apiLimit24h: plan.apiQuotaDaily,
        uptimePct: 100,
        lastAdminActivity: new Date().toISOString(),
        loginCount30d: 1,
        configStatus: 'Verified',
        provisioningMethod: plan.code === 'ENTERPRISE' ? 'Isolated Database' : 'Dedicated Schema',
        recentActivities: [
          {
            id: `act-${Date.now()}`,
            timestamp: new Date().toISOString(),
            summary: 'Controlled tenant provisioning completed',
            actor: currentAdmin.name,
          },
        ],
        subscriptionHistory: [
          {
            id: `sh-${Date.now()}`,
            date: new Date().toISOString().slice(0, 10),
            event: `Provisioned on ${plan.name}`,
            plan: plan.name,
            amountGhs: plan.monthlyPriceGhs,
          },
        ],
        usageHistory: [
          { month: 'Jun', activeUsers: 0, storageGb: 0, apiCallsK: 0 },
          { month: 'Jul', activeUsers: 0, storageGb: 0, apiCallsK: 0 },
          { month: 'Aug', activeUsers: 0, storageGb: 0, apiCallsK: 0 },
          { month: 'Sep', activeUsers: 0, storageGb: 0, apiCallsK: 0 },
          { month: 'Oct', activeUsers: 0, storageGb: 0, apiCallsK: 0 },
          { month: 'Nov', activeUsers: 1, storageGb: 0.2, apiCallsK: 1 },
        ],
      };

      // Invoke POST /api/platform/tenants if API available
      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      fetch(`${origin}/api/platform/tenants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTenant.name,
          slug: newTenant.tradingName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          tenantCode: newTenant.tenantCode,
          adminEmail: newTenant.primaryAdminEmail,
          adminName: newTenant.primaryAdminName,
        }),
      }).catch((_e) => {});

      setTenants((prev) => [newTenant, ...prev]);
      setOnboardingApps((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                stage: 'Active',
                reviewHistory: [
                  {
                    id: `rh-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    actor: currentAdmin.name,
                    action: 'Active (Provisioned)',
                    note: `Tenant workspace ${newTenant.tenantCode} initialized in registry.`,
                  },
                  ...a.reviewHistory,
                ],
              }
            : a
        )
      );
      appendAudit({
        action: 'TENANT_PROVISIONED',
        category: 'Tenant Provisioning',
        resource: `Tenant (${newTenant.tenantCode})`,
        tenantAffected: newTenant.name,
        details: { plan: plan.name, isolationMode: newTenant.provisioningMethod },
      });
      notify({
        type: 'success',
        title: `Tenant ${newTenant.tenantCode} provisioned`,
        description: `${newTenant.tradingName} added to active tenant registry.`,
      });
      return newTenant;
    },
    [onboardingApps, plans, tenants.length, currentAdmin.name, appendAudit, notify]
  );

  const savePlan = useCallback(
    (plan: SubscriptionPlan) => {
      setPlans((prev) => {
        const exists = prev.some((p) => p.code === plan.code);
        return exists ? prev.map((p) => (p.code === plan.code ? plan : p)) : [...prev, plan];
      });
      appendAudit({
        action: 'SUBSCRIPTION_PLAN_SAVED',
        category: 'Subscription & Billing',
        resource: `Plan (${plan.code})`,
        tenantAffected: 'All Subscribing Tenants',
        details: { monthlyGhs: plan.monthlyPriceGhs, userAllowance: plan.userAllowance },
      });
      notify({ type: 'success', title: `Plan "${plan.name}" updated` });
    },
    [appendAudit, notify]
  );

  const togglePlanActive = useCallback(
    (code: SubscriptionPlanCode) => {
      const target = plans.find((p) => p.code === code);
      if (!target) return;
      setPlans((prev) => prev.map((p) => (p.code === code ? { ...p, isActive: !p.isActive } : p)));
      appendAudit({
        action: target.isActive ? 'SUBSCRIPTION_PLAN_DEACTIVATED' : 'SUBSCRIPTION_PLAN_ACTIVATED',
        category: 'Subscription & Billing',
        resource: `Plan (${code})`,
        tenantAffected: 'Commercial Catalog',
        details: { newState: !target.isActive },
      });
      notify({
        type: 'info',
        title: `${target.name} ${target.isActive ? 'deactivated' : 'activated'}`,
      });
    },
    [plans, appendAudit, notify]
  );

  const updateLifecycleStatus = useCallback(
    (
      subId: string,
      status: SubscriptionLifecycleItem['status'],
      targetPlanCode?: SubscriptionPlanCode
    ) => {
      const item = lifecycleItems.find((s) => s.id === subId);
      if (!item) return;
      const plan = targetPlanCode ? plans.find((p) => p.code === targetPlanCode) : undefined;
      setLifecycleItems((prev) =>
        prev.map((s) =>
          s.id === subId
            ? {
                ...s,
                status,
                planCode: plan ? plan.code : s.planCode,
                planName: plan ? plan.name : s.planName,
                mrrGhs: plan ? plan.monthlyPriceGhs : status === 'Cancelled' || status === 'Expired' ? 0 : s.mrrGhs,
                targetPlanName: undefined,
              }
            : s
        )
      );
      appendAudit({
        action: 'SUBSCRIPTION_LIFECYCLE_UPDATED',
        category: 'Subscription & Billing',
        resource: `Subscription (${subId})`,
        tenantAffected: item.tenantName,
        details: { status, planName: plan?.name ?? item.planName },
      });
      notify({ type: 'success', title: `${item.tenantName} subscription: ${status}` });
    },
    [lifecycleItems, plans, appendAudit, notify]
  );

  const updateInvoiceStatus = useCallback(
    (invoiceId: string, status: InvoiceStatus, method?: PaymentMethodType, note?: string) => {
      const inv = invoices.find((i) => i.id === invoiceId);
      if (!inv) return;
      setInvoices((prev) =>
        prev.map((i) => (i.id === invoiceId ? { ...i, status, notes: note ?? i.notes } : i))
      );
      if (status === 'Refunded') {
        const pay: PaymentTransaction = {
          id: `pay-${Date.now()}`,
          reference: `ZMX-REF-${Math.floor(10000 + Math.random() * 90000)}`,
          invoiceNumber: inv.invoiceNumber,
          tenantId: inv.tenantId,
          tenantName: inv.tenantName,
          amountGhs: inv.amountGhs,
          currency: inv.currency,
          method: method ?? 'Bank Transfer (GHIPSS / ACH)',
          transactionDate: new Date().toISOString(),
          status: 'Refunded',
          recordType: 'Sample Recorded Ledger',
        };
        setPayments((prev) => [pay, ...prev]);
      }
      appendAudit({
        action: `INVOICE_MARKED_${status.toUpperCase()}`,
        category: 'Subscription & Billing',
        resource: `Invoice (${inv.invoiceNumber})`,
        tenantAffected: inv.tenantName,
        severity: status === 'Refunded' ? 'Warning' : 'Info',
        details: { amountGhs: inv.amountGhs, status, note: note ?? '' },
      });
      notify({
        type: status === 'Refunded' ? 'warning' : 'success',
        title: `${inv.invoiceNumber} updated to ${status}`,
      });
    },
    [invoices, appendAudit, notify]
  );

  const recordDemoPayment = useCallback(
    (invoiceId: string, method: PaymentMethodType) => {
      const inv = invoices.find((i) => i.id === invoiceId);
      if (!inv) return;
      const newPay: PaymentTransaction = {
        id: `pay-${Date.now()}`,
        reference: `ZMX-DEMO-${Math.floor(10000 + Math.random() * 90000)}`,
        invoiceNumber: inv.invoiceNumber,
        tenantId: inv.tenantId,
        tenantName: inv.tenantName,
        amountGhs: inv.amountGhs,
        currency: inv.currency,
        method,
        transactionDate: new Date().toISOString(),
        status: 'Settled',
        recordType: 'Sample Recorded Ledger',
      };
      setPayments((prev) => [newPay, ...prev]);
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === invoiceId
            ? { ...i, status: 'Paid', notes: `Settlement via ${method}` }
            : i
        )
      );
      appendAudit({
        action: 'PAYMENT_RECORDED',
        category: 'Subscription & Billing',
        resource: `Invoice (${inv.invoiceNumber})`,
        tenantAffected: inv.tenantName,
        details: { amountGhs: inv.amountGhs, method },
      });
      notify({
        type: 'success',
        title: `Payment recorded for ${inv.invoiceNumber}`,
        description: `${method} · Settled.`,
      });
    },
    [invoices, appendAudit, notify]
  );

  const invitePlatformUser = useCallback(
    (input: { name: string; email: string; roleCode: PlatformRoleCode; department: string }) => {
      const roleDef = roles.find((r) => r.code === input.roleCode);
      const newUser: PlatformAdminUser = {
        id: `pu-${Date.now()}`,
        name: input.name,
        email: input.email.toLowerCase(),
        roleCode: input.roleCode,
        roleName: roleDef?.name ?? input.roleCode,
        status: 'Pending Invite',
        mfaStatus: 'Enrollment Pending',
        lastLogin: 'Never',
        createdDate: new Date().toISOString().slice(0, 10),
        department: input.department,
        loginHistory: [],
        recentActions: [],
      };
      setPlatformUsers((prev) => [newUser, ...prev]);
      setRoles((prev) =>
        prev.map((r) => (r.code === input.roleCode ? { ...r, assignedCount: r.assignedCount + 1 } : r))
      );
      appendAudit({
        action: 'PLATFORM_ADMIN_INVITED',
        category: 'Role & Access',
        resource: `PlatformUser (${newUser.email})`,
        tenantAffected: 'Platform Control Plane',
        severity: 'Warning',
        details: { roleCode: input.roleCode, mfaEnrollmentRequired: true },
      });
      notify({
        type: 'success',
        title: `Invitation issued to ${newUser.name}`,
        description: 'Mandatory TOTP MFA enrollment required upon first login.',
      });
    },
    [roles, appendAudit, notify]
  );

  const updatePlatformUser = useCallback(
    (
      userId: string,
      updates: Partial<Pick<PlatformAdminUser, 'name' | 'roleCode' | 'roleName' | 'department'>>
    ) => {
      const target = platformUsers.find((u) => u.id === userId);
      if (!target) return;
      setPlatformUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updates } : u)));
      appendAudit({
        action: 'PLATFORM_ADMIN_UPDATED',
        category: 'Role & Access',
        resource: `PlatformUser (${target.email})`,
        tenantAffected: 'Platform Control Plane',
        severity: updates.roleCode && updates.roleCode !== target.roleCode ? 'High' : 'Info',
        details: { updatedFields: Object.keys(updates).join(', '), newRole: updates.roleCode ?? target.roleCode },
      });
      notify({ type: 'success', title: `Updated ${target.name}` });
    },
    [platformUsers, appendAudit, notify]
  );

  const togglePlatformUserStatus = useCallback(
    (userId: string, nextStatus: 'Active' | 'Suspended', reason: string) => {
      const target = platformUsers.find((u) => u.id === userId);
      if (!target) return;
      setPlatformUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
      );
      appendAudit({
        action: nextStatus === 'Suspended' ? 'PLATFORM_ADMIN_SUSPENDED' : 'PLATFORM_ADMIN_REACTIVATED',
        category: 'Role & Access',
        resource: `PlatformUser (${target.email})`,
        tenantAffected: 'Platform Control Plane',
        severity: 'High',
        details: { previousStatus: target.status, nextStatus, reason },
      });
      notify({
        type: nextStatus === 'Suspended' ? 'warning' : 'success',
        title: `${target.name} is now ${nextStatus}`,
      });
    },
    [platformUsers, appendAudit, notify]
  );

  const resetPlatformUserAccess = useCallback(
    (userId: string) => {
      const target = platformUsers.find((u) => u.id === userId);
      if (!target) return;
      setPlatformUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, mfaStatus: 'Enrollment Pending' } : u
        )
      );
      appendAudit({
        action: 'PLATFORM_ADMIN_ACCESS_RESET_INITIATED',
        category: 'Security Action',
        resource: `PlatformUser (${target.email})`,
        tenantAffected: 'Platform Control Plane',
        severity: 'High',
        details: { procedure: 'Verified MFA & Password Re-Enrollment Challenge' },
      });
      notify({
        type: 'info',
        title: 'Access reset procedure initiated',
        description: `${target.name} must complete TOTP re-enrollment on next sign-in.`,
      });
    },
    [platformUsers, appendAudit, notify]
  );

  const toggleRolePermission = useCallback(
    (roleCode: PlatformRoleCode, category: PermissionCategory, action: PermissionAction) => {
      const role = roles.find((r) => r.code === roleCode);
      if (!role) return;
      if (role.isProtected) {
        notify({
          type: 'error',
          title: 'Protected Role Boundary',
          description: 'Platform Super Administrator privileges cannot be modified from the matrix.',
        });
        return;
      }
      const currentActions = role.permissions[category] ?? [];
      const hasAction = currentActions.includes(action);
      const nextActions = hasAction
        ? currentActions.filter((a) => a !== action)
        : [...currentActions, action];

      setRoles((prev) =>
        prev.map((r) =>
          r.code === roleCode
            ? { ...r, permissions: { ...r.permissions, [category]: nextActions } }
            : r
        )
      );
      appendAudit({
        action: 'PLATFORM_ROLE_PERMISSION_MODIFIED',
        category: 'Role & Access',
        resource: `PlatformRole (${roleCode})`,
        tenantAffected: 'Platform Control Plane',
        severity: 'High',
        details: { category, action, granted: !hasAction },
      });
      notify({
        type: 'success',
        title: `${hasAction ? 'Revoked' : 'Granted'} ${action} on ${category}`,
        description: `Role: ${role.name}`,
      });
    },
    [roles, appendAudit, notify]
  );

  const retryBackgroundJob = useCallback(
    (jobId: string) => {
      const job = failedJobs.find((j) => j.id === jobId);
      if (!job) return;
      setFailedJobs((prev) =>
        prev.map((j) =>
          j.id === jobId ? { ...j, status: 'Resolved', attempts: j.attempts + 1 } : j
        )
      );
      appendAudit({
        action: 'BACKGROUND_JOB_RETRIED',
        category: 'Support Governance',
        resource: `WorkerJob (${job.jobName})`,
        tenantAffected: job.tenantCode,
        details: { queue: job.queue },
      });
      notify({
        type: 'success',
        title: `Retry completed for ${job.jobName}`,
        description: 'Worker job queue entry marked Resolved.',
      });
    },
    [failedJobs, appendAudit, notify]
  );

  const updateServiceState = useCallback(
    (serviceId: string, status: PlatformServiceStatus['status']) => {
      const svc = services.find((s) => s.id === serviceId);
      if (!svc) return;
      setServices((prev) =>
        prev.map((s) =>
          s.id === serviceId
            ? {
                ...s,
                status,
                latencyMs: status === 'Operational' ? 58 : s.latencyMs,
                errorRatePct: status === 'Operational' ? 0.04 : s.errorRatePct,
              }
            : s
        )
      );
      appendAudit({
        action: 'SERVICE_STATUS_UPDATED',
        category: 'Configuration',
        resource: `Service (${svc.name})`,
        tenantAffected: 'Platform Infrastructure',
        details: { previousStatus: svc.status, nextStatus: status },
      });
      notify({ type: 'info', title: `${svc.name} status set to ${status}` });
    },
    [services, appendAudit, notify]
  );

  const updateSecurityEvent = useCallback(
    (
      eventId: string,
      updates: { status?: SecurityEventStatus; severity?: SecuritySeverity; assignedTo?: string; note?: string }
    ) => {
      const target = securityEvents.find((e) => e.id === eventId);
      if (!target) return;
      setSecurityEvents((prev) =>
        prev.map((e) => {
          if (e.id !== eventId) return e;
          const nextNotes = updates.note
            ? [
                ...e.notes,
                {
                  id: `sn-${Date.now()}`,
                  timestamp: new Date().toISOString(),
                  author: currentAdmin.name,
                  text: updates.note,
                },
              ]
            : e.notes;
          return {
            ...e,
            status: updates.status ?? e.status,
            severity: updates.severity ?? e.severity,
            assignedTo: updates.assignedTo ?? e.assignedTo,
            notes: nextNotes,
          };
        })
      );
      appendAudit({
        action: 'SECURITY_EVENT_UPDATED',
        category: 'Security Action',
        resource: `SecurityEvent (${target.reference})`,
        tenantAffected: target.tenantName ?? 'Platform Control Plane',
        severity: updates.severity === 'Critical' ? 'High' : 'Warning',
        details: {
          status: updates.status ?? target.status,
          severity: updates.severity ?? target.severity,
          assignedTo: updates.assignedTo ?? target.assignedTo,
        },
      });
      notify({ type: 'success', title: `${target.reference} updated` });
    },
    [securityEvents, currentAdmin.name, appendAudit, notify]
  );

  const updateTicket = useCallback(
    (
      ticketId: string,
      updates: { status?: SupportTicketStatus; priority?: SupportPriority; assignedAdmin?: string; resolutionNotes?: string }
    ) => {
      const target = tickets.find((t) => t.id === ticketId);
      if (!target) return;
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                ...updates,
                lastResponse: new Date().toISOString(),
              }
            : t
        )
      );
      appendAudit({
        action: 'SUPPORT_TICKET_UPDATED',
        category: 'Support Governance',
        resource: `Ticket (${target.ticketCode})`,
        tenantAffected: target.tenantName,
        details: {
          status: updates.status ?? target.status,
          priority: updates.priority ?? target.priority,
          assignedAdmin: updates.assignedAdmin ?? target.assignedAdmin,
        },
      });
      notify({ type: 'success', title: `Ticket ${target.ticketCode} updated` });
    },
    [tickets, appendAudit, notify]
  );

  const addTicketMessage = useCallback(
    (ticketId: string, visibility: 'customer' | 'internal', body: string) => {
      const target = tickets.find((t) => t.id === ticketId);
      if (!target || !body.trim()) return;
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                lastResponse: new Date().toISOString(),
                messages: [
                  ...t.messages,
                  {
                    id: `m-${Date.now()}`,
                    timestamp: new Date().toISOString(),
                    author: currentAdmin.name,
                    authorRole: currentAdmin.roleName,
                    visibility,
                    body: body.trim(),
                  },
                ],
              }
            : t
        )
      );
      notify({
        type: 'success',
        title: visibility === 'internal' ? 'Internal note added' : 'Reply sent to tenant contact',
        description: target.ticketCode,
      });
    },
    [tickets, currentAdmin.name, currentAdmin.roleName, notify]
  );

  const createSupportTicket = useCallback(
    (input: { tenantId: string; subject: string; category: SupportTicket['category']; priority: SupportPriority; body: string }): SupportTicket => {
      const tenant = tenants.find((t) => t.id === input.tenantId) ?? tenants[0];
      const newTicket: SupportTicket = {
        id: `tkt-${Date.now()}`,
        ticketCode: `SUP-${4083 + tickets.length}`,
        tenantId: tenant.id,
        tenantName: tenant.name,
        requesterName: tenant.primaryAdminName,
        requesterEmail: tenant.primaryAdminEmail,
        subject: input.subject,
        category: input.category,
        priority: input.priority,
        assignedAdmin: 'Daniel Mensah',
        createdDate: new Date().toISOString(),
        lastResponse: new Date().toISOString(),
        status: input.priority === 'Critical' ? 'Escalated' : 'Open',
        slaTargetHours: input.priority === 'Critical' ? 1 : input.priority === 'High' ? 4 : 8,
        attachments: [],
        messages: [
          {
            id: `m-${Date.now()}`,
            timestamp: new Date().toISOString(),
            author: currentAdmin.name,
            authorRole: currentAdmin.roleName,
            visibility: 'internal',
            body: input.body,
          },
        ],
      };
      setTickets((prev) => [newTicket, ...prev]);
      appendAudit({
        action: 'SUPPORT_TICKET_CREATED',
        category: 'Support Governance',
        resource: `Ticket (${newTicket.ticketCode})`,
        tenantAffected: tenant.name,
        severity: input.priority === 'Critical' ? 'High' : 'Info',
        details: { category: input.category, priority: input.priority },
      });
      notify({
        type: 'success',
        title: `Ticket ${newTicket.ticketCode} created`,
        description: `Escalated for ${tenant.tradingName}`,
      });
      return newTicket;
    },
    [tenants, tickets.length, currentAdmin.name, currentAdmin.roleName, appendAudit, notify]
  );

  const updateConfig = useCallback(
    (nextConfig: GlobalPlatformConfig, summary: string) => {
      setConfig(nextConfig);
      appendAudit({
        action: 'GLOBAL_PLATFORM_CONFIGURATION_UPDATED',
        category: 'Configuration',
        resource: 'GlobalPlatformConfig',
        tenantAffected: 'All Tenants (Control Plane)',
        severity: 'High',
        details: { summary, maintenanceMode: nextConfig.features.maintenanceMode, mandatoryPlatformMfa: nextConfig.policies.mandatoryPlatformMfa },
      });
      notify({
        type: 'success',
        title: 'Platform configuration saved',
        description: summary,
      });
    },
    [appendAudit, notify]
  );

  const value: PlatformAdminStoreValue = {
    activeWorkspace,
    navigateTo,
    tenantStatusFilter,
    setTenantStatusFilter,
    selectedTenantId,
    setSelectedTenantId,
    selectedOnboardingId,
    setSelectedOnboardingId,
    selectedSecurityId,
    setSelectedSecurityId,
    selectedTicketId,
    setSelectedTicketId,
    selectedAuditId,
    setSelectedAuditId,
    tenants,
    onboardingApps,
    plans,
    lifecycleItems,
    invoices,
    payments,
    platformUsers,
    roles,
    services,
    failedJobs,
    securityEvents,
    tickets,
    auditLogs,
    config,
    notifications,
    toasts,
    currentAdmin,
    notify,
    dismissToast,
    markAllNotificationsRead,
    markNotificationRead,
    updateTenantStatus,
    updateTenantProfile,
    changeTenantPlan,
    requestSupportAccess,
    resendTenantActivationEmail,
    updateOnboardingStage,
    toggleOnboardingCheck,
    createOnboardingApp,
    provisionTenantFromOnboarding,
    savePlan,
    togglePlanActive,
    updateLifecycleStatus,
    updateInvoiceStatus,
    recordDemoPayment,
    invitePlatformUser,
    updatePlatformUser,
    togglePlatformUserStatus,
    resetPlatformUserAccess,
    toggleRolePermission,
    retryBackgroundJob,
    updateServiceState,
    updateSecurityEvent,
    updateTicket,
    addTicketMessage,
    createSupportTicket,
    updateConfig,
  };

  return <PlatformAdminContext.Provider value={value}>{children}</PlatformAdminContext.Provider>;
}

export function usePlatformAdmin() {
  const ctx = useContext(PlatformAdminContext);
  if (!ctx) {
    throw new Error('usePlatformAdmin must be used inside PlatformAdminProvider');
  }
  return ctx;
}

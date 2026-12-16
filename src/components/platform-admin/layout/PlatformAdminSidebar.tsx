'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck2,
  Gauge,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  LockKeyhole,
  Receipt,
  Settings2,
  ShieldAlert,
  Sliders,
  UserCog,
  Users,
} from 'lucide-react';
import { ZemifixLogo } from '@/src/components/ui/ZemifixLogo';
import { usePlatformAdmin } from '../store';
import type { PlatformWorkspaceId } from '../types';

export interface PlatformNavItem {
  id: PlatformWorkspaceId;
  label: string;
  icon: React.ElementType;
  badgeCount?: number;
  badgeTone?: 'orange' | 'danger' | 'neutral';
}

export interface PlatformNavGroup {
  key: string;
  label: string;
  items: PlatformNavItem[];
}

export function PlatformAdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const {
    activeWorkspace,
    navigateTo,
    onboardingApps,
    tenants,
    securityEvents,
    tickets,
    currentAdmin,
  } = usePlatformAdmin();

  const pendingOnboardingCount = onboardingApps.filter(
    (a) => a.stage !== 'Active' && a.stage !== 'Rejected'
  ).length;
  const opsAlertsCount = tenants.filter(
    (t) =>
      t.status === 'Suspended' ||
      t.configStatus === 'Attention Required' ||
      t.usersCount / Math.max(t.userLimit, 1) >= 0.9 ||
      t.storageUsedGb / Math.max(t.storageLimitGb, 1) >= 0.9
  ).length;
  const activeSecurityCount = securityEvents.filter((e) => e.status !== 'Resolved').length;
  const openTicketsCount = tickets.filter((t) => t.status !== 'Resolved').length;

  const groups: PlatformNavGroup[] = useMemo(
    () => [
      {
        key: 'platform',
        label: 'Platform',
        items: [
          { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
          { id: 'executive-insights', label: 'Executive Insights', icon: LineChart },
        ],
      },
      {
        key: 'tenants',
        label: 'Tenant Management',
        items: [
          { id: 'tenants', label: 'Companies & Tenants', icon: Building2 },
          {
            id: 'onboarding',
            label: 'Tenant Onboarding',
            icon: FileCheck2,
            badgeCount: pendingOnboardingCount,
            badgeTone: 'orange',
          },
          {
            id: 'tenant-ops',
            label: 'Tenant Operations',
            icon: Gauge,
            badgeCount: opsAlertsCount,
            badgeTone: 'neutral',
          },
        ],
      },
      {
        key: 'commercial',
        label: 'Commercial',
        items: [
          { id: 'subscriptions', label: 'Subscriptions & Plans', icon: CreditCard },
          { id: 'billing', label: 'Billing & Payments', icon: Receipt },
        ],
      },
      {
        key: 'access',
        label: 'Platform Access',
        items: [
          { id: 'platform-users', label: 'Platform Users', icon: Users },
          { id: 'roles-permissions', label: 'Roles & Permissions', icon: LockKeyhole },
        ],
      },
      {
        key: 'operations',
        label: 'Operations',
        items: [
          { id: 'system-health', label: 'System Health', icon: Activity },
          {
            id: 'security',
            label: 'Security Centre',
            icon: ShieldAlert,
            badgeCount: activeSecurityCount,
            badgeTone: 'danger',
          },
          {
            id: 'support',
            label: 'Support & Incidents',
            icon: LifeBuoy,
            badgeCount: openTicketsCount,
            badgeTone: 'orange',
          },
        ],
      },
      {
        key: 'governance',
        label: 'Governance',
        items: [
          { id: 'audit', label: 'Audit & Compliance', icon: UserCog },
          { id: 'configuration', label: 'Global Configuration', icon: Settings2 },
        ],
      },
    ],
    [pendingOnboardingCount, opsAlertsCount, activeSecurityCount, openTicketsCount]
  );

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    platform: true,
    tenants: true,
    commercial: true,
    access: true,
    operations: true,
    governance: true,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !(prev[key] ?? true) }));
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close platform navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#080E29]/60 lg:hidden"
        />
      )}

      <aside
        style={{ width: collapsed ? 68 : 252 }}
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-white/10 bg-[#080E29] text-white transition-[width,transform] duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        aria-label="Platform Super Administrator Navigation"
      >
        {/* Brand Header */}
        <div className="flex h-[64px] shrink-0 items-center justify-between border-b border-white/10 px-3.5">
          <button
            type="button"
            onClick={() => {
              navigateTo('overview');
              onCloseMobile();
            }}
            className={`flex items-center gap-2.5 text-left ${collapsed ? 'mx-auto' : 'min-w-0'}`}
            title="ZemiFix Platform Control"
          >
            <ZemifixLogo variant={collapsed ? 'icon-only' : 'icon-only'} size="sm" theme="light" />
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-baseline gap-0.5 text-base font-bold tracking-tight leading-none">
                  <span className="text-white">Zemi</span>
                  <span className="text-[#FF5B00]">Fix</span>
                </div>
                <p className="mt-1 text-[10px] font-semibold tracking-[0.14em] text-slate-400">
                  PLATFORM CONTROL
                </p>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 py-4 space-y-4">
          {groups.map((group) => {
            const isOpen = openGroups[group.key] ?? true;
            return (
              <section key={group.key} aria-label={group.label}>
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    className="mb-1.5 flex w-full items-center justify-between px-2.5 text-left"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                      {group.label}
                    </span>
                    <ChevronDown
                      className={`h-3 w-3 text-slate-500 transition-transform ${
                        isOpen ? '' : '-rotate-90'
                      }`}
                    />
                  </button>
                )}

                {(isOpen || collapsed) && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeWorkspace === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            navigateTo(item.id);
                            onCloseMobile();
                          }}
                          title={collapsed ? item.label : undefined}
                          aria-current={active ? 'page' : undefined}
                          className={`group relative flex min-h-[36px] w-full items-center justify-between gap-2.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#FF5B00] text-white font-semibold'
                              : 'text-slate-300 hover:bg-[#0B1336] hover:text-white'
                          } ${collapsed ? 'justify-center px-0' : ''}`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                              }`}
                              aria-hidden="true"
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </span>

                          {!collapsed && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : item.badgeTone === 'danger'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : item.badgeTone === 'orange'
                                  ? 'bg-[#FF5B00]/20 text-orange-300'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {item.badgeCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </nav>

        {/* Bottom Identity & Collapse */}
        <div className="shrink-0 border-t border-white/10 p-3">
          {!collapsed ? (
            <div className="rounded-md border border-white/10 bg-[#0B1336] p-2.5">
              <p className="truncate text-xs font-semibold text-white">{currentAdmin.name}</p>
              <p className="truncate text-[10px] text-slate-400">{currentAdmin.roleName}</p>
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-slate-400">
                <span>MFA Enforced</span>
                <Link href="/login" className="font-medium text-[#FF5B00] hover:underline">
                  Staff Portal
                </Link>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

export const WORKSPACE_META: Record<
  PlatformWorkspaceId,
  { group: string; title: string; subtitle: string }
> = {
  overview: {
    group: 'Platform',
    title: 'Platform Overview',
    subtitle: 'Ecosystem scale, tenant health, and commercial telemetry across ZemiFix CMMS',
  },
  'executive-insights': {
    group: 'Platform',
    title: 'Executive Insights',
    subtitle: 'Read-only commercial intelligence, cohort retention, and revenue reporting',
  },
  tenants: {
    group: 'Tenant Management',
    title: 'Companies & Tenants',
    subtitle: 'Multi-tenant organization registry, lifecycle controls, and isolated profile inspection',
  },
  onboarding: {
    group: 'Tenant Management',
    title: 'Tenant Onboarding',
    subtitle: 'Company registration verification pipeline and controlled provisioning workflows',
  },
  'tenant-ops': {
    group: 'Tenant Management',
    title: 'Tenant Operations',
    subtitle: 'Quota utilization, API throughput, and proactive operational warnings',
  },
  subscriptions: {
    group: 'Commercial',
    title: 'Subscriptions & Plans',
    subtitle: 'Commercial tier catalog, feature entitlements, and subscription lifecycle management',
  },
  billing: {
    group: 'Commercial',
    title: 'Billing & Payments',
    subtitle: 'GHS invoicing ledger, Mobile Money & GHIPSS settlements, and delinquency controls',
  },
  'platform-users': {
    group: 'Platform Access',
    title: 'Platform Users',
    subtitle: 'ZemiFix internal control-plane administrators and MFA enforcement directory',
  },
  'roles-permissions': {
    group: 'Platform Access',
    title: 'Roles & Permissions',
    subtitle: 'Platform-level RBAC matrix strictly separated from tenant company roles',
  },
  'system-health': {
    group: 'Operations',
    title: 'System Health',
    subtitle: 'Cloud services availability, infrastructure telemetry, and background worker queues',
  },
  security: {
    group: 'Operations',
    title: 'Security Centre',
    subtitle: 'Cross-tenant boundary monitoring, SOC incidents, and security investigation queue',
  },
  support: {
    group: 'Operations',
    title: 'Support & Incidents',
    subtitle: 'Centralized tenant support desk with separated customer and internal audit threads',
  },
  audit: {
    group: 'Governance',
    title: 'Audit & Compliance',
    subtitle: 'Tamper-evident platform ledger and Ghana Data Protection Act (Act 843) governance',
  },
  configuration: {
    group: 'Governance',
    title: 'Global Configuration',
    subtitle: 'Platform identity, regional GHS defaults, security policies, and feature flags',
  },
};

export const _unusedSliders = Sliders;

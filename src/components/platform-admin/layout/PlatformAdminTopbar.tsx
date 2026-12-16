'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  Clock,
  HelpCircle,
  Layers,
  LifeBuoy,
  LogOut,
  Menu,
  Receipt,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { usePlatformAdmin } from '../store';
import { getInitials } from '../utils';
import { WORKSPACE_META } from './PlatformAdminSidebar';

export function PlatformAdminTopbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const {
    activeWorkspace,
    navigateTo,
    tenants,
    platformUsers,
    lifecycleItems,
    invoices,
    tickets,
    securityEvents,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    currentAdmin,
  } = usePlatformAdmin();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [envInfoOpen, setEnvInfoOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [nowStr, setNowStr] = useState('24 Nov 2026 · 14:00 GMT');

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const envRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setNowStr(
        now.toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'UTC',
        }) + ' GMT'
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
      if (envRef.current && !envRef.current.contains(target)) setEnvInfoOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const meta = WORKSPACE_META[activeWorkspace];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedTenants = tenants
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.tradingName.toLowerCase().includes(q) ||
          t.tenantCode.toLowerCase().includes(q) ||
          t.primaryAdminName.toLowerCase().includes(q) ||
          t.primaryAdminEmail.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchedPlatformUsers = platformUsers
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.roleName.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const matchedSubs = lifecycleItems
      .filter(
        (s) =>
          s.tenantName.toLowerCase().includes(q) ||
          s.planName.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const matchedInvoices = invoices
      .filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(q) ||
          i.tenantName.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const matchedTickets = tickets
      .filter(
        (t) =>
          t.ticketCode.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.tenantName.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const matchedSecurity = securityEvents
      .filter(
        (s) =>
          s.reference.toLowerCase().includes(q) ||
          s.eventType.toLowerCase().includes(q) ||
          s.affectedAccount.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const total =
      matchedTenants.length +
      matchedPlatformUsers.length +
      matchedSubs.length +
      matchedInvoices.length +
      matchedTickets.length +
      matchedSecurity.length;

    return {
      total,
      matchedTenants,
      matchedPlatformUsers,
      matchedSubs,
      matchedInvoices,
      matchedTickets,
      matchedSecurity,
    };
  }, [searchQuery, tenants, platformUsers, lifecycleItems, invoices, tickets, securityEvents]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[64px] w-full max-w-full items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 md:px-6 min-w-0 overflow-x-hidden">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Open platform menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] text-[#0F172A] hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-[11px] text-[#64748B] sm:flex truncate">
              <button
                type="button"
                onClick={() => navigateTo('overview')}
                className="hover:text-[#FF5B00] shrink-0"
              >
                Platform Control
              </button>
              <ChevronRight className="h-3 w-3 text-slate-400 shrink-0" />
              <span className="truncate">{meta.group}</span>
              <ChevronRight className="h-3 w-3 text-slate-400 shrink-0" />
              <span className="font-medium text-[#0F172A] truncate">{meta.title}</span>
            </nav>
            <h1 className="truncate text-sm font-bold text-[#080E29]">{meta.title}</h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div ref={searchRef} className="relative hidden md:block">
            <div className="relative w-48 lg:w-60 xl:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search tenants, invoices, tickets, events..."
                aria-label="Global platform search"
                className="w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-7 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#FF5B00] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {searchOpen && searchQuery.trim().length > 0 && searchResults && (
              <div className="absolute right-0 mt-2 max-h-[420px] w-96 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-2 shadow-xl">
                {searchResults.total === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-[#64748B]">
                    No platform records match &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {searchResults.matchedTenants.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Tenants & Company Admins
                        </p>
                        {searchResults.matchedTenants.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              navigateTo({ workspace: 'tenants', selectedTenantId: t.id });
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left hover:bg-[#F8FAFC]"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#0B1336]" />
                              <span className="truncate">
                                <span className="font-semibold text-[#0F172A]">{t.tradingName}</span>
                                <span className="ml-1.5 text-[11px] text-[#64748B]">
                                  {t.primaryAdminName}
                                </span>
                              </span>
                            </span>
                            <span className="font-mono text-[10px] text-[#64748B]">{t.tenantCode}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.matchedPlatformUsers.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Platform Administrators
                        </p>
                        {searchResults.matchedPlatformUsers.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              navigateTo('platform-users');
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left hover:bg-[#F8FAFC]"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <Users className="h-3.5 w-3.5 shrink-0 text-[#0B1336]" />
                              <span className="font-semibold text-[#0F172A]">{u.name}</span>
                            </span>
                            <span className="text-[11px] text-[#64748B]">{u.roleName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div ref={envRef} className="relative">
            <button
              type="button"
              onClick={() => setEnvInfoOpen((v) => !v)}
              className="flex items-center gap-2 rounded-md border border-[#0B1336]/20 bg-[#0B1336] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#16204E] whitespace-nowrap shrink-0"
            >
              <Layers className="h-3.5 w-3.5 text-[#FF5B00]" />
              <span className="hidden sm:inline">ZemiFix Platform Administration</span>
              <span className="sm:hidden">Platform Admin</span>
              <ChevronDown className="h-3 w-3 text-slate-300" />
            </button>

            {envInfoOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs shadow-xl">
                <p className="font-semibold text-[#0F172A]">Operational Environment Boundary</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
                  You are operating in <strong className="text-[#0B1336]">Platform Administration Mode</strong> (above all tenant organizations).
                </p>
              </div>
            )}
          </div>

          <div className="hidden items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-medium text-[#64748B] xl:flex whitespace-nowrap shrink-0 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#0B1336]" />
            <span>{nowStr}</span>
          </div>

          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Platform notifications"
              className="relative flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF5B00] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-lg border border-[#E2E8F0] bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[#0F172A]">Platform Alerts</span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] font-medium text-[#FF5B00] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-80 divide-y divide-[#E2E8F0] overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        navigateTo({
                          workspace: n.targetWorkspace,
                          selectedSecurityId: n.targetWorkspace === 'security' ? n.targetEntityId : undefined,
                          selectedTenantId: n.targetWorkspace === 'tenant-ops' ? n.targetEntityId : undefined,
                          selectedOnboardingId: n.targetWorkspace === 'onboarding' ? n.targetEntityId : undefined,
                        });
                      }}
                      className={`block w-full px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#F8FAFC] ${
                        !n.read ? 'bg-orange-50/30' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{n.title}</span>
                        <span className="shrink-0 text-[10px] text-[#64748B]">{n.timestamp}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">{n.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Platform control documentation"
            title="Help & Documentation"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex h-8 items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-2 hover:bg-slate-50"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0B1336] text-[10px] font-bold text-white">
                {getInitials(currentAdmin.name)}
              </span>
              <span className="hidden text-xs font-semibold text-[#0F172A] lg:inline whitespace-nowrap">
                {currentAdmin.name}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-xs shadow-xl">
                <div className="border-b border-[#E2E8F0] px-2.5 pb-2 pt-1">
                  <p className="font-semibold text-[#0F172A]">{currentAdmin.name}</p>
                  <p className="text-[11px] text-[#64748B]">{currentAdmin.email}</p>
                  <p className="mt-1 text-[10px] font-semibold text-[#16A34A]">
                    {currentAdmin.roleName} · {currentAdmin.mfaStatus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigateTo('platform-users');
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <Users className="h-3.5 w-3.5 text-[#64748B]" />
                  <span>Platform User Directory</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigateTo('audit');
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#64748B]" />
                  <span>Audit & Compliance Ledger</span>
                </button>
                <hr className="my-1 border-[#E2E8F0]" />
                <Link
                  href="/login"
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-[#DC2626] hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Switch to Staff Login Portal</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <div className="w-full max-w-xl rounded-lg border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-5 py-4 text-white">
              <div>
                <h2 className="text-sm font-semibold">ZemiFix Platform Administration Documentation</h2>
                <p className="text-[11px] text-slate-300">
                  Control-plane governance, tenant isolation, and demonstration boundaries
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5 text-xs leading-relaxed text-[#64748B]">
              <div>
                <h3 className="font-semibold text-[#0F172A]">1. Platform vs. Tenant Authorization Boundary</h3>
                <p className="mt-1">
                  Platform Super Administrators operate above subscribing organizations. They manage tenant provisioning, subscriptions, GHS billing, security posture, and platform-level RBAC without joining any tenant&apos;s Facility Mode branch structure.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#0F172A]">2. Controlled Inspection (No Silent Impersonation)</h3>
                <p className="mt-1">
                  Unrestricted tenant impersonation is prohibited. Support access requires explicit ticket justification, time limits, and immutable audit trail logging.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#0F172A]">3. Ghana Data Protection Act, 2012 (Act 843)</h3>
                <p className="mt-1">
                  Audit logs maintain tamper-evident checksum chaining, tenant suspension preserves underlying organizational records, and compliance exports enforce retention & privacy controls.
                </p>
              </div>
            </div>
            <div className="flex justify-end border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-md bg-[#0B1336] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Close Documentation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

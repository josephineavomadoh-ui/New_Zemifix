'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CalendarRange,
  ChevronDown,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  Landmark,
  LayoutDashboard,
  Menu,
  PiggyBank,
  Plus,
  Receipt,
  Scale,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useDashboardSubNav, FallbackSubNav } from '@/src/lib/dashboard-subnav-context';
import type {
  BranchOption,
  DatePeriodId,
  FinanceActor,
  FinanceOperatingModeMeta,
  FinanceRealmId,
  FinanceWorkspaceId,
} from './types';

export interface FinanceShellProps {
  activeWorkspace: FinanceWorkspaceId;
  onSelectWorkspace: (id: FinanceWorkspaceId) => void;
  branches: BranchOption[];
  selectedBranchId: string;
  onSelectBranch: (id: string) => void;
  period: DatePeriodId;
  onSelectPeriod: (p: DatePeriodId) => void;
  actors: FinanceActor[];
  activeActor: FinanceActor;
  onSelectActor: (actorId: string) => void;
  globalSearch: string;
  onGlobalSearchChange: (v: string) => void;
  pendingApprovalsCount: number;
  overdueInvoicesCount: number;
  operatingMode?: FinanceOperatingModeMeta;
  realmFilter?: FinanceRealmId;
  onSelectRealm?: (realm: FinanceRealmId) => void;
  onNewInvoice: () => void;
  onSubmitExpense: () => void;
  children: React.ReactNode;
}

const WORKSPACE_META: Record<
  FinanceWorkspaceId,
  { title: string; subtitle: string }
> = {
  overview: {
    title: 'Financial Command Centre',
    subtitle: 'Revenue, expenditure, liquidity, receivables/payables & budget health',
  },
  receivables: {
    title: 'Accounts Receivable',
    subtitle: 'Customer invoicing, Ghana statutory taxes, credit notes & overdue collections',
  },
  quotes: {
    title: 'Quotations & Commercial Proposals',
    subtitle: 'Customer quotes, Ghana statutory tax estimates, approvals & client acceptance',
  },
  payables: {
    title: 'Accounts Payable',
    subtitle: 'Supplier invoices, 3-way match verification & payment obligations',
  },
  payments: {
    title: 'Payments & Cash Management',
    subtitle: 'Bank & Mobile Money accounts, incoming collections & disbursements',
  },
  expenses: {
    title: 'Expenses & Costing',
    subtitle: 'Maintenance, labour, contractor & field operating expense claims',
  },
  budgets: {
    title: 'Budgets & Variance Control',
    subtitle: 'Monthly and annual branch/department allocations vs actual spend',
  },
  approvals: {
    title: 'Financial Approvals',
    subtitle: 'Maker-checker dual-control authorization across invoices, expenses & payments',
  },
  reports: {
    title: 'Financial Reports',
    subtitle: 'Statements, registers, ageing, statutory tax & branch performance',
  },
  tax: {
    title: 'Tax & Compliance (GRA)',
    subtitle: 'Configurable Ghana statutory rates (VAT, NHIL, GETFund) & tax ledger',
  },
};

const PERIOD_OPTIONS: Array<{ id: DatePeriodId; label: string }> = [
  { id: 'MTD_NOV_2026', label: 'Nov 2026 (MTD)' },
  { id: 'Q4_2026', label: 'Q4 2026' },
  { id: 'LAST_6M', label: 'Last 6 Months' },
  { id: 'FY_2026', label: 'FY 2026' },
];

export const FinanceShell: React.FC<FinanceShellProps> = ({
  activeWorkspace,
  onSelectWorkspace,
  branches,
  selectedBranchId,
  onSelectBranch,
  period,
  onSelectPeriod,
  actors,
  activeActor,
  onSelectActor,
  globalSearch,
  onGlobalSearchChange,
  pendingApprovalsCount,
  overdueInvoicesCount,
  operatingMode,
  realmFilter,
  onSelectRealm,
  onNewInvoice,
  onSubmitExpense,
  children,
}) => {
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [actorMenuOpen, setActorMenuOpen] = useState(false);
  const branchRef = useRef<HTMLDivElement>(null);
  const actorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchMenuOpen(false);
      }
      if (actorRef.current && !actorRef.current.contains(e.target as Node)) {
        setActorMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const navItems = useMemo<
    Array<{
      id: FinanceWorkspaceId;
      label: string;
      icon: React.ElementType;
      count?: number;
      urgent?: boolean;
    }>
  >(
    () => [
      { id: 'overview', label: 'Financial Overview', icon: LayoutDashboard },
      {
        id: 'receivables',
        label: 'Accounts Receivable',
        icon: Receipt,
        count: overdueInvoicesCount > 0 ? overdueInvoicesCount : undefined,
        urgent: overdueInvoicesCount > 0,
      },
      ...(operatingMode && (operatingMode.activeMode === 'contractor' || operatingMode.activeMode === 'combined')
        ? [{ id: 'quotes' as FinanceWorkspaceId, label: 'Quotations', icon: FileText }]
        : []),
      { id: 'payables', label: 'Accounts Payable', icon: CreditCard },
      { id: 'payments', label: 'Payments & Cash', icon: Landmark },
      { id: 'expenses', label: 'Expenses', icon: ArrowLeftRight },
      { id: 'budgets', label: 'Budgets', icon: PiggyBank },
      {
        id: 'approvals',
        label: 'Financial Approvals',
        icon: FileCheck2,
        count: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
        urgent: pendingApprovalsCount > 0,
      },
      { id: 'reports', label: 'Financial Reports', icon: FileSpreadsheet },
      { id: 'tax', label: 'Tax & Compliance', icon: Scale },
    ],
    [overdueInvoicesCount, pendingApprovalsCount, operatingMode]
  );

  const { setSubNavConfig } = useDashboardSubNav();

  useEffect(() => {
    setSubNavConfig({
      navAriaLabel: 'Finance workspaces sub-navigation',
      sectionTitle: 'FINANCE MODULES',
      items: navItems,
      activeId: activeWorkspace,
      onSelect: (id) => onSelectWorkspace(id as FinanceWorkspaceId),
    });
  }, [activeWorkspace, navItems, onSelectWorkspace, setSubNavConfig]);

  const currentBranch = branches.find((b) => b.id === selectedBranchId) ?? branches[0];
  const meta = WORKSPACE_META[activeWorkspace];

  return (
    <div className="space-y-4 pb-12">
      <FallbackSubNav
        navAriaLabel="Finance workspaces sub-navigation"
        items={navItems}
        activeId={activeWorkspace}
        onSelect={(id) => onSelectWorkspace(id as FinanceWorkspaceId)}
      />

      {/* Topbar Header matching ZemiFix Finance Command Centre Style */}
      <header className="rounded-xl border border-[#E2E8F0] bg-[#080E29] p-4 sm:p-5 text-white shadow-sm space-y-3.5">
        {/* Title and Breadcrumb Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-3">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="font-bold text-[#FF5B00]">ZemiFix CMMS</span>
              <span aria-hidden="true" className="text-slate-500">/</span>
              <span>Finance Suite</span>
              <span aria-hidden="true" className="text-slate-500">/</span>
              <span className="font-semibold text-white truncate">{meta.title}</span>
            </nav>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl truncate">
                {meta.title}
              </h1>
              {operatingMode && (
                <span className="rounded bg-white/10 px-2.5 py-0.5 text-[10px] text-slate-300 font-semibold border border-white/10">
                  {operatingMode.activeMode.toUpperCase()} MODE
                </span>
              )}
            </div>
          </div>

          {/* Primary Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSubmitExpense}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-white/20 transition cursor-pointer"
            >
              Log Expense
            </button>
            <button
              type="button"
              onClick={onNewInvoice}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-4 text-xs font-bold text-white shadow-md hover:bg-[#E65200] transition cursor-pointer"
            >
              <Plus className="h-4 w-4" /> New Invoice
            </button>
          </div>
        </div>

        {/* Toolbar Control Row */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Global Search */}
          <div className="relative min-w-[200px] sm:max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              placeholder="Search INV, PO, EXP..."
              className="h-9 w-full rounded-lg border border-white/20 bg-white/10 pl-9 pr-3 text-xs text-white placeholder:text-slate-300 focus:bg-white focus:text-[#0F172A] focus:outline-none"
            />
          </div>

          {/* Filter Controls Group */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Period Selector */}
            <div className="relative flex items-center">
              <CalendarRange className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-300" />
              <select
                aria-label="Reporting period"
                value={period}
                onChange={(e) => onSelectPeriod(e.target.value as DatePeriodId)}
                className="h-9 rounded-lg border border-white/20 bg-white/10 pl-8 pr-6 text-xs font-medium text-white focus:bg-white focus:text-[#0F172A] focus:outline-none"
              >
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id} className="text-[#0F172A]">
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Branch Scope Dropdown */}
            <div ref={branchRef} className="relative">
              <button
                type="button"
                onClick={() => setBranchMenuOpen((v) => !v)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5 text-[#FF5B00]" />
                <span className="max-w-[110px] truncate">
                  {currentBranch?.name ?? 'All Branches'}
                </span>
                <ChevronDown className="h-3 w-3 text-slate-300" />
              </button>
              {branchMenuOpen && (
                <div className="absolute right-0 z-50 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white py-1 text-slate-800 shadow-xl">
                  <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Branch Scope
                  </div>
                  {branches.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        onSelectBranch(b.id);
                        setBranchMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-xs transition-colors ${
                        b.id === selectedBranchId
                          ? 'bg-orange-50 font-bold text-[#FF5B00]'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <span>{b.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">{b.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Reviewer Persona Switcher for Maker-Checker Dual Control */}
            <div ref={actorRef} className="relative">
              <button
                type="button"
                onClick={() => setActorMenuOpen((v) => !v)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#FF8A47]" />
                <span className="max-w-[110px] truncate">{activeActor.name}</span>
                <ChevronDown className="h-3 w-3 text-slate-300" />
              </button>
              {actorMenuOpen && (
                <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white py-1 text-slate-800 shadow-xl">
                  <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Maker-Checker Persona
                  </div>
                  {actors.map((actor) => (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => {
                        onSelectActor(actor.id);
                        setActorMenuOpen(false);
                      }}
                      className={`flex w-full items-col gap-0.5 px-3 py-2 text-left text-xs transition-colors ${
                        actor.id === activeActor.id
                          ? 'bg-orange-50 font-bold text-[#FF5B00]'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-semibold">{actor.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {actor.roleName} · {actor.canApprove ? 'Checker' : 'Maker'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Combined Mode Operational Realm Filter */}
      {operatingMode?.activeMode === 'combined' && onSelectRealm && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#FF5B00]" />
            <span className="text-xs font-bold text-[#0B1336]">Operational Realm Filter:</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'ALL', label: 'All Finance' },
              { id: 'FACILITY', label: 'Facility Internal' },
              { id: 'COMMERCIAL', label: 'Customer Commercial' },
              { id: 'UNCLASSIFIED', label: 'Unclassified / Shared' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectRealm(tab.id as FinanceRealmId)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  (realmFilter ?? 'ALL') === tab.id
                    ? 'bg-[#0B1336] text-white shadow-xs'
                    : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Active Workspace Content Viewport */}
      <main className="min-w-0">{children}</main>
    </div>
  );
};

'use client';

import React, { useMemo, useState } from 'react';
import { Download, Eye, PauseCircle, Plus } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { TenantDetailsDrawer } from '../components/TenantDetailsDrawer';
import { StatusBadge as _unused } from '../components/StatusBadge';
import { usePlatformAdmin } from '../store';
import type { TenantAccountStatus, TenantRecord } from '../types';
import { downloadCsv, formatShortDate, getInitials } from '../utils';

const STATUS_TABS: Array<TenantAccountStatus | 'All'> = [
  'All',
  'Active',
  'Trial',
  'Pending Onboarding',
  'Suspended',
  'Expired',
  'Cancelled',
];

export function CompaniesTenantsView() {
  const {
    tenants,
    tenantStatusFilter,
    setTenantStatusFilter,
    selectedTenantId,
    setSelectedTenantId,
    updateTenantStatus,
    navigateTo,
    notify,
  } = usePlatformAdmin();

  const [industryFilter, setIndustryFilter] = useState<string>('All');
  const [planFilter, setPlanFilter] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSuspendOpen, setBulkSuspendOpen] = useState(false);

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) ?? null,
    [tenants, selectedTenantId]
  );

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (tenantStatusFilter !== 'All' && t.status !== tenantStatusFilter) return false;
      if (industryFilter !== 'All' && t.industry !== industryFilter) return false;
      if (planFilter !== 'All' && t.planName !== planFilter) return false;
      return true;
    });
  }, [tenants, tenantStatusFilter, industryFilter, planFilter]);

  const industries = useMemo(
    () => Array.from(new Set(tenants.map((t) => t.industry))).sort(),
    [tenants]
  );
  const planNames = useMemo(
    () => Array.from(new Set(tenants.map((t) => t.planName))),
    [tenants]
  );

  const handleExport = (targetRows: TenantRecord[]) => {
    downloadCsv(
      'zemifix-tenants-registry.csv',
      [
        'Tenant ID',
        'Company Name',
        'Industry',
        'Country',
        'Plan',
        'Status',
        'Registered Date',
        'Users',
        'Branches',
        'Renewal Date',
      ],
      targetRows.map((t) => [
        t.tenantCode,
        t.name,
        t.industry,
        t.country,
        t.planName,
        t.status,
        t.registeredDate,
        t.usersCount,
        t.branchesCount,
        t.renewalDate,
      ])
    );
    notify({
      type: 'success',
      title: `Exported ${targetRows.length} tenant records`,
      description: 'CSV generated from prototype registry.',
    });
  };

  const columns: TableColumn<TenantRecord>[] = [
    {
      key: 'name',
      label: 'Company',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0B1336] text-[11px] font-bold text-white">
            {getInitials(r.tradingName)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#0F172A]">{r.name}</p>
            <p className="truncate text-[11px] text-[#64748B]">{r.primaryAdminName}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'tenantCode',
      label: 'Tenant ID',
      sortable: true,
      sortValue: (r) => r.tenantCode,
      render: (r) => <span className="font-mono text-[11px] text-[#0F172A]">{r.tenantCode}</span>,
    },
    {
      key: 'industry',
      label: 'Industry',
      sortable: true,
      sortValue: (r) => r.industry,
      render: (r) => <span className="text-[#64748B] whitespace-nowrap">{r.industry}</span>,
    },
    {
      key: 'country',
      label: 'Country',
      sortable: true,
      sortValue: (r) => r.country,
      render: (r) => <span className="text-[#0F172A] whitespace-nowrap">{r.country}</span>,
    },
    {
      key: 'planName',
      label: 'Plan',
      sortable: true,
      sortValue: (r) => r.planName,
      render: (r) => <span className="font-medium text-[#0F172A] whitespace-nowrap">{r.planName}</span>,
    },
    {
      key: 'status',
      label: 'Account Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'registeredDate',
      label: 'Registered',
      sortable: true,
      sortValue: (r) => r.registeredDate,
      render: (r) => (
        <span className="tabular-nums text-[#64748B] whitespace-nowrap">
          {formatShortDate(r.registeredDate)}
        </span>
      ),
    },
    {
      key: 'usersCount',
      label: 'Users',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.usersCount,
      render: (r) => <span className="font-medium text-[#0F172A] tabular-nums">{r.usersCount}</span>,
    },
    {
      key: 'branchesCount',
      label: 'Branches',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.branchesCount,
      render: (r) => <span className="text-[#64748B] tabular-nums">{r.branchesCount}</span>,
    },
    {
      key: 'renewalDate',
      label: 'Renewal Date',
      sortable: true,
      sortValue: (r) => r.renewalDate,
      render: (r) => (
        <span className="tabular-nums text-[#64748B] whitespace-nowrap">
          {formatShortDate(r.renewalDate)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedTenantId(r.id);
          }}
          className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1336] hover:border-[#FF5B00] hover:text-[#FF5B00]"
        >
          <Eye className="h-3 w-3" />
          <span>Inspect</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white p-1">
          {STATUS_TABS.map((status) => {
            const count =
              status === 'All'
                ? tenants.length
                : tenants.filter((t) => t.status === status).length;
            const active = tenantStatusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setTenantStatusFilter(status)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B1336] text-white'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <span>{status}</span>
                <span className={`tabular-nums text-[11px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport(filteredTenants)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('onboarding')}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E65200]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Onboard Tenant</span>
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FF5B00]/40 bg-orange-50/60 px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#0F172A] tabular-nums">
            {selectedIds.length} organization(s) selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleExport(tenants.filter((t) => selectedIds.includes(t.id)))
              }
              className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-slate-50"
            >
              Export Selected
            </button>
            <button
              type="button"
              onClick={() => setBulkSuspendOpen(true)}
              className="inline-flex items-center gap-1 rounded-md bg-[#DC2626] px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>Suspend Selected</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-[#64748B] hover:text-[#0F172A]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <PlatformDataTable
        rows={filteredTenants}
        columns={columns}
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        onRowClick={(row) => setSelectedTenantId(row.id)}
        searchPlaceholder="Filter by company name, Tenant ID, admin, or region..."
        searchFilter={(row, q) =>
          row.name.toLowerCase().includes(q) ||
          row.tradingName.toLowerCase().includes(q) ||
          row.tenantCode.toLowerCase().includes(q) ||
          row.primaryAdminName.toLowerCase().includes(q) ||
          row.region.toLowerCase().includes(q)
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by industry"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            >
              <option value="All">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by subscription plan"
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            >
              <option value="All">All Plans</option>
              {planNames.map((pn) => (
                <option key={pn} value={pn}>
                  {pn}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <TenantDetailsDrawer
        tenant={selectedTenant}
        onClose={() => setSelectedTenantId(null)}
      />

      <ConfirmationDialog
        open={bulkSuspendOpen}
        variant="danger"
        title={`Suspend ${selectedIds.length} Selected Organization(s)?`}
        description="Bulk suspension terminates active tenant staff sessions across all selected organizations while keeping tenant records intact."
        consequences={[
          'Selected organizations will be blocked from Facility Mode and Contractor Mode access.',
          'Each suspension generates an individual immutable audit log record.',
        ]}
        confirmLabel="Suspend Selected"
        requireReason
        onConfirm={(reason) => {
          selectedIds.forEach((id) => updateTenantStatus(id, 'Suspended', reason));
          setSelectedIds([]);
          setBulkSuspendOpen(false);
        }}
        onCancel={() => setBulkSuspendOpen(false)}
      />
    </div>
  );
}

export { _unused };

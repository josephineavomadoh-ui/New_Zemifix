'use client';

import React, { useMemo, useState } from 'react';
import { ShieldCheck, UserCog, UserPlus } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { PlatformUserActivityDrawer, PlatformUserInviteEditModal } from '../components/PlatformUserModal';
import { StatusBadge } from '../components/StatusBadge';
import { usePlatformAdmin } from '../store';
import type { PlatformAdminUser } from '../types';
import { formatDateTime, formatShortDate, getInitials } from '../utils';

export function PlatformUsersView() {
  const { platformUsers, roles, togglePlatformUserStatus } = usePlatformAdmin();

  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<PlatformAdminUser | null>(null);
  const [inspectingUser, setInspectingUser] = useState<PlatformAdminUser | null>(null);
  const [confirmUser, setConfirmUser] = useState<{
    user: PlatformAdminUser;
    nextStatus: 'Active' | 'Suspended';
  } | null>(null);

  const filteredUsers = useMemo(() => {
    return platformUsers.filter((u) => {
      if (roleFilter !== 'All' && u.roleCode !== roleFilter) return false;
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      return true;
    });
  }, [platformUsers, roleFilter, statusFilter]);

  const columns: TableColumn<PlatformAdminUser>[] = [
    {
      key: 'name',
      label: 'Platform Administrator',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0B1336] text-[11px] font-bold text-white">
            {getInitials(r.name)}
          </div>
          <div>
            <p className="font-semibold text-[#0F172A]">{r.name}</p>
            <p className="text-[11px] text-[#64748B]">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Platform Role',
      sortable: true,
      sortValue: (r) => r.roleName,
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F172A]">{r.roleName}</p>
          <p className="text-[11px] text-[#64748B]">{r.department}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Account Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'mfa',
      label: 'MFA Enforcement',
      sortable: true,
      sortValue: (r) => r.mfaStatus,
      render: (r) => <StatusBadge label={r.mfaStatus} />,
    },
    {
      key: 'lastLogin',
      label: 'Last Login',
      sortable: true,
      sortValue: (r) => r.lastLogin,
      render: (r) => (
        <span className="tabular-nums text-[#64748B]">
          {r.lastLogin === 'Never' ? 'Pending first login' : formatDateTime(r.lastLogin)}
        </span>
      ),
    },
    {
      key: 'createdDate',
      label: 'Created',
      sortable: true,
      sortValue: (r) => r.createdDate,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatShortDate(r.createdDate)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setInspectingUser(r)}
            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B1336] hover:border-[#0B1336]"
          >
            History
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingUser(r);
              setModalOpen(true);
            }}
            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#FF5B00]"
          >
            Edit
          </button>
          {r.roleCode !== 'PLATFORM_SUPER_ADMIN' && (
            <button
              type="button"
              onClick={() =>
                setConfirmUser({
                  user: r,
                  nextStatus: r.status === 'Suspended' ? 'Active' : 'Suspended',
                })
              }
              className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                r.status === 'Suspended'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-[#DC2626]'
              }`}
            >
              {r.status === 'Suspended' ? 'Reactivate' : 'Suspend'}
            </button>
          )}
        </div>
      ),
    },
  ];

  const mfaEnrolled = platformUsers.filter((u) => u.mfaStatus !== 'Enrollment Pending').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-4">
        <div className="flex items-start gap-2.5">
          <UserCog className="mt-0.5 h-4 w-4 text-[#FF5B00]" />
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Platform Control-Plane Administrators ({platformUsers.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Strictly separated from tenant company employees. {mfaEnrolled} of {platformUsers.length} accounts have active MFA tokens.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E65200]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Invite Platform User</span>
        </button>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {roles.map((r) => (
          <button
            key={r.code}
            type="button"
            onClick={() => setRoleFilter((cur) => (cur === r.code ? 'All' : r.code))}
            className={`rounded-lg border p-3 text-left transition-colors ${
              roleFilter === r.code
                ? 'border-[#FF5B00] bg-orange-50/40'
                : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0B1336]" />
              <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                {platformUsers.filter((u) => u.roleCode === r.code).length}
              </span>
            </div>
            <p className="mt-1.5 truncate text-xs font-semibold text-[#0F172A]" title={r.name}>
              {r.name.replace('Platform ', '')}
            </p>
          </button>
        ))}
      </section>

      <PlatformDataTable
        rows={filteredUsers}
        columns={columns}
        searchPlaceholder="Search by administrator name, email, or department..."
        searchFilter={(r, q) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q) ||
          r.roleName.toLowerCase().includes(q)
        }
        onRowClick={(r) => setInspectingUser(r)}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Platform Roles</option>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Pending Invite">Pending Invite</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
        }
      />

      <PlatformUserInviteEditModal
        open={modalOpen}
        user={editingUser}
        onClose={() => {
          setModalOpen(false);
          setEditingUser(null);
        }}
      />

      <PlatformUserActivityDrawer
        user={inspectingUser}
        onClose={() => setInspectingUser(null)}
      />

      <ConfirmationDialog
        open={Boolean(confirmUser)}
        title={
          confirmUser?.nextStatus === 'Suspended'
            ? `Suspend Platform Administrator: ${confirmUser?.user.name}`
            : `Reactivate Platform Administrator: ${confirmUser?.user.name}`
        }
        description={
          confirmUser?.nextStatus === 'Suspended'
            ? 'Suspending this account immediately revokes control-plane sign-in capability while preserving immutable audit history.'
            : 'Restores control-plane access subject to active MFA verification.'
        }
        variant={confirmUser?.nextStatus === 'Suspended' ? 'danger' : 'primary'}
        requireReason
        confirmLabel={confirmUser?.nextStatus === 'Suspended' ? 'Confirm Suspension' : 'Confirm Reactivation'}
        onCancel={() => setConfirmUser(null)}
        onConfirm={(reason) => {
          if (confirmUser) {
            togglePlatformUserStatus(confirmUser.user.id, confirmUser.nextStatus, reason);
          }
          setConfirmUser(null);
        }}
      />
    </div>
  );
}

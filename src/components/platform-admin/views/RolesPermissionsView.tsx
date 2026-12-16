'use client';

import React, { useMemo, useState } from 'react';
import { Check, Lock, Shield, ShieldCheck } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { StatusBadge } from '../components/StatusBadge';
import { PERMISSION_CATEGORIES } from '../mockData';
import { usePlatformAdmin } from '../store';
import type { PermissionAction, PermissionCategory, PlatformRoleCode } from '../types';

const ALL_ACTIONS: PermissionAction[] = ['View', 'Create', 'Update', 'Approve', 'Suspend', 'Configure'];

export function RolesPermissionsView() {
  const { roles, toggleRolePermission } = usePlatformAdmin();
  const [selectedRoleCode, setSelectedRoleCode] = useState<PlatformRoleCode>('PLATFORM_OPERATIONS_ADMIN');
  const [pendingToggle, setPendingToggle] = useState<{
    roleCode: PlatformRoleCode;
    roleName: string;
    category: PermissionCategory;
    action: PermissionAction;
    willGrant: boolean;
  } | null>(null);

  const activeRole = useMemo(
    () => roles.find((r) => r.code === selectedRoleCode) ?? roles[0],
    [roles, selectedRoleCode]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-4">
        <div className="flex items-start gap-2.5">
          <Shield className="mt-0.5 h-4 w-4 text-[#FF5B00]" />
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Platform Control-Plane RBAC Matrix (Isolated from Tenant Roles)
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Governs ZemiFix platform staff privileges only. Tenant Company Administrator and Technician roles are strictly scoped inside tenant workspaces.
            </p>
          </div>
        </div>
        <StatusBadge label="Protected Super Admin Boundary" tone="orange" showIcon={false} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="space-y-2.5 lg:col-span-4">
          {roles.map((role) => {
            const isSelected = role.code === activeRole.code;
            const totalGranted = Object.values(role.permissions).reduce(
              (acc, arr) => acc + arr.length,
              0
            );
            return (
              <button
                key={role.code}
                type="button"
                onClick={() => setSelectedRoleCode(role.code)}
                className={`w-full rounded-lg border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-[#0B1336] bg-[#0B1336] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold">{role.name}</span>
                  {role.isProtected ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isSelected
                          ? 'bg-white/15 text-orange-200'
                          : 'bg-orange-50 text-[#C94400]'
                      }`}
                    >
                      <Lock className="h-2.5 w-2.5" />
                      Protected
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        isSelected ? 'text-slate-300' : 'text-[#64748B]'
                      }`}
                    >
                      {role.assignedCount} assigned
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1.5 text-[11px] leading-relaxed ${
                    isSelected ? 'text-slate-300' : 'text-[#64748B]'
                  }`}
                >
                  {role.description}
                </p>
                <p
                  className={`mt-2 text-[11px] font-medium tabular-nums ${
                    isSelected ? 'text-[#FF7A32]' : 'text-[#0B1336]'
                  }`}
                >
                  {totalGranted} / {PERMISSION_CATEGORIES.length * ALL_ACTIONS.length} capabilities granted
                </p>
              </button>
            );
          })}
        </aside>

        <section className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0B1336]" />
                <h3 className="text-sm font-semibold text-[#0F172A]">{activeRole.name}</h3>
              </div>
              <p className="mt-0.5 text-xs text-[#64748B]">{activeRole.description}</p>
            </div>
            {activeRole.isProtected && (
              <span className="inline-flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-900">
                <Lock className="h-3 w-3" />
                Protected Root Role (Read-Only)
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                  <th className="px-4 py-3">Governance Capability Domain</th>
                  {ALL_ACTIONS.map((action) => (
                    <th key={action} className="px-3 py-3 text-center">
                      {action}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {PERMISSION_CATEGORIES.map((category) => {
                  const granted = activeRole.permissions[category] ?? [];
                  return (
                    <tr key={category} className="hover:bg-[#F8FAFC]/70">
                      <td className="px-4 py-3 font-medium text-[#0F172A]">{category}</td>
                      {ALL_ACTIONS.map((action) => {
                        const checked = granted.includes(action);
                        return (
                          <td key={action} className="px-3 py-3 text-center">
                            <button
                              type="button"
                              disabled={activeRole.isProtected}
                              aria-label={`${activeRole.name}: ${action} on ${category}`}
                              onClick={() =>
                                setPendingToggle({
                                  roleCode: activeRole.code,
                                  roleName: activeRole.name,
                                  category,
                                  action,
                                  willGrant: !checked,
                                })
                              }
                              className={`inline-flex h-6 w-6 items-center justify-center rounded border transition-colors ${
                                checked
                                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                                  : 'border-[#CBD5E1] bg-white text-transparent hover:border-[#FF5B00]'
                              } ${activeRole.isProtected ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <ConfirmationDialog
        open={Boolean(pendingToggle)}
        title={
          pendingToggle?.willGrant
            ? `Grant "${pendingToggle?.action}" Permission`
            : `Revoke "${pendingToggle?.action}" Permission`
        }
        description={
          pendingToggle
            ? `${pendingToggle.willGrant ? 'Granting' : 'Revoking'} "${pendingToggle.action}" access under "${pendingToggle.category}" for ${pendingToggle.roleName} immediately updates control-plane authorization rules.`
            : ''
        }
        consequences={[
          'All active platform administrators assigned to this role will inherit the updated privilege boundary.',
          'The privilege modification will be hashed into the immutable platform audit ledger.',
        ]}
        variant={pendingToggle?.willGrant ? 'primary' : 'warning'}
        confirmLabel={pendingToggle?.willGrant ? 'Grant Capability' : 'Revoke Capability'}
        onCancel={() => setPendingToggle(null)}
        onConfirm={() => {
          if (pendingToggle) {
            toggleRolePermission(
              pendingToggle.roleCode,
              pendingToggle.category,
              pendingToggle.action
            );
          }
          setPendingToggle(null);
        }}
      />
    </div>
  );
}

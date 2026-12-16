'use client';

import React, { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { usePlatformAdmin } from '../store';
import type { PlatformAdminUser, PlatformRoleCode } from '../types';
import { formatDateTime } from '../utils';
import { StatusBadge } from './StatusBadge';

export function PlatformUserInviteEditModal({
  open,
  user,
  onClose,
}: {
  open: boolean;
  user: PlatformAdminUser | null;
  onClose: () => void;
}) {
  const { roles, invitePlatformUser, updatePlatformUser } = usePlatformAdmin();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [roleCode, setRoleCode] = useState<PlatformRoleCode>(
    user?.roleCode ?? 'PLATFORM_SUPPORT_ADMIN'
  );
  const [department, setDepartment] = useState(user?.department ?? 'Enterprise Customer Support');

  React.useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setRoleCode(user?.roleCode ?? 'PLATFORM_SUPPORT_ADMIN');
    setDepartment(user?.department ?? 'Enterprise Customer Support');
  }, [user, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const roleDef = roles.find((r) => r.code === roleCode);
    if (user) {
      updatePlatformUser(user.id, {
        name: name.trim(),
        roleCode,
        roleName: roleDef?.name ?? roleCode,
        department: department.trim(),
      });
    } else {
      invitePlatformUser({
        name: name.trim(),
        email: email.trim(),
        roleCode,
        department: department.trim(),
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            {user ? `Edit Platform User: ${user.name}` : 'Invite Platform Administrator'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5 text-xs">
          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B]">
            Platform administrators operate exclusively within the ZemiFix SaaS Control Plane and are isolated from individual tenant employee directories.
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Akua Mensah-Bonsu"
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
          {!user && (
            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">ZemiFix Corporate Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@zemifix.com"
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">Platform Role</label>
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value as PlatformRoleCode)}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            >
              {roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">Platform Team / Unit</label>
            <input
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
          >
            {user ? 'Save Changes' : 'Send Platform Invite'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function PlatformUserActivityDrawer({
  user,
  onClose,
}: {
  user: PlatformAdminUser | null;
  onClose: () => void;
}) {
  const { resetPlatformUserAccess } = usePlatformAdmin();

  if (!user) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#080E29]/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-5 py-4 text-white">
          <div>
            <p className="text-[11px] text-slate-300">Platform Administrator Inspection</p>
            <h3 className="text-sm font-semibold">{user.name}</h3>
            <p className="text-xs text-slate-300">{user.roleName}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={user.status} />
            <StatusBadge label={user.mfaStatus} />
          </div>

          <div className="rounded-lg border border-[#E2E8F0] p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-[#0F172A]">Approved Access Reset</p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Requires TOTP re-enrollment on next platform sign-in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => resetPlatformUserAccess(user.id)}
                className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1336] hover:bg-slate-50"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Reset Access</span>
              </button>
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-semibold text-[#0F172A]">Login History</h4>
            {user.loginHistory.length === 0 ? (
              <p className="rounded-lg border border-[#E2E8F0] p-4 text-[#64748B]">No login sessions recorded.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                {user.loginHistory.map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-3.5 py-2.5">
                    <div>
                      <p className="font-mono text-[11px] text-[#0F172A]">{item.ip}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {item.location} · {formatDateTime(item.timestamp)}
                      </p>
                    </div>
                    <StatusBadge label={item.outcome} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0B1336]" />
              <span>Recent Administrative Actions</span>
            </h4>
            {user.recentActions.length === 0 ? (
              <p className="rounded-lg border border-[#E2E8F0] p-4 text-[#64748B]">No recent actions recorded.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                {user.recentActions.map((act) => (
                  <div key={act.id} className="px-3.5 py-2.5">
                    <p className="font-medium text-[#0F172A]">{act.action}</p>
                    <p className="text-[11px] text-[#64748B]">
                      Target: {act.target} · {formatDateTime(act.timestamp)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

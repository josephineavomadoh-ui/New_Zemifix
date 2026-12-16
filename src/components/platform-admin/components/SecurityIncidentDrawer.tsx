'use client';

import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { usePlatformAdmin } from '../store';
import type { SecurityEvent, SecurityEventStatus, SecuritySeverity } from '../types';
import { formatDateTime } from '../utils';
import { StatusBadge } from './StatusBadge';

export function SecurityIncidentDrawer({
  event,
  onClose,
}: {
  event: SecurityEvent | null;
  onClose: () => void;
}) {
  const { platformUsers, updateSecurityEvent } = usePlatformAdmin();
  const [note, setNote] = useState('');

  if (!event) return null;

  const securityAdmins = platformUsers.filter((u) => u.status === 'Active');

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    updateSecurityEvent(event.id, { note: note.trim() });
    setNote('');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#080E29]/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-6 py-4 text-white">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <ShieldAlert className="h-3.5 w-3.5 text-[#FF5B00]" />
              <span className="font-mono">{event.reference}</span>
              <span>·</span>
              <span>{event.category}</span>
            </div>
            <h3 className="mt-1 text-sm font-semibold">{event.eventType}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={event.severity} />
            <StatusBadge label={event.status} />
            <span className="text-[#64748B] tabular-nums">{formatDateTime(event.timestamp)}</span>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="font-semibold text-[#0F172A]">Incident Summary</p>
            <p className="mt-1 leading-relaxed text-[#64748B]">{event.summary}</p>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] p-4">
            <div>
              <dt className="text-[11px] text-[#64748B]">Actor / Source</dt>
              <dd className="mt-0.5 font-mono text-[#0F172A]">{event.actor}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Source IP (Authorized View)</dt>
              <dd className="mt-0.5 font-mono text-[#0F172A]">{event.ipAddress}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Affected Account</dt>
              <dd className="mt-0.5 text-[#0F172A]">{event.affectedAccount}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Tenant Context</dt>
              <dd className="mt-0.5 text-[#0F172A]">{event.tenantName ?? 'Platform Control Plane'}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Incident Status</label>
              <select
                value={event.status}
                onChange={(e) =>
                  updateSecurityEvent(event.id, { status: e.target.value as SecurityEventStatus })
                }
                className="w-full rounded-md border border-[#E2E8F0] px-2.5 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="Open">Open</option>
                <option value="Investigating">Investigating</option>
                <option value="Escalated">Escalated</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Severity</label>
              <select
                value={event.severity}
                onChange={(e) =>
                  updateSecurityEvent(event.id, { severity: e.target.value as SecuritySeverity })
                }
                className="w-full rounded-md border border-[#E2E8F0] px-2.5 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Assigned Investigator</label>
              <select
                value={event.assignedTo}
                onChange={(e) => updateSecurityEvent(event.id, { assignedTo: e.target.value })}
                className="w-full rounded-md border border-[#E2E8F0] px-2.5 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="Unassigned">Unassigned</option>
                {securityAdmins.map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-semibold text-[#0F172A]">Investigation Notes ({event.notes.length})</h4>
            <div className="space-y-2">
              {event.notes.map((n) => (
                <div key={n.id} className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[#0F172A]">{n.text}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    {n.author} · {formatDateTime(n.timestamp)}
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddNote} className="mt-3 space-y-2">
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Record SOC investigation note..."
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                {event.status !== 'Resolved' && (
                  <button
                    type="button"
                    onClick={() => updateSecurityEvent(event.id, { status: 'Resolved', note: 'Incident verified and marked resolved.' })}
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Mark Resolved
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-md bg-[#0B1336] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#16204E]"
                >
                  Append Note
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

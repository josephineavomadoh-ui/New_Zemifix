'use client';

import React from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import type { AuditLogRecord } from '../types';
import { formatDateTime } from '../utils';
import { StatusBadge } from './StatusBadge';

export function AuditRecordDrawer({
  record,
  onClose,
}: {
  record: AuditLogRecord | null;
  onClose: () => void;
}) {
  if (!record) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#080E29]/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-6 py-4 text-white">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <Lock className="h-3.5 w-3.5 text-[#FF5B00]" />
              <span className="font-mono">{record.referenceId}</span>
              <span>·</span>
              <span>Immutable Evidence Record</span>
            </div>
            <h3 className="mt-1 font-mono text-sm font-semibold">{record.action}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={record.outcome} />
            <StatusBadge label={record.severity} />
            <span className="text-[#64748B] tabular-nums">{formatDateTime(record.timestamp)}</span>
          </div>

          <dl className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] p-4 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] text-[#64748B]">Actor</dt>
              <dd className="mt-0.5 font-semibold text-[#0F172A]">{record.actor}</dd>
              <dd className="text-[11px] text-[#64748B]">{record.role}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Authorized IP Address</dt>
              <dd className="mt-0.5 font-mono text-[#0F172A]">{record.ipAddress}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Target Resource</dt>
              <dd className="mt-0.5 font-mono text-[#0F172A]">{record.resource}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Tenant Affected</dt>
              <dd className="mt-0.5 text-[#0F172A]">{record.tenantAffected}</dd>
            </div>
          </dl>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              <span>Tamper-Evident Hash Chain</span>
            </div>
            <div className="space-y-2 font-mono text-[11px]">
              <div>
                <p className="text-[#64748B]">Current Checksum</p>
                <p className="break-all text-[#0F172A]">{record.checksum}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Previous Checksum</p>
                <p className="break-all text-[#64748B]">{record.previousChecksum}</p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-semibold text-[#0F172A]">Sanitized Event Payload</h4>
            <pre className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#080E29] p-4 font-mono text-[11px] text-slate-200">
              {JSON.stringify(record.details, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

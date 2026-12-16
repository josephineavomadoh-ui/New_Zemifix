'use client';

import React, { useState } from 'react';
import { Lock, Paperclip, Send, X } from 'lucide-react';
import { usePlatformAdmin } from '../store';
import type { SupportPriority, SupportTicket, SupportTicketStatus } from '../types';
import { formatDateTime } from '../utils';
import { StatusBadge } from './StatusBadge';

export function SupportTicketDrawer({
  ticket,
  onClose,
}: {
  ticket: SupportTicket | null;
  onClose: () => void;
}) {
  const { platformUsers, tenants, updateTicket, addTicketMessage, navigateTo } = usePlatformAdmin();
  const [visibility, setVisibility] = useState<'customer' | 'internal'>('customer');
  const [replyBody, setReplyBody] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState(ticket?.resolutionNotes ?? '');

  React.useEffect(() => {
    setResolutionNotes(ticket?.resolutionNotes ?? '');
  }, [ticket]);

  if (!ticket) return null;

  const tenant = tenants.find((t) => t.id === ticket.tenantId);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyBody.trim()) return;
    addTicketMessage(ticket.id, visibility, replyBody);
    setReplyBody('');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#080E29]/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#E2E8F0] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#0B1336] px-6 py-4 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span className="font-mono">{ticket.ticketCode}</span>
              <span>·</span>
              <span>{ticket.category}</span>
              <span>·</span>
              <span className="tabular-nums">SLA Target: {ticket.slaTargetHours}h</span>
            </div>
            <h3 className="mt-1 text-sm font-semibold">{ticket.subject}</h3>
            <p className="mt-0.5 text-xs text-slate-300">
              {ticket.tenantName} · Requester: {ticket.requesterName}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-300 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Status</label>
              <select
                value={ticket.status}
                onChange={(e) =>
                  updateTicket(ticket.id, { status: e.target.value as SupportTicketStatus })
                }
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="Open">Open</option>
                <option value="Awaiting Response">Awaiting Response</option>
                <option value="Escalated">Escalated</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Priority</label>
              <select
                value={ticket.priority}
                onChange={(e) =>
                  updateTicket(ticket.id, { priority: e.target.value as SupportPriority })
                }
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Assigned Admin</label>
              <select
                value={ticket.assignedAdmin}
                onChange={(e) => updateTicket(ticket.id, { assignedAdmin: e.target.value })}
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF5B00] focus:outline-none"
              >
                {platformUsers
                  .filter((u) => u.status === 'Active')
                  .map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {tenant && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] px-4 py-3">
              <div>
                <p className="font-semibold text-[#0F172A]">Tenant Context: {tenant.tradingName}</p>
                <p className="text-[11px] text-[#64748B]">
                  {tenant.tenantCode} · {tenant.planName} · {tenant.usersCount} users · {tenant.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigateTo({ workspace: 'tenants', selectedTenantId: tenant.id });
                }}
                className="text-xs font-semibold text-[#FF5B00] hover:underline"
              >
                Inspect Tenant Profile →
              </button>
            </div>
          )}

          {ticket.attachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[#64748B]">Attachments:</span>
              {ticket.attachments.map((file) => (
                <span
                  key={file}
                  className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] text-[#0F172A]"
                >
                  <Paperclip className="h-3 w-3 text-[#64748B]" />
                  {file}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <h4 className="font-semibold text-[#0F172A]">Conversation & Internal Audit Notes</h4>
            {ticket.messages.map((msg) => {
              const isInternal = msg.visibility === 'internal';
              return (
                <div
                  key={msg.id}
                  className={`rounded-lg border p-3.5 ${
                    isInternal
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-[#E2E8F0] bg-white'
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0F172A]">{msg.author}</span>
                      <span className="text-[11px] text-[#64748B]">{msg.authorRole}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isInternal ? (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                          <Lock className="h-2.5 w-2.5" />
                          Internal Platform Note
                        </span>
                      ) : (
                        <StatusBadge label="Customer Visible" tone="info" showIcon={false} />
                      )}
                      <span className="text-[11px] text-[#64748B] tabular-nums">
                        {formatDateTime(msg.timestamp)}
                      </span>
                    </div>
                  </div>
                  <p className="leading-relaxed text-[#0F172A]">{msg.body}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSend} className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-md border border-[#E2E8F0] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setVisibility('customer')}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                    visibility === 'customer'
                      ? 'bg-[#0B1336] text-white'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Customer Reply
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('internal')}
                  className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                    visibility === 'internal'
                      ? 'bg-[#D97706] text-white'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Internal Note Only
                </button>
              </div>
              <span className="text-[11px] text-[#64748B]">
                {visibility === 'internal'
                  ? 'Hidden from tenant organization'
                  : 'Sent to tenant requester'}
              </span>
            </div>

            <textarea
              rows={3}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder={
                visibility === 'internal'
                  ? 'Add internal diagnostic or escalation note...'
                  : 'Write response to tenant requester...'
              }
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{visibility === 'internal' ? 'Save Internal Note' : 'Send Customer Reply'}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-4">
            <label className="block font-semibold text-[#0F172A]">Resolution Summary</label>
            <textarea
              rows={2}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Document final root cause and verification before resolving..."
              className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  updateTicket(ticket.id, {
                    status: 'Resolved',
                    resolutionNotes: resolutionNotes.trim() || 'Resolved by Platform Support.',
                  })
                }
                className="rounded-md bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Save Resolution & Mark Resolved
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

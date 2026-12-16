'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LifeBuoy,
  MessageSquare,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { SupportTicketDrawer } from '../components/SupportTicketDrawer';
import { usePlatformAdmin } from '../store';
import type { SupportCategory, SupportPriority, SupportTicket, SupportTicketStatus } from '../types';
import { formatDateTime } from '../utils';

const SUPPORT_CATEGORIES: SupportCategory[] = [
  'Account access',
  'Billing',
  'Technical issues',
  'Tenant configuration',
  'Data issues',
  'Feature requests',
  'Security concerns',
];

export function SupportIncidentsView() {
  const {
    tickets,
    tenants,
    selectedTicketId,
    setSelectedTicketId,
    createSupportTicket,
  } = usePlatformAdmin();

  const [categoryFilter, setCategoryFilter] = useState<'All' | SupportCategory>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | SupportPriority>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | SupportTicketStatus>('All');
  const [newModalOpen, setNewModalOpen] = useState(false);

  const [newTenantId, setNewTenantId] = useState(tenants[0]?.id ?? '');
  const [newSubject, setNewSubject] = useState('');
  const [newCategory, setNewCategory] = useState<SupportCategory>('Technical issues');
  const [newPriority, setNewPriority] = useState<SupportPriority>('High');
  const [newBody, setNewBody] = useState('');

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      return true;
    });
  }, [tickets, categoryFilter, priorityFilter, statusFilter]);

  const counts = useMemo(
    () => ({
      open: tickets.filter((t) => t.status === 'Open').length,
      escalated: tickets.filter((t) => t.status === 'Escalated').length,
      critical: tickets.filter((t) => t.priority === 'Critical').length,
      awaiting: tickets.filter((t) => t.status === 'Awaiting Response').length,
      resolved: tickets.filter((t) => t.status === 'Resolved').length,
    }),
    [tickets]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newBody.trim()) return;
    const created = createSupportTicket({
      tenantId: newTenantId || tenants[0].id,
      subject: newSubject.trim(),
      category: newCategory,
      priority: newPriority,
      body: newBody.trim(),
    });
    setNewModalOpen(false);
    setNewSubject('');
    setNewBody('');
    setSelectedTicketId(created.id);
  };

  const columns: TableColumn<SupportTicket>[] = [
    {
      key: 'code',
      label: 'Ticket #',
      sortable: true,
      sortValue: (r) => r.ticketCode,
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#0B1336]">{r.ticketCode}</p>
          <p className="text-[11px] text-[#64748B]">{r.category}</p>
        </div>
      ),
    },
    {
      key: 'subject',
      label: 'Subject & Tenant',
      render: (r) => (
        <div className="max-w-md">
          <p className="truncate font-semibold text-[#0F172A]">{r.subject}</p>
          <p className="truncate text-[11px] text-[#64748B]">
            {r.tenantName} · {r.requesterName}
          </p>
        </div>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      sortValue: (r) => r.priority,
      render: (r) => <StatusBadge label={r.priority} />,
    },
    {
      key: 'assignedAdmin',
      label: 'Assigned Admin',
      sortable: true,
      sortValue: (r) => r.assignedAdmin,
      render: (r) => <span className="text-[#0F172A]">{r.assignedAdmin}</span>,
    },
    {
      key: 'lastResponse',
      label: 'Last Response',
      sortable: true,
      sortValue: (r) => r.lastResponse,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatDateTime(r.lastResponse)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'actions',
      label: 'Workspace',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedTicketId(r.id);
          }}
          className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1336] hover:border-[#FF5B00]"
        >
          Open Thread
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Open Tickets</span>
            <LifeBuoy className="h-4 w-4 text-sky-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{counts.open}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Escalated</span>
            <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{counts.escalated}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Critical Priority</span>
            <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{counts.critical}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Awaiting Tenant</span>
            <MessageSquare className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{counts.awaiting}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Resolved</span>
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">{counts.resolved}</p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#64748B]">Avg Resolution</span>
            <Clock className="h-4 w-4 text-[#0B1336]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">3.4 hrs</p>
        </div>
      </section>

      <PlatformDataTable
        rows={filteredTickets}
        columns={columns}
        searchPlaceholder="Search tickets by code, tenant, requester, or subject..."
        searchFilter={(r, q) =>
          r.ticketCode.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.tenantName.toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q)
        }
        onRowClick={(r) => setSelectedTicketId(r.id)}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | SupportCategory)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Categories</option>
              {SUPPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | SupportPriority)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | SupportTicketStatus)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Awaiting Response">Awaiting Response</option>
              <option value="Escalated">Escalated</option>
              <option value="Resolved">Resolved</option>
            </select>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Support Ticket</span>
            </button>
          </div>
        }
      />

      <SupportTicketDrawer
        ticket={activeTicket}
        onClose={() => setSelectedTicketId(null)}
      />

      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Log New Tenant Support Ticket / Incident
              </h3>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Tenant Organization</label>
                <select
                  value={newTenantId}
                  onChange={(e) => setNewTenantId(e.target.value)}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tradingName} ({t.tenantCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as SupportCategory)}
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    {SUPPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#0F172A]">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as SupportPriority)}
                    className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Subject *</label>
                <input
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Concise summary of issue or request..."
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Initial Context *</label>
                <textarea
                  required
                  rows={3}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="Include observed symptoms, tenant admin contact request, or SLA trigger..."
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
              >
                Create Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { PlatformDataTable, type TableColumn } from '../components/PlatformDataTable';
import { StatusBadge } from '../components/StatusBadge';
import { usePlatformAdmin } from '../store';
import type { InvoiceStatus, PaymentMethodType, PaymentTransaction, PlatformInvoice } from '../types';
import { downloadCsv, formatCurrencyAmount, formatDateTime, formatShortDate } from '../utils';

const PAYMENT_METHODS: PaymentMethodType[] = [
  'Mobile Money (MTN / Telecel)',
  'Bank Transfer (GHIPSS / ACH)',
  'Card Payment (Visa / Mastercard)',
];

export function BillingPaymentsView() {
  const { invoices, payments, updateInvoiceStatus, recordDemoPayment } = usePlatformAdmin();

  const [currency, setCurrency] = useState<'GHS' | 'USD'>('GHS');
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [inspectInvoice, setInspectInvoice] = useState<PlatformInvoice | null>(null);
  const [payModalInvoice, setPayModalInvoice] = useState<PlatformInvoice | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethodType>('Mobile Money (MTN / Telecel)');
  const [confirmAction, setConfirmAction] = useState<{
    invoice: PlatformInvoice;
    targetStatus: 'Overdue' | 'Refunded';
  } | null>(null);

  const summary = useMemo(() => {
    const totalBilled = invoices.reduce((s, i) => s + i.amountGhs, 0);
    const collected = invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.amountGhs, 0);
    const outstanding = invoices
      .filter((i) => i.status === 'Pending' || i.status === 'Overdue' || i.status === 'Failed')
      .reduce((s, i) => s + i.amountGhs, 0);
    const overdue = invoices.filter((i) => i.status === 'Overdue').reduce((s, i) => s + i.amountGhs, 0);
    const refunds = invoices.filter((i) => i.status === 'Refunded').reduce((s, i) => s + i.amountGhs, 0);
    const failed = invoices.filter((i) => i.status === 'Failed').reduce((s, i) => s + i.amountGhs, 0);
    return { totalBilled, collected, outstanding, overdue, refunds, failed };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    if (statusFilter === 'All') return invoices;
    return invoices.filter((i) => i.status === statusFilter);
  }, [invoices, statusFilter]);

  const handleExportInvoices = () => {
    downloadCsv(
      `zemifix-platform-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Invoice #', 'Tenant', 'Plan', 'Billing Period', 'Issue Date', 'Due Date', 'Amount (GHS)', 'Status'],
      filteredInvoices.map((i) => [
        i.invoiceNumber,
        i.tenantName,
        i.planName,
        i.billingPeriod,
        i.issueDate,
        i.dueDate,
        i.amountGhs,
        i.status,
      ])
    );
  };

  const invoiceColumns: TableColumn<PlatformInvoice>[] = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      sortable: true,
      sortValue: (r) => r.invoiceNumber,
      render: (r) => <span className="font-mono font-semibold text-[#0B1336]">{r.invoiceNumber}</span>,
    },
    {
      key: 'tenant',
      label: 'Tenant Organization',
      sortable: true,
      sortValue: (r) => r.tenantName,
      render: (r) => (
        <div>
          <p className="font-medium text-[#0F172A]">{r.tenantName}</p>
          <p className="text-[11px] text-[#64748B]">
            {r.planName} · {r.billingPeriod}
          </p>
        </div>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortable: true,
      sortValue: (r) => r.dueDate,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatShortDate(r.dueDate)}</span>,
    },
    {
      key: 'amount',
      label: `Amount (${currency})`,
      sortable: true,
      align: 'right',
      sortValue: (r) => r.amountGhs,
      render: (r) => (
        <span className="font-semibold tabular-nums text-[#0F172A]">
          {formatCurrencyAmount(r.amountGhs, currency)}
        </span>
      ),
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
      label: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setInspectInvoice(r)}
            className="rounded border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#0B1336] hover:border-[#0B1336]"
          >
            Inspect
          </button>
          {(r.status === 'Pending' || r.status === 'Overdue' || r.status === 'Failed') && (
            <button
              type="button"
              onClick={() => setPayModalInvoice(r)}
              className="rounded border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-semibold text-[#C94400] hover:bg-orange-100"
            >
              Demo Pay
            </button>
          )}
          {r.status === 'Pending' && (
            <button
              type="button"
              onClick={() => setConfirmAction({ invoice: r, targetStatus: 'Overdue' })}
              className="rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-medium text-[#DC2626] hover:bg-rose-50"
            >
              Mark Overdue
            </button>
          )}
          {r.status === 'Paid' && (
            <button
              type="button"
              onClick={() => setConfirmAction({ invoice: r, targetStatus: 'Refunded' })}
              className="rounded border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              Refund
            </button>
          )}
        </div>
      ),
    },
  ];

  const paymentColumns: TableColumn<PaymentTransaction>[] = [
    {
      key: 'reference',
      label: 'Reference',
      sortable: true,
      sortValue: (r) => r.reference,
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#0B1336]">{r.reference}</p>
          <p className="text-[11px] text-[#64748B]">Invoice: {r.invoiceNumber}</p>
        </div>
      ),
    },
    {
      key: 'tenant',
      label: 'Tenant',
      sortable: true,
      sortValue: (r) => r.tenantName,
      render: (r) => <span className="font-medium text-[#0F172A]">{r.tenantName}</span>,
    },
    {
      key: 'method',
      label: 'Settlement Channel',
      sortable: true,
      sortValue: (r) => r.method,
      render: (r) => <span className="text-[#0F172A]">{r.method}</span>,
    },
    {
      key: 'recordType',
      label: 'Ledger Origin',
      render: (r) => (
        <StatusBadge
          label={r.recordType}
          tone={r.recordType === 'Simulated Demo Entry' ? 'orange' : 'neutral'}
          showIcon={false}
        />
      ),
    },
    {
      key: 'date',
      label: 'Date & Time',
      sortable: true,
      sortValue: (r) => r.transactionDate,
      render: (r) => <span className="tabular-nums text-[#64748B]">{formatDateTime(r.transactionDate)}</span>,
    },
    {
      key: 'amount',
      label: `Amount (${currency})`,
      sortable: true,
      align: 'right',
      sortValue: (r) => r.amountGhs,
      render: (r) => (
        <span className="font-semibold tabular-nums text-[#0F172A]">
          {formatCurrencyAmount(r.amountGhs, currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge label={r.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-3.5">
        <div className="text-xs text-[#64748B]">
          <strong className="text-[#0B1336]">Commercial Billing Ledger (Ghana Primary Currency: GHS)</strong> · Supports
          Mobile Money (MTN / Telecel), GHIPSS Bank Transfer, and Card settlements.
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
            {(['GHS', 'USD'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={`rounded px-3 py-1 font-semibold transition-colors ${
                  currency === cur ? 'bg-[#0B1336] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportInvoices}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        {[
          { label: 'Total Billed', value: summary.totalBilled, icon: FileText, color: 'text-[#0B1336]' },
          { label: 'Collected', value: summary.collected, icon: CheckCircle2, color: 'text-[#16A34A]' },
          { label: 'Outstanding', value: summary.outstanding, icon: Wallet, color: 'text-[#D97706]' },
          { label: 'Overdue', value: summary.overdue, icon: AlertCircle, color: 'text-[#DC2626]' },
          { label: 'Refunds Issued', value: summary.refunds, icon: RotateCcw, color: 'text-sky-700' },
          { label: 'Failed Charges', value: summary.failed, icon: CreditCard, color: 'text-[#DC2626]' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-lg border border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#64748B]">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </div>
              <p className="mt-2 text-lg font-bold text-[#0F172A] tabular-nums">
                {formatCurrencyAmount(card.value, currency)}
              </p>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Platform Invoice Registry</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Paid', 'Pending', 'Overdue', 'Failed', 'Refunded'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  statusFilter === st
                    ? 'border-[#0B1336] bg-[#0B1336] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <PlatformDataTable
          rows={filteredInvoices}
          columns={invoiceColumns}
          searchPlaceholder="Search invoice number or tenant..."
          searchFilter={(r, q) =>
            r.invoiceNumber.toLowerCase().includes(q) ||
            r.tenantName.toLowerCase().includes(q) ||
            r.planName.toLowerCase().includes(q)
          }
          onRowClick={(r) => setInspectInvoice(r)}
        />
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Banknote className="h-4 w-4 text-[#0B1336]" />
          <h2 className="text-sm font-semibold text-[#0F172A]">Payment Transactions & Channel Ledger</h2>
        </div>

        <PlatformDataTable
          rows={payments}
          columns={paymentColumns}
          searchPlaceholder="Search payment reference, tenant, or channel..."
          searchFilter={(r, q) =>
            r.reference.toLowerCase().includes(q) ||
            r.invoiceNumber.toLowerCase().includes(q) ||
            r.tenantName.toLowerCase().includes(q) ||
            r.method.toLowerCase().includes(q)
          }
        />
      </section>

      {inspectInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#0B1336] px-5 py-3.5 text-white">
              <div>
                <p className="font-mono text-xs text-slate-300">{inspectInvoice.invoiceNumber}</p>
                <h3 className="text-sm font-semibold">{inspectInvoice.tenantName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectInvoice(null)}
                className="text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Invoice Status</span>
                <StatusBadge label={inspectInvoice.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Subscription Tier</span>
                <span className="font-semibold text-[#0F172A]">{inspectInvoice.planName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Billing Period</span>
                <span className="text-[#0F172A]">{inspectInvoice.billingPeriod}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Issue / Due Date</span>
                <span className="tabular-nums text-[#0F172A]">
                  {formatShortDate(inspectInvoice.issueDate)} → {formatShortDate(inspectInvoice.dueDate)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                <span className="font-semibold text-[#0F172A]">Total Amount</span>
                <span className="text-base font-bold text-[#0B1336] tabular-nums">
                  {formatCurrencyAmount(inspectInvoice.amountGhs, currency)}
                </span>
              </div>
              {inspectInvoice.notes && (
                <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[#64748B]">
                  {inspectInvoice.notes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {payModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Record Demonstration Payment — {payModalInvoice.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setPayModalInvoice(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
                This records a <strong>Simulated Demo Entry</strong> in the local ledger for demonstration purposes and does not execute a live Mobile Money or card charge.
              </div>
              <div className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                <span className="text-[#64748B]">{payModalInvoice.tenantName}</span>
                <span className="font-bold text-[#0B1336] tabular-nums">
                  {formatCurrencyAmount(payModalInvoice.amountGhs, currency)}
                </span>
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#0F172A]">Settlement Channel</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethodType)}
                  className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-xs focus:border-[#FF5B00] focus:outline-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
              <button
                type="button"
                onClick={() => setPayModalInvoice(null)}
                className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  recordDemoPayment(payModalInvoice.id, payMethod);
                  setPayModalInvoice(null);
                }}
                className="rounded-md bg-[#FF5B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E65200]"
              >
                Record Simulated Entry
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.targetStatus === 'Refunded'
            ? `Issue Refund Marker: ${confirmAction?.invoice.invoiceNumber}`
            : `Mark Invoice Overdue: ${confirmAction?.invoice.invoiceNumber}`
        }
        description={
          confirmAction?.targetStatus === 'Refunded'
            ? `Record a simulated refund entry for ${confirmAction?.invoice.tenantName} (${formatCurrencyAmount(confirmAction?.invoice.amountGhs ?? 0, currency)}).`
            : `Mark invoice ${confirmAction?.invoice.invoiceNumber} as Overdue and log delinquency action in the audit ledger.`
        }
        variant={confirmAction?.targetStatus === 'Refunded' ? 'warning' : 'danger'}
        requireReason
        confirmLabel={confirmAction?.targetStatus === 'Refunded' ? 'Confirm Refund' : 'Mark Overdue'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={(reason) => {
          if (confirmAction) {
            updateInvoiceStatus(confirmAction.invoice.id, confirmAction.targetStatus, undefined, reason);
          }
          setConfirmAction(null);
        }}
      />
    </div>
  );
}

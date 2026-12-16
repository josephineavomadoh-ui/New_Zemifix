'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Paperclip,
  Plus,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Drawer } from '@/src/components/ui/Drawer';
import { Field, Modal, ModalButton, inputClass } from '@/src/components/ui/Modal';
import {
  FINANCE_REFERENCE_DATE,
  validateMakerCheckerApproval,
} from './financeAnalytics';
import {
  addMoney,
  formatGhs,
  formatShortDate,
  mulQuantityPrice,
  roundMoney,
  subMoney,
  toPesewas,
} from './money';
import { FinanceStatusBadge } from './shared/FinanceUi';
import { calculateConfiguredTax, calculateLinesSubtotal } from './taxEngine';
import type {
  ApprovalQueueItem,
  BudgetRecord,
  CustomerInvoice,
  ExpenseCategory,
  ExpenseRecord,
  FinanceActor,
  FinanceDataset,
  InvoiceType,
  PaymentMethod,
  SupplierInvoice,
  TaxConfig,
} from './types';

/* ================================================================== */
/* 1. Customer Invoice Detail Drawer                                  */
/* ================================================================== */

export const CustomerInvoiceDrawer: React.FC<{
  invoice: CustomerInvoice | null;
  activeActor: FinanceActor;
  onClose: () => void;
  onSubmitForApproval: (inv: CustomerInvoice) => void;
  onApproveInvoice: (inv: CustomerInvoice) => void;
  onMarkSent: (inv: CustomerInvoice) => void;
  onRecordPayment: (inv: CustomerInvoice) => void;
  onIssueCreditNote: (inv: CustomerInvoice) => void;
}> = ({
  invoice,
  activeActor,
  onClose,
  onSubmitForApproval,
  onApproveInvoice,
  onMarkSent,
  onRecordPayment,
  onIssueCreditNote,
}) => {
  if (!invoice) return null;

  const isPendingReview =
    invoice.status === 'DRAFT' || invoice.status === 'PENDING_APPROVAL';
  const check = validateMakerCheckerApproval(
    activeActor,
    invoice.createdByUserId,
    invoice.totalAmount
  );
  const canPay =
    ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status) &&
    toPesewas(invoice.balanceDue) > 0;
  const canCredit =
    ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status) &&
    toPesewas(
      subMoney(
        invoice.totalAmount,
        addMoney(invoice.paidAmount, invoice.creditedAmount)
      )
    ) > 0;

  return (
    <Drawer
      open={Boolean(invoice)}
      onClose={onClose}
      title={invoice.invoiceNumber ?? invoice.draftReference}
      subtitle={`${invoice.customerName} · ${invoice.branchName}`}
      width="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {invoice.status === 'DRAFT' && (
              <button
                type="button"
                onClick={() => onSubmitForApproval(invoice)}
                className="rounded-lg border border-[#0B1336] bg-white px-3 py-2 text-xs font-semibold text-[#0B1336] hover:bg-slate-50"
              >
                Submit for Approval
              </button>
            )}
            {isPendingReview && (
              <button
                type="button"
                disabled={!check.allowed}
                title={check.reason ?? 'Approve & issue gapless invoice number'}
                onClick={() => onApproveInvoice(invoice)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1336] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#080E29] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve & Issue Number
              </button>
            )}
            {invoice.status === 'APPROVED' && (
              <button
                type="button"
                onClick={() => onMarkSent(invoice)}
                className="rounded-lg border border-[#0B1336] bg-white px-3 py-2 text-xs font-semibold text-[#0B1336] hover:bg-slate-50"
              >
                Mark as Sent
              </button>
            )}
            {canCredit && (
              <button
                type="button"
                onClick={() => onIssueCreditNote(invoice)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Issue Credit Note
              </button>
            )}
            {canPay && (
              <button
                type="button"
                onClick={() => onRecordPayment(invoice)}
                className="rounded-lg bg-[#FF5B00] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#E65200]"
              >
                Record Payment
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Lifecycle & Dual-Control Status
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <FinanceStatusBadge status={invoice.status} />
              <span className="font-mono text-[11px] text-slate-600">
                Draft Ref: {invoice.draftReference}
              </span>
              {invoice.workOrderNumber && (
                <span className="font-mono text-[11px] font-semibold text-[#FF5B00]">
                  WO: {invoice.workOrderNumber}
                </span>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Balance Due
            </p>
            <p className="font-mono text-lg font-bold text-[#0B1336] tabular-nums">
              {formatGhs(invoice.balanceDue)}
            </p>
          </div>
        </div>

        {isPendingReview && !check.allowed && check.reason && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[11px]">{check.reason}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Issue Date</p>
            <p className="mt-0.5 font-semibold text-[#0F172A]">
              {formatShortDate(invoice.issueDate)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Due Date</p>
            <p className="mt-0.5 font-semibold text-[#0F172A]">
              {formatShortDate(invoice.dueDate)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Created By (Maker)</p>
            <p className="mt-0.5 truncate font-semibold text-[#0F172A]">
              {invoice.createdByName}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Approved By (Checker)</p>
            <p className="mt-0.5 truncate font-semibold text-[#0F172A]">
              {invoice.approvedByName ?? 'Pending Approval'}
            </p>
          </div>
        </div>

        {/* Line Items */}
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2">Line Description</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Unit Price</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.lines.map((line) => (
                <tr key={line.id}>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-[#0F172A]">{line.description}</p>
                    {line.workOrderNumber && (
                      <p className="font-mono text-[10px] text-slate-400">
                        {line.workOrderNumber}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {line.quantity}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatGhs(line.unitPrice)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                    {formatGhs(line.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Statutory Tax & Settlement Summary */}
        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div className="flex justify-between">
            <span className="text-slate-600">Net Subtotal</span>
            <span className="font-mono font-semibold tabular-nums">
              {formatGhs(invoice.subtotal)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>VAT (15.0%)</span>
            <span className="font-mono tabular-nums">{formatGhs(invoice.vatAmount)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>NHIL (2.5%)</span>
            <span className="font-mono tabular-nums">{formatGhs(invoice.nhilAmount)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GETFund Levy (2.5%)</span>
            <span className="font-mono tabular-nums">
              {formatGhs(invoice.getFundAmount)}
            </span>
          </div>
          {invoice.otherTaxAmount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Other Statutory Levy</span>
              <span className="font-mono tabular-nums">
                {formatGhs(invoice.otherTaxAmount)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
            <span className="font-bold text-[#0B1336]">Total Invoiced</span>
            <span className="font-mono font-bold text-[#0B1336] tabular-nums">
              {formatGhs(invoice.totalAmount)}
            </span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Less: Payments Cleared</span>
            <span className="font-mono font-semibold tabular-nums">
              ({formatGhs(invoice.paidAmount)})
            </span>
          </div>
          {invoice.creditedAmount > 0 && (
            <div className="flex justify-between text-rose-700">
              <span>Less: Credit Notes Applied</span>
              <span className="font-mono font-semibold tabular-nums">
                ({formatGhs(invoice.creditedAmount)})
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
            <span className="font-bold text-[#FF5B00]">Remaining Balance Due</span>
            <span className="font-mono font-bold text-[#FF5B00] tabular-nums">
              {formatGhs(invoice.balanceDue)}
            </span>
          </div>
        </div>

        {invoice.notes && (
          <div className="rounded-lg border border-slate-200 p-3 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-700">Notes:</span> {invoice.notes}
          </div>
        )}
      </div>
    </Drawer>
  );
};

/* ================================================================== */
/* 2. Create Draft Customer Invoice Modal                             */
/* ================================================================== */

interface DraftLineInput {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
  discountAmount: string;
}

export const CreateInvoiceModal: React.FC<{
  open: boolean;
  onClose: () => void;
  dataset: FinanceDataset;
  taxConfig: TaxConfig;
  activeActor: FinanceActor;
  onCreateInvoice: (payload: {
    customerId: string;
    invoiceType: InvoiceType;
    workOrderNumber?: string;
    dueDate: string;
    submitForApproval: boolean;
    notes?: string;
    lines: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      discountAmount: number;
      lineTotal: number;
    }>;
  }) => void;
}> = ({ open, onClose, dataset, taxConfig, activeActor, onCreateInvoice }) => {
  const [customerId, setCustomerId] = useState(dataset.customers[0]?.id ?? '');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('JOB_INVOICE');
  const [workOrderNumber, setWorkOrderNumber] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-24');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLineInput[]>([
    {
      id: 'ln-1',
      description: 'Corrective HVAC / Chiller Maintenance & Commissioning',
      quantity: '1',
      unitPrice: '8500',
      discountAmount: '0',
    },
  ]);

  useEffect(() => {
    if (!customerId && dataset.customers[0]) {
      setCustomerId(dataset.customers[0].id);
    }
  }, [customerId, dataset.customers]);

  const parsedLines = lines.map((l) => {
    const qty = Math.max(0, Number(l.quantity) || 0);
    const unit = Math.max(0, Number(l.unitPrice) || 0);
    const disc = Math.max(0, Number(l.discountAmount) || 0);
    const net = Math.max(0, subMoney(mulQuantityPrice(qty, unit), disc));
    return {
      description: l.description.trim() || 'Maintenance Service',
      quantity: qty,
      unitPrice: unit,
      discountAmount: disc,
      lineTotal: net,
    };
  });

  const subtotal = calculateLinesSubtotal(parsedLines);
  const taxSummary = calculateConfiguredTax(subtotal, taxConfig);

  const handleAddLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: `ln-${Date.now()}`,
        description: '',
        quantity: '1',
        unitPrice: '0',
        discountAmount: '0',
      },
    ]);
  };

  const handleSubmit = (submitForApproval: boolean) => {
    if (!customerId || parsedLines.length === 0 || taxSummary.totalAmount <= 0) return;
    onCreateInvoice({
      customerId,
      invoiceType,
      workOrderNumber: workOrderNumber.trim() || undefined,
      dueDate,
      submitForApproval,
      notes: notes.trim() || undefined,
      lines: parsedLines,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Customer Invoice"
      subtitle={`Maker: ${activeActor.name} · Tax scheme: ${taxConfig.scheme}`}
      size="xl"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="secondary"
            disabled={taxSummary.totalAmount <= 0}
            onClick={() => handleSubmit(false)}
          >
            Save as Draft
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={taxSummary.totalAmount <= 0}
            onClick={() => handleSubmit(true)}
          >
            Submit for Checker Approval
          </ModalButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Customer" required>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={inputClass}
            >
              {dataset.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Invoice Type" required>
            <select
              value={invoiceType}
              onChange={(e) => setInvoiceType(e.target.value as InvoiceType)}
              className={inputClass}
            >
              <option value="JOB_INVOICE">Job Invoice</option>
              <option value="CONTRACT_INVOICE">Contract Invoice</option>
              <option value="CONSOLIDATED_INVOICE">Consolidated Invoice</option>
              <option value="PROFORMA_INVOICE">Proforma Invoice</option>
            </select>
          </Field>
          <Field label="Work Order # (Optional)">
            <input
              type="text"
              placeholder="e.g. WO-2026-0412"
              value={workOrderNumber}
              onChange={(e) => setWorkOrderNumber(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Due Date" required>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        {/* Dynamic Line Items */}
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#0B1336]">Invoice Line Items</span>
            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#0B1336] hover:bg-slate-50"
            >
              <Plus className="h-3 w-3" /> Add Line
            </button>
          </div>

          <div className="space-y-2">
            {lines.map((ln, idx) => (
              <div
                key={ln.id}
                className="grid grid-cols-12 items-center gap-2 rounded-lg bg-[#F8FAFC] p-2"
              >
                <div className="col-span-12 sm:col-span-5">
                  <input
                    type="text"
                    aria-label={`Line ${idx + 1} description`}
                    placeholder="Service / Spare parts description"
                    value={ln.description}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.id === ln.id ? { ...x, description: e.target.value } : x
                        )
                      )
                    }
                    className={inputClass}
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    aria-label={`Line ${idx + 1} quantity`}
                    placeholder="Qty"
                    value={ln.quantity}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.id === ln.id ? { ...x, quantity: e.target.value } : x
                        )
                      )
                    }
                    className={`${inputClass} text-right font-mono`}
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    aria-label={`Line ${idx + 1} unit price`}
                    placeholder="Unit GHS"
                    value={ln.unitPrice}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x) =>
                          x.id === ln.id ? { ...x, unitPrice: e.target.value } : x
                        )
                      )
                    }
                    className={`${inputClass} text-right font-mono`}
                  />
                </div>
                <div className="col-span-3 sm:col-span-2 text-right font-mono text-xs font-bold text-[#0B1336] tabular-nums">
                  {formatGhs(parsedLines[idx]?.lineTotal ?? 0)}
                </div>
                <div className="col-span-1 text-right">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove line"
                      onClick={() =>
                        setLines((prev) => prev.filter((x) => x.id !== ln.id))
                      }
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Tax Breakdown Preview */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Billing Notes">
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contract clause or work order completion notes…"
              className={inputClass}
            />
          </Field>

          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Net Subtotal</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatGhs(taxSummary.subtotal)}
              </span>
            </div>
            {taxSummary.lines.map((t) => (
              <div key={t.code} className="flex justify-between text-slate-600">
                <span>{t.label}</span>
                <span className="font-mono tabular-nums">{formatGhs(t.taxAmount)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm">
              <span className="font-bold text-[#0B1336]">Total Invoice Amount</span>
              <span className="font-mono font-bold text-[#FF5B00] tabular-nums">
                {formatGhs(taxSummary.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

/* ================================================================== */
/* 3. Record Payment Modal (Incoming AR or Outgoing AP)               */
/* ================================================================== */

export const RecordPaymentModal: React.FC<{
  open: boolean;
  onClose: () => void;
  dataset: FinanceDataset;
  initialDirection: 'INCOMING' | 'OUTGOING';
  preselectedInvoiceId?: string;
  preselectedSupplierInvoiceId?: string;
  onSavePayment: (payload: {
    direction: 'INCOMING' | 'OUTGOING';
    targetDocId: string;
    accountId: string;
    amount: number;
    method: PaymentMethod;
    referenceNumber: string;
    paymentDate: string;
    notes?: string;
  }) => void;
}> = ({
  open,
  onClose,
  dataset,
  initialDirection,
  preselectedInvoiceId,
  preselectedSupplierInvoiceId,
  onSavePayment,
}) => {
  const [direction, setDirection] = useState<'INCOMING' | 'OUTGOING'>(initialDirection);
  const [targetDocId, setTargetDocId] = useState('');
  const [accountId, setAccountId] = useState(dataset.cashAccounts[0]?.id ?? '');
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(FINANCE_REFERENCE_DATE);
  const [notes, setNotes] = useState('');

  const openCustomerInvoices = dataset.customerInvoices.filter(
    (i) =>
      ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status) &&
      toPesewas(i.balanceDue) > 0
  );
  const payableSupplierInvoices = dataset.supplierInvoices.filter(
    (s) =>
      s.status !== 'PAID' &&
      s.threeWayMatch === 'MATCHED' &&
      toPesewas(s.balanceDue) > 0
  );

  useEffect(() => {
    if (!open) return;
    setDirection(initialDirection);
    if (initialDirection === 'INCOMING') {
      const target =
        openCustomerInvoices.find((i) => i.id === preselectedInvoiceId) ??
        openCustomerInvoices[0];
      if (target) {
        setTargetDocId(target.id);
        setAmountInput(String(target.balanceDue));
      } else {
        setTargetDocId('');
        setAmountInput('');
      }
    } else {
      const target =
        payableSupplierInvoices.find((s) => s.id === preselectedSupplierInvoiceId) ??
        payableSupplierInvoices[0];
      if (target) {
        setTargetDocId(target.id);
        setAmountInput(String(target.balanceDue));
      } else {
        setTargetDocId('');
        setAmountInput('');
      }
    }
    setReferenceNumber(`TXN-${Math.floor(100000 + Math.random() * 899999)}`);
  }, [
    open,
    initialDirection,
    preselectedInvoiceId,
    preselectedSupplierInvoiceId,
  ]);

  const activeDocBalance =
    direction === 'INCOMING'
      ? openCustomerInvoices.find((i) => i.id === targetDocId)?.balanceDue ?? 0
      : payableSupplierInvoices.find((s) => s.id === targetDocId)?.balanceDue ?? 0;

  const parsedAmount = roundMoney(Number(amountInput) || 0);
  const isOverpayment =
    toPesewas(parsedAmount) > toPesewas(activeDocBalance) && activeDocBalance > 0;
  const isValid =
    Boolean(targetDocId) &&
    Boolean(accountId) &&
    toPesewas(parsedAmount) > 0 &&
    !isOverpayment &&
    referenceNumber.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    onSavePayment({
      direction,
      targetDocId,
      accountId,
      amount: parsedAmount,
      method,
      referenceNumber: referenceNumber.trim(),
      paymentDate,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        direction === 'INCOMING'
          ? 'Record Customer Remittance'
          : 'Initiate Supplier Disbursement'
      }
      subtitle={
        direction === 'OUTGOING'
          ? 'Outgoing supplier payments enter Maker-Checker queue for independent dual-control release.'
          : 'Allocates payment directly against customer invoice balance.'
      }
      size="md"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            type="submit"
            form="record-payment-form"
            disabled={!isValid}
          >
            {direction === 'INCOMING' ? 'Post Receipt' : 'Submit for Checker Release'}
          </ModalButton>
        </>
      }
    >
      <form id="record-payment-form" onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-2">
          {(['INCOMING', 'OUTGOING'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => {
                setDirection(dir);
                const list =
                  dir === 'INCOMING' ? openCustomerInvoices : payableSupplierInvoices;
                setTargetDocId(list[0]?.id ?? '');
                setAmountInput(list[0] ? String(list[0].balanceDue) : '');
              }}
              className={`flex-1 rounded-lg border py-2 text-xs font-semibold ${
                direction === dir
                  ? 'border-[#0B1336] bg-[#0B1336] text-white'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {dir === 'INCOMING' ? 'Incoming Collection (AR)' : 'Outgoing Disbursement (AP)'}
            </button>
          ))}
        </div>

        <Field
          label={direction === 'INCOMING' ? 'Customer Invoice' : 'Matched Supplier Bill'}
          required
        >
          <select
            value={targetDocId}
            onChange={(e) => {
              const id = e.target.value;
              setTargetDocId(id);
              const doc =
                direction === 'INCOMING'
                  ? openCustomerInvoices.find((i) => i.id === id)
                  : payableSupplierInvoices.find((s) => s.id === id);
              if (doc) setAmountInput(String(doc.balanceDue));
            }}
            className={inputClass}
          >
            {direction === 'INCOMING'
              ? openCustomerInvoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {(i.invoiceNumber ?? i.draftReference)} — {i.customerName} (Due{' '}
                    {formatGhs(i.balanceDue)})
                  </option>
                ))
              : payableSupplierInvoices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.supplierInvoiceNumber} — {s.vendorName} (Due{' '}
                    {formatGhs(s.balanceDue)})
                  </option>
                ))}
          </select>
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Settlement Account" required>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className={inputClass}
            >
              {dataset.cashAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatGhs(a.currentBalance)})
                </option>
              ))}
            </select>
          </Field>

          <Field
            label={`Amount (GHS) — Max ${formatGhs(activeDocBalance)}`}
            required
          >
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className={`${inputClass} font-mono font-bold`}
            />
          </Field>
        </div>

        {isOverpayment && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
            Payment amount cannot exceed remaining document balance ({formatGhs(activeDocBalance)}).
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Payment Method" required>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className={inputClass}
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="MOBILE_MONEY">Mobile Money</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CASH">Cash</option>
            </select>
          </Field>
          <Field label="Reference / MoMo ID" required>
            <input
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Payment Date" required>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Remittance Notes">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional bank narration or receipt memo"
            className={inputClass}
          />
        </Field>
      </form>
    </Modal>
  );
};

/* ================================================================== */
/* 4. Issue Credit Note Modal                                         */
/* ================================================================== */

export const IssueCreditNoteModal: React.FC<{
  invoice: CustomerInvoice | null;
  onClose: () => void;
  onIssueCreditNote: (invoice: CustomerInvoice, totalAmount: number, reason: string) => void;
}> = ({ invoice, onClose, onIssueCreditNote }) => {
  const [amountInput, setAmountInput] = useState('');
  const [reason, setReason] = useState('');

  const maxCreditable = invoice
    ? Math.max(
        0,
        subMoney(invoice.totalAmount, addMoney(invoice.paidAmount, invoice.creditedAmount))
      )
    : 0;

  useEffect(() => {
    if (invoice) {
      setAmountInput(String(Math.min(maxCreditable, roundMoney(maxCreditable * 0.2))));
      setReason('Service SLA adjustment / billing correction');
    }
  }, [invoice, maxCreditable]);

  if (!invoice) return null;

  const parsed = roundMoney(Number(amountInput) || 0);
  const valid =
    toPesewas(parsed) > 0 &&
    toPesewas(parsed) <= toPesewas(maxCreditable) &&
    reason.trim().length > 3;

  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title="Issue Credit Note"
      subtitle={`Against ${invoice.invoiceNumber ?? invoice.draftReference} — ${invoice.customerName}`}
      size="sm"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={!valid}
            onClick={() => {
              onIssueCreditNote(invoice, parsed, reason.trim());
              onClose();
            }}
          >
            Issue Credit Note
          </ModalButton>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={`Credit Amount (Incl. Tax, Max ${formatGhs(maxCreditable)})`} required>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className={`${inputClass} font-mono font-bold`}
          />
        </Field>
        <Field label="Reason for Credit Note" required>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>
    </Modal>
  );
};

/* ================================================================== */
/* 5. Supplier Invoice Drawer & Create Supplier Bill Modal            */
/* ================================================================== */

export const SupplierInvoiceDrawer: React.FC<{
  supplierInvoice: SupplierInvoice | null;
  onClose: () => void;
  onResolveMatch: (inv: SupplierInvoice) => void;
  onQueuePayment: (inv: SupplierInvoice) => void;
}> = ({ supplierInvoice, onClose, onResolveMatch, onQueuePayment }) => {
  if (!supplierInvoice) return null;

  return (
    <Drawer
      open={Boolean(supplierInvoice)}
      onClose={onClose}
      title={supplierInvoice.supplierInvoiceNumber}
      subtitle={`${supplierInvoice.vendorName} · PO ${supplierInvoice.poNumber}`}
      width="lg"
      footer={
        <div className="flex w-full justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
          <div className="flex gap-2">
            {supplierInvoice.threeWayMatch !== 'MATCHED' && (
              <button
                type="button"
                onClick={() => {
                  onResolveMatch(supplierInvoice);
                  onClose();
                }}
                className="rounded-lg border border-emerald-600 bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Verify & Mark 3-Way Matched
              </button>
            )}
            {supplierInvoice.threeWayMatch === 'MATCHED' &&
              supplierInvoice.status !== 'PAID' &&
              toPesewas(supplierInvoice.balanceDue) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onQueuePayment(supplierInvoice);
                    onClose();
                  }}
                  className="rounded-lg bg-[#FF5B00] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#E65200]"
                >
                  Initiate Disbursement
                </button>
              )}
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              3-Way Match Verification
            </p>
            <div className="mt-1 flex items-center gap-2">
              <FinanceStatusBadge status={supplierInvoice.threeWayMatch} />
              <FinanceStatusBadge status={supplierInvoice.status} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400">Payable Balance</p>
            <p className="font-mono text-lg font-bold text-[#0B1336] tabular-nums">
              {formatGhs(supplierInvoice.balanceDue)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-[10px] text-slate-400">Purchase Order</p>
            <p className="mt-0.5 font-mono font-bold text-[#0B1336]">
              {supplierInvoice.poNumber}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-[10px] text-slate-400">Goods Received Note (GRN)</p>
            <p className="mt-0.5 font-mono font-bold text-[#0B1336]">
              {supplierInvoice.grnNumber ?? 'Pending GRN Receipt'}
            </p>
          </div>
        </div>

        {supplierInvoice.discrepancies.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="flex items-center gap-2 font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span>PO vs GRN vs Invoice Discrepancies</span>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] text-amber-900">
              {supplierInvoice.discrepancies.map((d, idx) => (
                <li key={idx}>{d}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div className="flex justify-between">
            <span className="text-slate-600">Net Invoice Amount</span>
            <span className="font-mono font-semibold tabular-nums">
              {formatGhs(supplierInvoice.subtotal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Input Tax (VAT/NHIL/GETFund)</span>
            <span className="font-mono tabular-nums">
              {formatGhs(supplierInvoice.taxAmount)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#0B1336]">
            <span>Gross Supplier Liability</span>
            <span className="font-mono tabular-nums">
              {formatGhs(supplierInvoice.totalAmount)}
            </span>
          </div>
        </div>
      </div>
    </Drawer>
  );
};

export const CreateSupplierInvoiceModal: React.FC<{
  open: boolean;
  onClose: () => void;
  dataset: FinanceDataset;
  taxConfig: TaxConfig;
  onSaveSupplierBill: (payload: {
    vendorId: string;
    supplierInvoiceNumber: string;
    poNumber: string;
    grnNumber: string;
    subtotal: number;
    dueDate: string;
  }) => void;
}> = ({ open, onClose, dataset, taxConfig, onSaveSupplierBill }) => {
  const [vendorId, setVendorId] = useState(dataset.vendors[0]?.id ?? '');
  const [billNumber, setBillNumber] = useState('SUP-INV-2026-091');
  const [poNumber, setPoNumber] = useState('PO-2026-0118');
  const [grnNumber, setGrnNumber] = useState('GRN-2026-0099');
  const [subtotalInput, setSubtotalInput] = useState('12500');
  const [dueDate, setDueDate] = useState('2026-12-20');

  const calc = calculateConfiguredTax(Number(subtotalInput) || 0, taxConfig);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Supplier Invoice (3-Way Match)"
      subtitle="Mirrors /api/procurement/invoices GRN + PO verification workflow"
      size="md"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={!vendorId || calc.totalAmount <= 0}
            onClick={() => {
              onSaveSupplierBill({
                vendorId,
                supplierInvoiceNumber: billNumber.trim() || 'SUP-INV-NEW',
                poNumber: poNumber.trim() || 'PO-NEW',
                grnNumber: grnNumber.trim(),
                subtotal: calc.subtotal,
                dueDate,
              });
              onClose();
            }}
          >
            Log & Run 3-Way Match
          </ModalButton>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Vendor / Contractor" required>
          <select
            value={vendorId}
            onChange={(e) => setVendorId(e.target.value)}
            className={inputClass}
          >
            {dataset.vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registeredName} ({v.code})
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Supplier Bill #" required>
            <input
              type="text"
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Purchase Order #" required>
            <input
              type="text"
              value={poNumber}
              onChange={(e) => setPoNumber(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="GRN # (Optional)">
            <input
              type="text"
              value={grnNumber}
              onChange={(e) => setGrnNumber(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Net Subtotal (GHS)" required>
            <input
              type="number"
              min="1"
              value={subtotalInput}
              onChange={(e) => setSubtotalInput(e.target.value)}
              className={`${inputClass} font-mono font-bold`}
            />
          </Field>
          <Field label="Payment Due Date" required>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
          <div className="flex justify-between">
            <span>Calculated Input Tax:</span>
            <span className="font-mono font-semibold">{formatGhs(calc.totalTax)}</span>
          </div>
          <div className="mt-1 flex justify-between font-bold text-[#0B1336]">
            <span>Gross Payable:</span>
            <span className="font-mono">{formatGhs(calc.totalAmount)}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

/* ================================================================== */
/* 6. Expense Detail Drawer & Submit Expense Modal                    */
/* ================================================================== */

export const ExpenseDrawer: React.FC<{
  expense: ExpenseRecord | null;
  activeActor: FinanceActor;
  onClose: () => void;
  onApproveExpense: (exp: ExpenseRecord) => void;
  onRejectExpense: (exp: ExpenseRecord) => void;
}> = ({ expense, activeActor, onClose, onApproveExpense, onRejectExpense }) => {
  if (!expense) return null;

  const isPending = expense.status === 'PENDING_APPROVAL';
  const check = validateMakerCheckerApproval(
    activeActor,
    expense.submittedByUserId,
    expense.totalAmount
  );

  return (
    <Drawer
      open={Boolean(expense)}
      onClose={onClose}
      title={expense.expenseNumber}
      subtitle={`${expense.category} · ${expense.branchName}`}
      width="lg"
      footer={
        <div className="flex w-full justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
          {isPending && (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!activeActor.canApprove || activeActor.id === expense.submittedByUserId}
                onClick={() => onRejectExpense(expense)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-45"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
              <button
                type="button"
                disabled={!check.allowed}
                onClick={() => onApproveExpense(expense)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B1336] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#080E29] disabled:bg-slate-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Expense
              </button>
            </div>
          )}
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div>
            <FinanceStatusBadge status={expense.status} />
            <p className="mt-1.5 font-semibold text-[#0F172A]">{expense.description}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400">Total Claim</p>
            <p className="font-mono text-lg font-bold text-[#0B1336] tabular-nums">
              {formatGhs(expense.totalAmount)}
            </p>
          </div>
        </div>

        {isPending && !check.allowed && check.reason && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[11px]">{check.reason}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Department</p>
            <p className="font-semibold text-[#0F172A]">{expense.departmentName}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Linked Work Order</p>
            <p className="font-mono font-semibold text-[#FF5B00]">
              {expense.workOrderNumber ?? 'General OpEx'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Submitted By</p>
            <p className="font-semibold text-[#0F172A]">{expense.submittedByName}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-[10px] text-slate-400">Approved By</p>
            <p className="font-semibold text-[#0F172A]">
              {expense.approvedByName ?? 'Pending Checker'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3">
          <h4 className="mb-2 flex items-center gap-1.5 font-bold text-[#0B1336]">
            <Paperclip className="h-3.5 w-3.5" />
            Supporting Documents ({expense.documents.length})
          </h4>
          {expense.documents.length === 0 ? (
            <p className="text-slate-500">No supporting documents attached.</p>
          ) : (
            <div className="space-y-1.5">
              {expense.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-[#0B1336]" />
                    <span className="font-medium text-slate-800">{doc.fileName}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    {doc.fileType} · {doc.sizeLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
};

export const CreateExpenseModal: React.FC<{
  open: boolean;
  onClose: () => void;
  dataset: FinanceDataset;
  taxConfig: TaxConfig;
  activeActor: FinanceActor;
  onSubmitExpense: (payload: {
    category: ExpenseCategory;
    description: string;
    branchId: string;
    departmentId: string;
    workOrderNumber?: string;
    vendorName?: string;
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    documentName: string;
  }) => void;
}> = ({ open, onClose, dataset, taxConfig, activeActor, onSubmitExpense }) => {
  const [category, setCategory] = useState<ExpenseCategory>('Spare Parts');
  const [description, setDescription] = useState('');
  const [branchId, setBranchId] = useState(
    dataset.branches.find((b) => b.id !== 'ALL')?.id ?? 'br-1'
  );
  const [departmentId, setDepartmentId] = useState(dataset.departments[0]?.id ?? 'dp-1');
  const [workOrderNumber, setWorkOrderNumber] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [subtotalInput, setSubtotalInput] = useState('1800');
  const [taxable, setTaxable] = useState(true);
  const [documentName, setDocumentName] = useState('receipt_scan_nov2026.pdf');

  const baseAmt = Math.max(0, roundMoney(Number(subtotalInput) || 0));
  const taxCalc = taxable
    ? calculateConfiguredTax(baseAmt, taxConfig)
    : { subtotal: baseAmt, totalTax: 0, totalAmount: baseAmt };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submit Expense Claim"
      subtitle={`Submitted by ${activeActor.name} · Enters Maker-Checker approval queue`}
      size="md"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={!description.trim() || taxCalc.totalAmount <= 0}
            onClick={() => {
              onSubmitExpense({
                category,
                description: description.trim(),
                branchId,
                departmentId,
                workOrderNumber: workOrderNumber.trim() || undefined,
                vendorName: vendorName.trim() || undefined,
                subtotal: taxCalc.subtotal,
                taxAmount: taxCalc.totalTax,
                totalAmount: taxCalc.totalAmount,
                documentName: documentName.trim() || 'supporting_voucher.pdf',
              });
              setDescription('');
              onClose();
            }}
          >
            Submit Expense for Approval
          </ModalButton>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Expense Category" required>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={inputClass}
            >
              <option value="Spare Parts">Spare Parts</option>
              <option value="Technician Labour">Technician Labour</option>
              <option value="Contractor Services">Contractor Services</option>
              <option value="Fuel & Transport">Fuel & Transport</option>
              <option value="Utilities & Power">Utilities & Power</option>
              <option value="Calibration & Tools">Calibration & Tools</option>
            </select>
          </Field>
          <Field label="Branch" required>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className={inputClass}
            >
              {dataset.branches
                .filter((b) => b.id !== 'ALL')
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </Field>
        </div>

        <Field label="Expense Description" required>
          <input
            type="text"
            placeholder="e.g. Emergency condenser fan assembly replacement"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Department" required>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className={inputClass}
            >
              {dataset.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Work Order #">
            <input
              type="text"
              placeholder="WO-2026-0419"
              value={workOrderNumber}
              onChange={(e) => setWorkOrderNumber(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Payee / Vendor">
            <input
              type="text"
              placeholder="Vendor name"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Net Expense Amount (GHS)" required>
            <input
              type="number"
              min="1"
              step="0.01"
              value={subtotalInput}
              onChange={(e) => setSubtotalInput(e.target.value)}
              className={`${inputClass} font-mono font-bold`}
            />
          </Field>
          <Field label="Supporting Receipt / Voucher">
            <input
              type="text"
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={taxable}
            onChange={(e) => setTaxable(e.target.checked)}
            className="h-4 w-4 rounded accent-[#FF5B00]"
          />
          Apply configured statutory tax ({formatGhs(taxCalc.totalTax)} · Total{' '}
          <strong className="font-mono">{formatGhs(taxCalc.totalAmount)}</strong>)
        </label>
      </div>
    </Modal>
  );
};

/* ================================================================== */
/* 7. Budget Modal + Rejection Reason Modal                           */
/* ================================================================== */

export const BudgetModal: React.FC<{
  open: boolean;
  editingBudget: BudgetRecord | null;
  onClose: () => void;
  dataset: FinanceDataset;
  onSaveBudget: (payload: {
    id?: string;
    periodType: 'MONTHLY' | 'ANNUAL';
    periodLabel: string;
    branchId: string;
    departmentId: string;
    category: string;
    allocatedAmount: number;
    committedAmount: number;
  }) => void;
}> = ({ open, editingBudget, onClose, dataset, onSaveBudget }) => {
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [periodLabel, setPeriodLabel] = useState('Nov 2026');
  const [branchId, setBranchId] = useState('br-1');
  const [departmentId, setDepartmentId] = useState('dp-1');
  const [category, setCategory] = useState('Preventive Maintenance & Spares');
  const [allocatedInput, setAllocatedInput] = useState('45000');
  const [committedInput, setCommittedInput] = useState('5000');

  useEffect(() => {
    if (editingBudget) {
      setPeriodType(editingBudget.periodType);
      setPeriodLabel(editingBudget.periodLabel);
      setBranchId(editingBudget.branchId);
      setDepartmentId(editingBudget.departmentId);
      setCategory(editingBudget.category);
      setAllocatedInput(String(editingBudget.allocatedAmount));
      setCommittedInput(String(editingBudget.committedAmount));
    } else {
      setPeriodType('MONTHLY');
      setPeriodLabel('Nov 2026');
      setAllocatedInput('45000');
      setCommittedInput('5000');
    }
  }, [editingBudget, open]);

  const alloc = Math.max(0, roundMoney(Number(allocatedInput) || 0));
  const comm = Math.max(0, roundMoney(Number(committedInput) || 0));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBudget ? `Adjust Budget ${editingBudget.budgetCode}` : 'Create Budget Allocation'}
      subtitle="Requires backend Budget Prisma persistence when integrated by Kiro"
      size="md"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={alloc <= 0}
            onClick={() => {
              onSaveBudget({
                id: editingBudget?.id,
                periodType,
                periodLabel,
                branchId,
                departmentId,
                category,
                allocatedAmount: alloc,
                committedAmount: comm,
              });
              onClose();
            }}
          >
            {editingBudget ? 'Update Allocation' : 'Create Budget'}
          </ModalButton>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Period Type">
            <select
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as 'MONTHLY' | 'ANNUAL')}
              className={inputClass}
            >
              <option value="MONTHLY">Monthly</option>
              <option value="ANNUAL">Annual</option>
            </select>
          </Field>
          <Field label="Period Label">
            <input
              type="text"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Branch">
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className={inputClass}
            >
              {dataset.branches
                .filter((b) => b.id !== 'ALL')
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Department">
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className={inputClass}
            >
              {dataset.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Cost Category">
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Allocated Ceiling (GHS)" required>
            <input
              type="number"
              min="1"
              value={allocatedInput}
              onChange={(e) => setAllocatedInput(e.target.value)}
              className={`${inputClass} font-mono font-bold`}
            />
          </Field>
          <Field label="Committed / Open POs (GHS)">
            <input
              type="number"
              min="0"
              value={committedInput}
              onChange={(e) => setCommittedInput(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
        </div>
      </div>
    </Modal>
  );
};

export const RejectApprovalModal: React.FC<{
  item: ApprovalQueueItem | null;
  onClose: () => void;
  onConfirmReject: (item: ApprovalQueueItem, reason: string) => void;
}> = ({ item, onClose, onConfirmReject }) => {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (item) setReason('');
  }, [item]);

  if (!item) return null;

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title={`Reject ${item.referenceNumber}`}
      subtitle={`Mandatory audit reason required for ${item.title}`}
      size="sm"
      footer={
        <>
          <ModalButton variant="secondary" onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton
            variant="primary"
            disabled={reason.trim().length < 5}
            onClick={() => {
              onConfirmReject(item, reason.trim());
              onClose();
            }}
          >
            Confirm Rejection
          </ModalButton>
        </>
      }
    >
      <Field label="Rejection Reason (Audit Trail)" required>
        <textarea
          rows={3}
          placeholder="Specify missing PO reference, variance, or receipt discrepancy…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={inputClass}
        />
      </Field>
    </Modal>
  );
};

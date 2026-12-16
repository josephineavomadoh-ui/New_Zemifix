import React, { useCallback, useEffect, useMemo, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Info, X } from 'lucide-react';
import { DashboardSubNavProvider } from '@/src/lib/dashboard-subnav-context';
import { AccountsPayableView } from './AccountsPayableView';
import { AccountsReceivableView } from './AccountsReceivableView';
import { QuotationsView } from './QuotationsView';
import {
  DEMO_FINANCE_DATASET,
  createDemoFinanceAdapter,
  createZemifixApiAdapter,
  type FinanceDataAdapter,
} from './adapters/financeAdapter';
import { ApprovalsView } from './ApprovalsView';
import { BudgetsView } from './BudgetsView';
import { ExpensesView } from './ExpensesView';
import {
  FINANCE_REFERENCE_DATE,
  buildApprovalQueue,
  computeFinanceKpis,
  filterByRealm,
  getBudgetRealm,
  getCreditNoteRealm,
  getExpenseRealm,
  getInvoiceRealm,
  getPaymentRealm,
  getQuoteRealm,
  getRechargeRealm,
  getSupplierInvoiceRealm,
  validateMakerCheckerApproval,
} from './financeAnalytics';
import {
  BudgetModal,
  CreateExpenseModal,
  CreateInvoiceModal,
  CreateSupplierInvoiceModal,
  CustomerInvoiceDrawer,
  ExpenseDrawer,
  IssueCreditNoteModal,
  RecordPaymentModal,
  RejectApprovalModal,
  SupplierInvoiceDrawer,
} from './FinanceModalsAndDrawers';
import { FinanceShell } from './FinanceShell';
import { addMoney, formatGhs, roundMoney, subMoney, toPesewas } from './money';
import { OverviewView } from './OverviewView';
import { PaymentsCashView } from './PaymentsCashView';
import { ReportsView } from './ReportsView';
import {
  DemoDisclosureRibbon,
  FinanceErrorState,
  FinanceLoadingSkeleton,
} from './shared/FinanceUi';
import { TaxComplianceView } from './TaxComplianceView';
import { calculateConfiguredTax } from './taxEngine';
import type {
  ApprovalQueueItem,
  BudgetRecord,
  CustomerInvoice,
  DatePeriodId,
  ExpenseRecord,
  FinanceDataset,
  FinanceRealmId,
  FinanceWorkspaceId,
  SupplierInvoice,
  TaxConfig,
} from './types';

export interface FinanceDashboardAppProps {
  adapter?: FinanceDataAdapter;
  /** Data source mode. Defaults to 'zemifix_live' when mounted inside authenticated ZemiFix. */
  mode?: 'demonstration' | 'zemifix_live';
  initialWorkspace?: FinanceWorkspaceId;
}

function FinanceWorkspaceSync({ onWorkspaceChange }: { onWorkspaceChange: (id: FinanceWorkspaceId) => void }) {
  const searchParams = useSearchParams();
  const paramWorkspace = searchParams?.get('workspace') as FinanceWorkspaceId | null;

  useEffect(() => {
    if (paramWorkspace) {
      onWorkspaceChange(paramWorkspace);
    }
  }, [paramWorkspace, onWorkspaceChange]);

  return null;
}

export const FinanceDashboardApp: React.FC<FinanceDashboardAppProps> = ({
  adapter,
  mode = 'zemifix_live',
  initialWorkspace = 'overview',
}) => {
  const [dataset, setDataset] = useState<FinanceDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeWorkspace, setActiveWorkspace] =
    useState<FinanceWorkspaceId>(initialWorkspace);

  const handleSelectWorkspace = useCallback((id: FinanceWorkspaceId) => {
    setActiveWorkspace(id);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('workspace', id);
      window.history.pushState({}, '', url.toString());
    }
  }, []);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL');
  const [period, setPeriod] = useState<DatePeriodId>('MTD_NOV_2026');
  const [activeActorId, setActiveActorId] = useState<string>('usr-checker-abena');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [realmFilter, setRealmFilter] = useState<FinanceRealmId>('ALL');
  const [toast, setToast] = useState<{ tone: 'success' | 'info'; message: string } | null>(
    null
  );

  const effectiveDataset: FinanceDataset = useMemo(() => {
    if (!dataset) return DEMO_FINANCE_DATASET;
    if (realmFilter === 'ALL') return dataset;

    return {
      ...dataset,
      customerInvoices: filterByRealm(dataset.customerInvoices, realmFilter, getInvoiceRealm),
      quotes: filterByRealm(dataset.quotes, realmFilter, getQuoteRealm),
      creditNotes: filterByRealm(dataset.creditNotes, realmFilter, getCreditNoteRealm),
      payments: filterByRealm(dataset.payments, realmFilter, getPaymentRealm),
      internalRecharges: filterByRealm(dataset.internalRecharges, realmFilter, getRechargeRealm),
      supplierInvoices: filterByRealm(dataset.supplierInvoices, realmFilter, getSupplierInvoiceRealm),
      expenses: filterByRealm(dataset.expenses, realmFilter, getExpenseRealm),
      budgets: filterByRealm(dataset.budgets, realmFilter, getBudgetRealm),
    };
  }, [dataset, realmFilter]);

  // Interactive drawers & modals
  const [inspectedInvoiceId, setInspectedInvoiceId] = useState<string | null>(null);
  const [inspectedSupplierId, setInspectedSupplierId] = useState<string | null>(null);
  const [inspectedExpenseId, setInspectedExpenseId] = useState<string | null>(null);

  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false);
  const [createExpenseOpen, setCreateExpenseOpen] = useState(false);
  const [createSupplierBillOpen, setCreateSupplierBillOpen] = useState(false);
  const [paymentModalState, setPaymentModalState] = useState<{
    open: boolean;
    direction: 'INCOMING' | 'OUTGOING';
    invoiceId?: string;
    supplierInvoiceId?: string;
  }>({ open: false, direction: 'INCOMING' });
  const [creditNoteTarget, setCreditNoteTarget] = useState<CustomerInvoice | null>(null);
  const [budgetModalState, setBudgetModalState] = useState<{
    open: boolean;
    editing: BudgetRecord | null;
  }>({ open: false, editing: null });
  const [rejectTarget, setRejectTarget] = useState<ApprovalQueueItem | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'info' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const activeAdapter: FinanceDataAdapter =
        adapter ??
        (mode === 'zemifix_live'
          ? createZemifixApiAdapter({ fallbackToDemoOnUnauthorized: true })
          : createDemoFinanceAdapter());
      const loaded = await activeAdapter.loadDataset();
      setDataset(loaded);
      if (loaded.actors[0]) setActiveActorId(loaded.actors[0].id);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unexpected error loading finance dataset.'
      );
    } finally {
      setLoading(false);
    }
  }, [adapter, mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="bg-[#F8FAFC] p-4 sm:p-6">
        <FinanceLoadingSkeleton />
      </div>
    );
  }

  if (loadError || !dataset) {
    return (
      <div className="flex items-center justify-center bg-[#F8FAFC] p-6">
        <FinanceErrorState
          message={loadError ?? 'Dataset unavailable.'}
          onRetry={() => void loadData()}
        />
      </div>
    );
  }

  const activeActor =
    dataset.actors.find((a) => a.id === activeActorId) ?? dataset.actors[0];
  const kpis = computeFinanceKpis(dataset, selectedBranchId, FINANCE_REFERENCE_DATE);
  const pendingCount = buildApprovalQueue(dataset, selectedBranchId).length;

  const inspectedInvoice =
    dataset.customerInvoices.find((i) => i.id === inspectedInvoiceId) ?? null;
  const inspectedSupplier =
    dataset.supplierInvoices.find((s) => s.id === inspectedSupplierId) ?? null;
  const inspectedExpense =
    dataset.expenses.find((e) => e.id === inspectedExpenseId) ?? null;

  /* ---------------------------------------------------------------- */
  /* Domain Mutation Handlers                                         */
  /* ---------------------------------------------------------------- */

  const handleUpdateTaxConfig = (next: TaxConfig) => {
    setDataset((prev) => (prev ? { ...prev, taxConfig: next } : prev));
  };

  const handleCreateInvoice: React.ComponentProps<
    typeof CreateInvoiceModal
  >['onCreateInvoice'] = (payload) => {
    const customer = dataset.customers.find((c) => c.id === payload.customerId);
    if (!customer) return;

    const subtotal = roundMoney(
      payload.lines.reduce((s, l) => addMoney(s, l.lineTotal), 0)
    );
    const tax = calculateConfiguredTax(subtotal, dataset.taxConfig);
    const vatLine = tax.lines.find((l) => l.code === 'VAT')?.taxAmount ?? 0;
    const nhilLine = tax.lines.find((l) => l.code === 'NHIL')?.taxAmount ?? 0;
    const getFundLine = tax.lines.find((l) => l.code === 'GETFUND')?.taxAmount ?? 0;
    const otherTax = subMoney(
      tax.totalTax,
      addMoney(addMoney(vatLine, nhilLine), getFundLine)
    );

    const nextSeq = dataset.customerInvoices.length + 25;
    const newInv: CustomerInvoice = {
      id: `inv-${Date.now()}`,
      draftReference: `DRAFT-2026-${String(nextSeq).padStart(4, '0')}`,
      invoiceNumber: null,
      invoiceType: payload.invoiceType,
      customerId: customer.id,
      customerName: customer.name,
      branchId: customer.branchId,
      branchName: customer.branchName,
      workOrderNumber: payload.workOrderNumber,
      contractRef: customer.contractRef,
      issueDate: FINANCE_REFERENCE_DATE,
      dueDate: payload.dueDate,
      taxScheme: dataset.taxConfig.scheme,
      subtotal: tax.subtotal,
      vatAmount: vatLine,
      nhilAmount: nhilLine,
      getFundAmount: getFundLine,
      otherTaxAmount: Math.max(0, otherTax),
      totalAmount: tax.totalAmount,
      paidAmount: 0,
      creditedAmount: 0,
      balanceDue: tax.totalAmount,
      status: payload.submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT',
      createdByUserId: activeActor.id,
      createdByName: activeActor.name,
      lines: payload.lines.map((l, idx) => ({
        id: `ln-${Date.now()}-${idx}`,
        workOrderNumber: payload.workOrderNumber,
        ...l,
      })),
      notes: payload.notes,
    };

    setDataset((prev) =>
      prev
        ? { ...prev, customerInvoices: [newInv, ...prev.customerInvoices] }
        : prev
    );
    showToast(
      `${newInv.draftReference} saved (${newInv.status.replace(/_/g, ' ')}) for ${formatGhs(
        newInv.totalAmount
      )}.`
    );
  };

  const handleSubmitInvoiceForApproval = (inv: CustomerInvoice) => {
    setDataset((prev) =>
      prev
        ? {
            ...prev,
            customerInvoices: prev.customerInvoices.map((i) =>
              i.id === inv.id ? { ...i, status: 'PENDING_APPROVAL' } : i
            ),
          }
        : prev
    );
    showToast(`${inv.draftReference} submitted to Maker-Checker queue.`);
  };

  const allocateNextInvoiceNumber = (invoices: CustomerInvoice[]): string => {
    const existingSeqs = invoices
      .map((i) => i.invoiceNumber)
      .filter((n): n is string => Boolean(n))
      .map((n) => {
        const m = n.match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 0;
      });
    const maxSeq = existingSeqs.length > 0 ? Math.max(...existingSeqs) : 40;
    return `INV-2026-${String(maxSeq + 1).padStart(6, '0')}`;
  };

  const handleApproveInvoice = (inv: CustomerInvoice) => {
    const check = validateMakerCheckerApproval(
      activeActor,
      inv.createdByUserId,
      inv.totalAmount
    );
    if (!check.allowed) {
      showToast(check.reason ?? 'Maker-Checker blocked approval.', 'info');
      return;
    }
    setDataset((prev) => {
      if (!prev) return prev;
      const officialNumber = inv.invoiceNumber ?? allocateNextInvoiceNumber(prev.customerInvoices);
      return {
        ...prev,
        customerInvoices: prev.customerInvoices.map((i) =>
          i.id === inv.id
            ? {
                ...i,
                invoiceNumber: officialNumber,
                status: 'APPROVED',
                approvedByUserId: activeActor.id,
                approvedByName: activeActor.name,
              }
            : i
        ),
        approvalHistory: [
          {
            id: `ah-${Date.now()}`,
            entityType: 'INVOICE',
            referenceNumber: officialNumber,
            title: `${inv.customerName} — ${inv.draftReference}`,
            amount: inv.totalAmount,
            makerName: inv.createdByName,
            checkerName: activeActor.name,
            decision: 'APPROVED',
            decidedAt: new Date().toISOString(),
            branchName: inv.branchName,
          },
          ...prev.approvalHistory,
        ],
      };
    });
    showToast(`Approved ${inv.draftReference} and allocated gapless tax invoice number.`);
  };

  const handleMarkInvoiceSent = (inv: CustomerInvoice) => {
    setDataset((prev) =>
      prev
        ? {
            ...prev,
            customerInvoices: prev.customerInvoices.map((i) =>
              i.id === inv.id
                ? { ...i, status: 'SENT', sentAt: new Date().toISOString() }
                : i
            ),
          }
        : prev
    );
    showToast(`${inv.invoiceNumber ?? inv.draftReference} marked as Sent to customer.`);
  };

  const handleSavePayment: React.ComponentProps<
    typeof RecordPaymentModal
  >['onSavePayment'] = (payload) => {
    const account = dataset.cashAccounts.find((a) => a.id === payload.accountId);
    if (!account) return;

    if (payload.direction === 'INCOMING') {
      const inv = dataset.customerInvoices.find((i) => i.id === payload.targetDocId);
      if (!inv) return;

      const nextPaid = addMoney(inv.paidAmount, payload.amount);
      const nextBalance = Math.max(0, subMoney(inv.balanceDue, payload.amount));
      const nextStatus = toPesewas(nextBalance) === 0 ? 'PAID' : 'PARTIALLY_PAID';
      const pNum = `PAY-IN-2026-${String(dataset.payments.length + 120).padStart(4, '0')}`;

      setDataset((prev) =>
        prev
          ? {
              ...prev,
              customerInvoices: prev.customerInvoices.map((i) =>
                i.id === inv.id
                  ? {
                      ...i,
                      paidAmount: nextPaid,
                      balanceDue: nextBalance,
                      status: nextStatus,
                    }
                  : i
              ),
              cashAccounts: prev.cashAccounts.map((a) =>
                a.id === account.id
                  ? { ...a, currentBalance: addMoney(a.currentBalance, payload.amount) }
                  : a
              ),
              payments: [
                {
                  id: `pay-${Date.now()}`,
                  paymentNumber: pNum,
                  direction: 'INCOMING',
                  counterpartyId: inv.customerId,
                  counterpartyName: inv.customerName,
                  targetDocType: 'CUSTOMER_INVOICE',
                  targetDocId: inv.id,
                  targetDocNumber: inv.invoiceNumber ?? inv.draftReference,
                  accountId: account.id,
                  accountName: account.name,
                  branchId: inv.branchId,
                  branchName: inv.branchName,
                  paymentDate: payload.paymentDate,
                  method: payload.method,
                  referenceNumber: payload.referenceNumber,
                  amount: payload.amount,
                  allocatedAmount: payload.amount,
                  unallocatedAmount: 0,
                  status: 'CLEARED',
                  recordedByUserId: activeActor.id,
                  recordedByName: activeActor.name,
                  notes: payload.notes,
                },
                ...prev.payments,
              ],
            }
          : prev
      );
      showToast(
        `Posted ${formatGhs(payload.amount)} receipt (${pNum}) to ${inv.invoiceNumber ?? inv.draftReference}.`
      );
    } else {
      const sup = dataset.supplierInvoices.find((s) => s.id === payload.targetDocId);
      if (!sup) return;
      const pNum = `PAY-OUT-2026-${String(dataset.payments.length + 120).padStart(4, '0')}`;

      setDataset((prev) =>
        prev
          ? {
              ...prev,
              payments: [
                {
                  id: `pay-${Date.now()}`,
                  paymentNumber: pNum,
                  direction: 'OUTGOING',
                  counterpartyId: sup.vendorId,
                  counterpartyName: sup.vendorName,
                  targetDocType: 'SUPPLIER_INVOICE',
                  targetDocId: sup.id,
                  targetDocNumber: sup.supplierInvoiceNumber,
                  accountId: account.id,
                  accountName: account.name,
                  branchId: sup.branchId,
                  branchName: sup.branchName,
                  paymentDate: payload.paymentDate,
                  method: payload.method,
                  referenceNumber: payload.referenceNumber,
                  amount: payload.amount,
                  allocatedAmount: payload.amount,
                  unallocatedAmount: 0,
                  status: 'PENDING_APPROVAL',
                  recordedByUserId: activeActor.id,
                  recordedByName: activeActor.name,
                  notes: payload.notes,
                },
                ...prev.payments,
              ],
            }
          : prev
      );
      showToast(
        `Supplier payment ${pNum} (${formatGhs(payload.amount)}) queued for Maker-Checker release.`
      );
    }
  };

  const handleIssueCreditNote = (
    invoice: CustomerInvoice,
    totalAmount: number,
    reason: string
  ) => {
    const subtotal = roundMoney(totalAmount / 1.2);
    const totalTax = subMoney(totalAmount, subtotal);
    const cnNum = `CN-2026-${String(dataset.creditNotes.length + 10).padStart(4, '0')}`;

    setDataset((prev) =>
      prev
        ? {
            ...prev,
            customerInvoices: prev.customerInvoices.map((i) => {
              if (i.id !== invoice.id) return i;
              const nextCredited = addMoney(i.creditedAmount, totalAmount);
              const nextBalance = Math.max(0, subMoney(i.balanceDue, totalAmount));
              return {
                ...i,
                creditedAmount: nextCredited,
                balanceDue: nextBalance,
                status: toPesewas(nextBalance) === 0 ? 'PAID' : i.status,
              };
            }),
            creditNotes: [
              {
                id: `cn-${Date.now()}`,
                creditNoteNumber: cnNum,
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoiceNumber ?? invoice.draftReference,
                customerId: invoice.customerId,
                customerName: invoice.customerName,
                reason,
                subtotal,
                totalTax,
                totalAmount,
                status: 'ISSUED',
                issuedDate: FINANCE_REFERENCE_DATE,
                issuedByName: activeActor.name,
              },
              ...prev.creditNotes,
            ],
          }
        : prev
    );
    showToast(`Issued Credit Note ${cnNum} for ${formatGhs(totalAmount)}.`);
  };

  const handleResolveSupplierMatch = (sup: SupplierInvoice) => {
    setDataset((prev) =>
      prev
        ? {
            ...prev,
            supplierInvoices: prev.supplierInvoices.map((s) =>
              s.id === sup.id
                ? {
                    ...s,
                    threeWayMatch: 'MATCHED',
                    status: 'APPROVED_FOR_PAYMENT',
                    discrepancies: [],
                  }
                : s
            ),
          }
        : prev
    );
    showToast(`${sup.supplierInvoiceNumber} verified as 3-Way Matched.`);
  };

  const handleSaveSupplierBill: React.ComponentProps<
    typeof CreateSupplierInvoiceModal
  >['onSaveSupplierBill'] = (payload) => {
    const vendor = dataset.vendors.find((v) => v.id === payload.vendorId);
    if (!vendor) return;
    const calc = calculateConfiguredTax(payload.subtotal, dataset.taxConfig);
    const matched = Boolean(payload.grnNumber);

    const nextBill: SupplierInvoice = {
      id: `sup-${Date.now()}`,
      supplierInvoiceNumber: payload.supplierInvoiceNumber,
      vendorId: vendor.id,
      vendorName: vendor.registeredName,
      poNumber: payload.poNumber,
      grnNumber: payload.grnNumber || null,
      branchId: vendor.branchId,
      branchName: vendor.branchName,
      invoiceDate: FINANCE_REFERENCE_DATE,
      dueDate: payload.dueDate,
      subtotal: calc.subtotal,
      taxAmount: calc.totalTax,
      totalAmount: calc.totalAmount,
      paidAmount: 0,
      balanceDue: calc.totalAmount,
      status: matched ? 'MATCHED' : 'PENDING_MATCH',
      threeWayMatch: matched ? 'MATCHED' : 'UNMATCHED',
      discrepancies: matched ? [] : ['Awaiting Goods Received Note (GRN) confirmation.'],
      createdByUserId: activeActor.id,
      createdByName: activeActor.name,
    };

    setDataset((prev) =>
      prev
        ? { ...prev, supplierInvoices: [nextBill, ...prev.supplierInvoices] }
        : prev
    );
    showToast(`Logged supplier invoice ${nextBill.supplierInvoiceNumber}.`);
  };

  const handleSubmitExpense: React.ComponentProps<
    typeof CreateExpenseModal
  >['onSubmitExpense'] = (payload) => {
    const branch = dataset.branches.find((b) => b.id === payload.branchId);
    const dept = dataset.departments.find((d) => d.id === payload.departmentId);
    const expNum = `EXP-2026-${String(dataset.expenses.length + 140).padStart(4, '0')}`;

    const newExp: ExpenseRecord = {
      id: `exp-${Date.now()}`,
      expenseNumber: expNum,
      date: FINANCE_REFERENCE_DATE,
      category: payload.category,
      description: payload.description,
      workOrderNumber: payload.workOrderNumber,
      branchId: payload.branchId,
      branchName: branch?.name ?? 'Accra Head Office',
      departmentId: payload.departmentId,
      departmentName: dept?.name ?? 'Engineering & Maintenance',
      vendorName: payload.vendorName,
      subtotal: payload.subtotal,
      taxAmount: payload.taxAmount,
      totalAmount: payload.totalAmount,
      status: 'PENDING_APPROVAL',
      submittedByUserId: activeActor.id,
      submittedByName: activeActor.name,
      documents: [
        {
          id: `doc-${Date.now()}`,
          fileName: payload.documentName,
          fileType: 'PDF',
          sizeLabel: '240 KB',
          uploadedAt: FINANCE_REFERENCE_DATE,
        },
      ],
    };

    setDataset((prev) =>
      prev ? { ...prev, expenses: [newExp, ...prev.expenses] } : prev
    );
    showToast(`Expense ${expNum} submitted for Maker-Checker approval.`);
  };

  const handleApproveExpense = (exp: ExpenseRecord) => {
    const check = validateMakerCheckerApproval(
      activeActor,
      exp.submittedByUserId,
      exp.totalAmount
    );
    if (!check.allowed) {
      showToast(check.reason ?? 'Approval blocked.', 'info');
      return;
    }
    setDataset((prev) =>
      prev
        ? {
            ...prev,
            expenses: prev.expenses.map((e) =>
              e.id === exp.id
                ? {
                    ...e,
                    status: 'APPROVED',
                    approvedByUserId: activeActor.id,
                    approvedByName: activeActor.name,
                  }
                : e
            ),
            approvalHistory: [
              {
                id: `ah-${Date.now()}`,
                entityType: 'EXPENSE',
                referenceNumber: exp.expenseNumber,
                title: `${exp.category}: ${exp.description}`,
                amount: exp.totalAmount,
                makerName: exp.submittedByName,
                checkerName: activeActor.name,
                decision: 'APPROVED',
                decidedAt: new Date().toISOString(),
                branchName: exp.branchName,
              },
              ...prev.approvalHistory,
            ],
          }
        : prev
    );
    showToast(`Approved expense ${exp.expenseNumber}.`);
  };

  const handleSaveBudget: React.ComponentProps<typeof BudgetModal>['onSaveBudget'] = (
    payload
  ) => {
    const branch = dataset.branches.find((b) => b.id === payload.branchId);
    const dept = dataset.departments.find((d) => d.id === payload.departmentId);

    setDataset((prev) => {
      if (!prev) return prev;
      if (payload.id) {
        return {
          ...prev,
          budgets: prev.budgets.map((b) =>
            b.id === payload.id
              ? {
                  ...b,
                  periodType: payload.periodType,
                  periodLabel: payload.periodLabel,
                  branchId: payload.branchId,
                  branchName: branch?.name ?? b.branchName,
                  departmentId: payload.departmentId,
                  departmentName: dept?.name ?? b.departmentName,
                  category: payload.category,
                  allocatedAmount: payload.allocatedAmount,
                  committedAmount: payload.committedAmount,
                }
              : b
          ),
        };
      }
      const nextCode = `BDG-2026-${String(prev.budgets.length + 11).padStart(3, '0')}`;
      return {
        ...prev,
        budgets: [
          {
            id: `bdg-${Date.now()}`,
            budgetCode: nextCode,
            periodType: payload.periodType,
            periodLabel: payload.periodLabel,
            branchId: payload.branchId,
            branchName: branch?.name ?? 'Accra Head Office',
            departmentId: payload.departmentId,
            departmentName: dept?.name ?? 'Engineering & Maintenance',
            category: payload.category,
            allocatedAmount: payload.allocatedAmount,
            actualSpent: 0,
            committedAmount: payload.committedAmount,
            ownerName: activeActor.name,
          },
          ...prev.budgets,
        ],
      };
    });
    showToast(payload.id ? 'Budget allocation updated.' : 'New budget allocation created.');
  };

  const handleApproveQueueItem = (item: ApprovalQueueItem) => {
    if (item.entityType === 'INVOICE') {
      const inv = dataset.customerInvoices.find((i) => i.id === item.entityId);
      if (inv) handleApproveInvoice(inv);
      return;
    }
    if (item.entityType === 'EXPENSE') {
      const exp = dataset.expenses.find((e) => e.id === item.entityId);
      if (exp) handleApproveExpense(exp);
      return;
    }
    if (item.entityType === 'SUPPLIER_PAYMENT') {
      const pay = dataset.payments.find((p) => p.id === item.entityId);
      if (!pay) return;
      const check = validateMakerCheckerApproval(
        activeActor,
        pay.recordedByUserId,
        pay.amount
      );
      if (!check.allowed) {
        showToast(check.reason ?? 'Approval blocked.', 'info');
        return;
      }

      setDataset((prev) =>
        prev
          ? {
              ...prev,
              payments: prev.payments.map((p) =>
                p.id === pay.id
                  ? { ...p, status: 'CLEARED', approvedByUserId: activeActor.id }
                  : p
              ),
              cashAccounts: prev.cashAccounts.map((a) =>
                a.id === pay.accountId
                  ? { ...a, currentBalance: subMoney(a.currentBalance, pay.amount) }
                  : a
              ),
              supplierInvoices: prev.supplierInvoices.map((s) => {
                if (s.id !== pay.targetDocId) return s;
                const nextPaid = addMoney(s.paidAmount, pay.amount);
                const nextBal = Math.max(0, subMoney(s.balanceDue, pay.amount));
                return {
                  ...s,
                  paidAmount: nextPaid,
                  balanceDue: nextBal,
                  status: toPesewas(nextBal) === 0 ? 'PAID' : 'PARTIALLY_PAID',
                };
              }),
              approvalHistory: [
                {
                  id: `ah-${Date.now()}`,
                  entityType: 'SUPPLIER_PAYMENT',
                  referenceNumber: pay.paymentNumber,
                  title: `Supplier Disbursement — ${pay.counterpartyName}`,
                  amount: pay.amount,
                  makerName: pay.recordedByName,
                  checkerName: activeActor.name,
                  decision: 'APPROVED',
                  decidedAt: new Date().toISOString(),
                  branchName: pay.branchName,
                },
                ...prev.approvalHistory,
              ],
            }
          : prev
      );
      showToast(`Released supplier disbursement ${pay.paymentNumber} (${formatGhs(pay.amount)}).`);
    }
  };

  const handleConfirmReject = (item: ApprovalQueueItem, reason: string) => {
    setDataset((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        customerInvoices:
          item.entityType === 'INVOICE'
            ? prev.customerInvoices.map((i) =>
                i.id === item.entityId
                  ? { ...i, status: 'CANCELLED', notes: `Rejected: ${reason}` }
                  : i
              )
            : prev.customerInvoices,
        expenses:
          item.entityType === 'EXPENSE'
            ? prev.expenses.map((e) =>
                e.id === item.entityId
                  ? { ...e, status: 'REJECTED', rejectionReason: reason }
                  : e
              )
            : prev.expenses,
        payments:
          item.entityType === 'SUPPLIER_PAYMENT'
            ? prev.payments.map((p) =>
                p.id === item.entityId ? { ...p, status: 'REVERSED', notes: reason } : p
              )
            : prev.payments,
        approvalHistory: [
          {
            id: `ah-${Date.now()}`,
            entityType: item.entityType,
            referenceNumber: item.referenceNumber,
            title: item.title,
            amount: item.amount,
            makerName: item.makerUserName,
            checkerName: activeActor.name,
            decision: 'REJECTED',
            reason,
            decidedAt: new Date().toISOString(),
            branchName: item.branchName,
          },
          ...prev.approvalHistory,
        ],
      };
    });
    showToast(`Rejected ${item.referenceNumber}: ${reason}`, 'info');
  };

  return (
    <DashboardSubNavProvider>
      <Suspense fallback={null}>
        <FinanceWorkspaceSync onWorkspaceChange={setActiveWorkspace} />
      </Suspense>
      <FinanceShell
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={handleSelectWorkspace}
        branches={effectiveDataset.branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
        period={period}
        onSelectPeriod={setPeriod}
        actors={effectiveDataset.actors}
        activeActor={activeActor}
        onSelectActor={setActiveActorId}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        pendingApprovalsCount={pendingCount}
        overdueInvoicesCount={kpis.overdueInvoicesCount}
        operatingMode={effectiveDataset.operatingMode}
        realmFilter={realmFilter}
        onSelectRealm={setRealmFilter}
        onNewInvoice={() => setCreateInvoiceOpen(true)}
        onSubmitExpense={() => setCreateExpenseOpen(true)}
      >
        {toast && (
          <div
            role="status"
            className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              toast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <Info className="h-4 w-4 text-amber-600" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeWorkspace === 'overview' && (
          <OverviewView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            period={period}
            onNavigate={setActiveWorkspace}
            onInspectInvoice={(inv) => setInspectedInvoiceId(inv.id)}
            onInspectSupplierInvoice={(sup) => setInspectedSupplierId(sup.id)}
            onInspectExpense={(exp) => setInspectedExpenseId(exp.id)}
          />
        )}

        {activeWorkspace === 'receivables' && (
          <AccountsReceivableView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            globalSearch={globalSearch}
            onNewInvoice={() => setCreateInvoiceOpen(true)}
            onInspectInvoice={(inv) => setInspectedInvoiceId(inv.id)}
            onRecordPaymentForInvoice={(inv) =>
              setPaymentModalState({
                open: true,
                direction: 'INCOMING',
                invoiceId: inv.id,
              })
            }
            onSendReminder={(inv) =>
              showToast(
                `Logged overdue payment reminder for ${
                  inv.invoiceNumber ?? inv.draftReference
                } (${inv.customerName}).`
              )
            }
            onNewCreditNote={(inv) => setCreditNoteTarget(inv)}
          />
        )}

        {activeWorkspace === 'quotes' && (
          <QuotationsView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            globalSearch={globalSearch}
            onNewQuote={() => {
              showToast('Use /finance/quotes to compose statutory customer quotation.');
            }}
            onRefresh={() => {
              if (adapter?.loadDataset) {
                adapter.loadDataset().then(setDataset).catch(console.error);
              }
            }}
          />
        )}

        {activeWorkspace === 'payables' && (
          <AccountsPayableView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            globalSearch={globalSearch}
            onInspectSupplierInvoice={(sup) => setInspectedSupplierId(sup.id)}
            onScheduleSupplierPayment={(sup) =>
              setPaymentModalState({
                open: true,
                direction: 'OUTGOING',
                supplierInvoiceId: sup.id,
              })
            }
            onRecordSupplierInvoice={() => setCreateSupplierBillOpen(true)}
          />
        )}

        {activeWorkspace === 'payments' && (
          <PaymentsCashView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            globalSearch={globalSearch}
            onRecordPayment={(dir) =>
              setPaymentModalState({ open: true, direction: dir ?? 'INCOMING' })
            }
          />
        )}

        {activeWorkspace === 'expenses' && (
          <ExpensesView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            globalSearch={globalSearch}
            onSubmitExpense={() => setCreateExpenseOpen(true)}
            onInspectExpense={(exp) => setInspectedExpenseId(exp.id)}
          />
        )}

        {activeWorkspace === 'budgets' && (
          <BudgetsView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            onAddBudget={() => setBudgetModalState({ open: true, editing: null })}
            onEditBudget={(b) => setBudgetModalState({ open: true, editing: b })}
          />
        )}

        {activeWorkspace === 'approvals' && (
          <ApprovalsView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            activeActor={activeActor}
            onSwitchActor={setActiveActorId}
            onApproveItem={handleApproveQueueItem}
            onRequestRejectItem={(item) => setRejectTarget(item)}
            onInspectSource={(item) => {
              if (item.entityType === 'INVOICE') setInspectedInvoiceId(item.entityId);
              else if (item.entityType === 'EXPENSE') setInspectedExpenseId(item.entityId);
              else setActiveWorkspace('payments');
            }}
          />
        )}

        {activeWorkspace === 'reports' && (
          <ReportsView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            taxConfig={effectiveDataset.taxConfig}
          />
        )}

        {activeWorkspace === 'tax' && (
          <TaxComplianceView
            dataset={effectiveDataset}
            selectedBranchId={selectedBranchId}
            taxConfig={effectiveDataset.taxConfig}
            onUpdateTaxConfig={handleUpdateTaxConfig}
          />
        )}
      </FinanceShell>

      {/* Detail Drawers & Workflow Modals */}
      <CustomerInvoiceDrawer
        invoice={inspectedInvoice}
        activeActor={activeActor}
        onClose={() => setInspectedInvoiceId(null)}
        onSubmitForApproval={handleSubmitInvoiceForApproval}
        onApproveInvoice={handleApproveInvoice}
        onMarkSent={handleMarkInvoiceSent}
        onRecordPayment={(inv) =>
          setPaymentModalState({
            open: true,
            direction: 'INCOMING',
            invoiceId: inv.id,
          })
        }
        onIssueCreditNote={(inv) => setCreditNoteTarget(inv)}
      />

      <CreateInvoiceModal
        open={createInvoiceOpen}
        onClose={() => setCreateInvoiceOpen(false)}
        dataset={dataset}
        taxConfig={dataset.taxConfig}
        activeActor={activeActor}
        onCreateInvoice={handleCreateInvoice}
      />

      <RecordPaymentModal
        open={paymentModalState.open}
        onClose={() => setPaymentModalState((s) => ({ ...s, open: false }))}
        dataset={dataset}
        initialDirection={paymentModalState.direction}
        preselectedInvoiceId={paymentModalState.invoiceId}
        preselectedSupplierInvoiceId={paymentModalState.supplierInvoiceId}
        onSavePayment={handleSavePayment}
      />

      <IssueCreditNoteModal
        invoice={creditNoteTarget}
        onClose={() => setCreditNoteTarget(null)}
        onIssueCreditNote={handleIssueCreditNote}
      />

      <SupplierInvoiceDrawer
        supplierInvoice={inspectedSupplier}
        onClose={() => setInspectedSupplierId(null)}
        onResolveMatch={handleResolveSupplierMatch}
        onQueuePayment={(sup) =>
          setPaymentModalState({
            open: true,
            direction: 'OUTGOING',
            supplierInvoiceId: sup.id,
          })
        }
      />

      <CreateSupplierInvoiceModal
        open={createSupplierBillOpen}
        onClose={() => setCreateSupplierBillOpen(false)}
        dataset={dataset}
        taxConfig={dataset.taxConfig}
        onSaveSupplierBill={handleSaveSupplierBill}
      />

      <ExpenseDrawer
        expense={inspectedExpense}
        activeActor={activeActor}
        onClose={() => setInspectedExpenseId(null)}
        onApproveExpense={handleApproveExpense}
        onRejectExpense={(exp) => {
          setInspectedExpenseId(null);
          setRejectTarget({
            id: `apr-exp-${exp.id}`,
            entityType: 'EXPENSE',
            entityId: exp.id,
            referenceNumber: exp.expenseNumber,
            title: `${exp.category}: ${exp.description}`,
            counterpartyOrDept: exp.departmentName,
            branchId: exp.branchId,
            branchName: exp.branchName,
            amount: exp.totalAmount,
            submittedAt: exp.date,
            makerUserId: exp.submittedByUserId,
            makerUserName: exp.submittedByName,
            requiredRole: 'FinanceApprover',
            status: 'PENDING',
            stepLabel: 'Step 1 of 1 — Expense Checker',
            payloadSummary: exp.description,
          });
        }}
      />

      <CreateExpenseModal
        open={createExpenseOpen}
        onClose={() => setCreateExpenseOpen(false)}
        dataset={dataset}
        taxConfig={dataset.taxConfig}
        activeActor={activeActor}
        onSubmitExpense={handleSubmitExpense}
      />

      <BudgetModal
        open={budgetModalState.open}
        editingBudget={budgetModalState.editing}
        onClose={() => setBudgetModalState({ open: false, editing: null })}
        dataset={dataset}
        onSaveBudget={handleSaveBudget}
      />

      <RejectApprovalModal
        item={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirmReject={handleConfirmReject}
      />
    </DashboardSubNavProvider>
  );
};

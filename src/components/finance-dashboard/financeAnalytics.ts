// Pure deterministic financial calculation, KPI aggregation, maker-checker validation,
// alert synthesis, and report generation engine for ZemiFix CMMS — Finance Dashboard.

import {
  addMoney,
  buildAgeingSummary,
  computeDaysOverdue,
  computePercentage,
  formatGhs,
  roundMoney,
  subMoney,
  sumMoney,
  toPesewas,
} from './money';
import type {
  ApprovalQueueItem,
  BudgetRecord,
  CreditNoteRecord,
  CustomerInvoice,
  ExpenseRecord,
  FinanceActor,
  FinanceDataset,
  FinanceKpiSummary,
  FinanceRealmId,
  FinancialAlert,
  FinancialReportId,
  InternalRechargeRecord,
  PaymentRecord,
  QuoteRecord,
  ReportTableResult,
  SupplierInvoice,
  TaxConfig,
} from './types';

export const FINANCE_REFERENCE_DATE = '2026-11-24';

export function filterByBranch<T extends { branchId: string }>(
  items: T[],
  branchId: string
): T[] {
  if (!branchId || branchId === 'ALL') return items;
  return items.filter((item) => item.branchId === branchId);
}

/* -------------------------------------------------------------------------- */
/* Operational Realm Classification Helpers                                  */
/* -------------------------------------------------------------------------- */

export function getInvoiceRealm(_inv: CustomerInvoice): 'COMMERCIAL' {
  return 'COMMERCIAL';
}

export function getPaymentRealm(pay: PaymentRecord): 'COMMERCIAL' | 'FACILITY' | 'UNCLASSIFIED' {
  const raw = pay as any;
  // 1. Customer-linked remittance or customer invoice allocation
  if (
    (typeof raw.customerId === 'string' && raw.customerId.length > 0) ||
    (raw.customer && typeof raw.customer.id === 'string') ||
    (pay.targetDocType === 'CUSTOMER_INVOICE' && typeof pay.counterpartyId === 'string' && pay.counterpartyId.length > 0)
  ) {
    return 'COMMERCIAL';
  }

  // 2. Supplier payment linked to verified customer commercial procurement
  if (
    pay.targetDocType === 'SUPPLIER_INVOICE' &&
    ((typeof raw.customerId === 'string' && raw.customerId.length > 0) ||
      (raw.workOrder && typeof raw.workOrder.customerId === 'string' && raw.workOrder.customerId.length > 0))
  ) {
    return 'COMMERCIAL';
  }

  // 3. Supplier payment linked to verified internal facility procurement (customerId explicitly null, not undefined)
  if (
    pay.targetDocType === 'SUPPLIER_INVOICE' &&
    ((raw.workOrder && raw.workOrder.customerId === null) ||
      (typeof raw.departmentId === 'string' && raw.departmentId.length > 0 && raw.customerId === null))
  ) {
    return 'FACILITY';
  }

  // 4. Unlinked, omitted (customerId === undefined), or ambiguous payment -> UNCLASSIFIED
  return 'UNCLASSIFIED';
}

export function getCreditNoteRealm(_cn: CreditNoteRecord): 'COMMERCIAL' {
  return 'COMMERCIAL';
}

export function getQuoteRealm(_q: QuoteRecord): 'COMMERCIAL' {
  return 'COMMERCIAL';
}

export function getRechargeRealm(_r: InternalRechargeRecord): 'FACILITY' {
  return 'FACILITY';
}

export function getSupplierInvoiceRealm(s: SupplierInvoice): 'FACILITY' | 'COMMERCIAL' | 'UNCLASSIFIED' {
  const raw = s as any;

  // 1. Verified Customer relationship (Commercial takes precedence)
  if (
    (typeof raw.customerId === 'string' && raw.customerId.length > 0) ||
    (raw.workOrder && typeof raw.workOrder.customerId === 'string' && raw.workOrder.customerId.length > 0)
  ) {
    return 'COMMERCIAL';
  }

  // 2. Verified Internal Facility Work Order (customerId explicitly null, not undefined)
  if (raw.workOrder && raw.workOrder.customerId === null) {
    return 'FACILITY';
  }

  // 3. Verified Internal Department allocation (departmentId present, customerId explicitly null)
  if (typeof raw.departmentId === 'string' && raw.departmentId.length > 0 && raw.customerId === null) {
    return 'FACILITY';
  }

  // 4. Missing, omitted (customerId === undefined), or ambiguous relationships -> UNCLASSIFIED
  return 'UNCLASSIFIED';
}

export function getExpenseRealm(e: ExpenseRecord): 'FACILITY' | 'COMMERCIAL' | 'UNCLASSIFIED' {
  // Expenses operate on frontend/demo fixtures without a dedicated database model.
  // Unverified boolean flags like isCustomerBillable are ignored.
  const raw = e as any;

  if (typeof raw.customerId === 'string' && raw.customerId.length > 0) {
    return 'COMMERCIAL';
  }

  if (typeof e.departmentId === 'string' && e.departmentId.length > 0 && raw.customerId === null) {
    return 'FACILITY';
  }

  return 'UNCLASSIFIED';
}

export function getBudgetRealm(_b: BudgetRecord): 'FACILITY' {
  return 'FACILITY';
}

export function filterByRealm<T>(
  items: T[],
  realmFilter: FinanceRealmId,
  getRealm: (item: T) => 'FACILITY' | 'COMMERCIAL' | 'UNCLASSIFIED'
): T[] {
  if (!realmFilter || realmFilter === 'ALL') return items;
  return items.filter((item) => getRealm(item) === realmFilter);
}

/**
 * Compute recognized revenue from approved/sent/partially-paid/paid/overdue customer invoices
 * (excludes DRAFT, PENDING_APPROVAL, and CANCELLED so unapproved drafts never inflate revenue),
 * net of issued/applied credit notes.
 */
export function computeRecognizedRevenue(
  invoices: CustomerInvoice[],
  dataset: FinanceDataset,
  branchId: string
): number {
  const scopedInvoices = filterByBranch(invoices, branchId).filter((inv) =>
    ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'].includes(inv.status)
  );
  const grossInvoiced = sumMoney(scopedInvoices.map((i) => i.totalAmount));
  const invoiceIds = new Set(scopedInvoices.map((i) => i.id));
  const scopedCredits = dataset.creditNotes.filter(
    (cn) => invoiceIds.has(cn.invoiceId) && (cn.status === 'ISSUED' || cn.status === 'APPLIED')
  );
  const totalCredits = sumMoney(scopedCredits.map((c) => c.totalAmount));
  return Math.max(0, subMoney(grossInvoiced, totalCredits));
}

/**
 * Compute recognized operating expenses from APPROVED and PAID expense records.
 * Pending and rejected expenses are excluded from recognized P&L expenses.
 */
export function computeRecognizedExpenses(
  expenses: ExpenseRecord[],
  branchId: string
): number {
  const scoped = filterByBranch(expenses, branchId).filter(
    (e) => e.status === 'APPROVED' || e.status === 'PAID'
  );
  return sumMoney(scoped.map((e) => e.totalAmount));
}

export function computeFinanceKpis(
  dataset: FinanceDataset,
  branchId: string,
  referenceDate: string = FINANCE_REFERENCE_DATE
): FinanceKpiSummary {
  const scopedInvoices = filterByBranch(dataset.customerInvoices, branchId);
  const scopedSupplierInvoices = filterByBranch(dataset.supplierInvoices, branchId);
  const scopedAccounts = filterByBranch(dataset.cashAccounts, branchId);
  const scopedBudgets = filterByBranch(dataset.budgets, branchId);

  const totalRevenue = computeRecognizedRevenue(dataset.customerInvoices, dataset, branchId);
  const totalExpenses = computeRecognizedExpenses(dataset.expenses, branchId);
  const netOperatingProfit = subMoney(totalRevenue, totalExpenses);
  const profitMarginPercent =
    totalRevenue > 0 ? computePercentage(netOperatingProfit, totalRevenue) : 0;

  const openCustomerInvoices = scopedInvoices.filter(
    (i) =>
      ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status) &&
      toPesewas(i.balanceDue) > 0
  );
  const accountsReceivable = sumMoney(openCustomerInvoices.map((i) => i.balanceDue));

  const overdueInvoices = openCustomerInvoices.filter(
    (i) =>
      i.status === 'OVERDUE' ||
      computeDaysOverdue(i.dueDate, referenceDate) > 0
  );
  const overdueInvoicesAmount = sumMoney(overdueInvoices.map((i) => i.balanceDue));

  const openSupplierInvoices = scopedSupplierInvoices.filter(
    (s) => s.status !== 'PAID' && toPesewas(s.balanceDue) > 0
  );
  const accountsPayable = sumMoney(openSupplierInvoices.map((s) => s.balanceDue));

  const cashAndBankBalance = sumMoney(scopedAccounts.map((a) => a.currentBalance));

  const totalBudgetAllocated = sumMoney(scopedBudgets.map((b) => b.allocatedAmount));
  const totalBudgetActual = sumMoney(scopedBudgets.map((b) => b.actualSpent));
  const budgetUtilizationPercent = computePercentage(totalBudgetActual, totalBudgetAllocated);

  const pendingApprovalsCount = buildApprovalQueue(dataset, branchId).length;

  return {
    totalRevenue,
    totalExpenses,
    netOperatingProfit,
    profitMarginPercent,
    accountsReceivable,
    accountsPayable,
    outstandingInvoicesCount: openCustomerInvoices.length,
    overdueInvoicesCount: overdueInvoices.length,
    overdueInvoicesAmount,
    cashAndBankBalance,
    totalBudgetAllocated,
    totalBudgetActual,
    budgetUtilizationPercent,
    pendingApprovalsCount,
  };
}

/** Build unified maker-checker approval queue across Invoices, Expenses, and Outgoing Payments. */
export function buildApprovalQueue(
  dataset: FinanceDataset,
  branchId: string = 'ALL'
): ApprovalQueueItem[] {
  const items: ApprovalQueueItem[] = [];

  for (const inv of filterByBranch(dataset.customerInvoices, branchId)) {
    if (inv.status === 'DRAFT' || inv.status === 'PENDING_APPROVAL') {
      items.push({
        id: `apr-inv-${inv.id}`,
        entityType: 'INVOICE',
        entityId: inv.id,
        referenceNumber: inv.draftReference,
        title: `${inv.invoiceType.replace(/_/g, ' ')} — ${inv.customerName}`,
        counterpartyOrDept: inv.customerName,
        branchId: inv.branchId,
        branchName: inv.branchName,
        amount: inv.totalAmount,
        submittedAt: inv.issueDate,
        makerUserId: inv.createdByUserId,
        makerUserName: inv.createdByName,
        requiredRole: 'FinanceApprover',
        status: 'PENDING',
        stepLabel: inv.status === 'DRAFT' ? 'Draft Review & Final Approval' : 'Step 1 of 1 — Finance Checker',
        payloadSummary: `${inv.lines.length} line(s) · Subtotal ${formatGhs(inv.subtotal)} + Tax ${formatGhs(
          subMoney(inv.totalAmount, inv.subtotal)
        )}`,
      });
    }
  }

  for (const exp of filterByBranch(dataset.expenses, branchId)) {
    if (exp.status === 'PENDING_APPROVAL') {
      items.push({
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
        payloadSummary: `${exp.documents.length} supporting doc(s)${
          exp.workOrderNumber ? ` · Linked ${exp.workOrderNumber}` : ''
        }`,
      });
    }
  }

  for (const pay of filterByBranch(dataset.payments, branchId)) {
    if (pay.direction === 'OUTGOING' && pay.status === 'PENDING_APPROVAL') {
      items.push({
        id: `apr-pay-${pay.id}`,
        entityType: 'SUPPLIER_PAYMENT',
        entityId: pay.id,
        referenceNumber: pay.paymentNumber,
        title: `Supplier Remittance — ${pay.counterpartyName}`,
        counterpartyOrDept: pay.counterpartyName,
        branchId: pay.branchId,
        branchName: pay.branchName,
        amount: pay.amount,
        submittedAt: pay.paymentDate,
        makerUserId: pay.recordedByUserId,
        makerUserName: pay.recordedByName,
        requiredRole: 'FinanceApprover',
        status: 'PENDING',
        stepLabel: 'Dual-Control Disbursement Check',
        payloadSummary: `${pay.method.replace(/_/g, ' ')} from ${pay.accountName} · Ref ${pay.referenceNumber}`,
      });
    }
  }

  return items.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

/**
 * Enforces ZemiFix dual-control maker-checker rule:
 * Creator cannot approve their own record, and checker must hold approval authority + limit.
 */
export function validateMakerCheckerApproval(
  actor: FinanceActor,
  makerUserId: string,
  amountGhs: number
): { allowed: boolean; reason?: string } {
  if (!actor.canApprove) {
    return {
      allowed: false,
      reason: `Role "${actor.roleName}" has maker/read access only. Switch to a FinanceApprover checker account.`,
    };
  }
  if (actor.id === makerUserId) {
    return {
      allowed: false,
      reason: 'MAKER_CHECKER_VIOLATION: Creator cannot approve their own financial record.',
    };
  }
  if (toPesewas(amountGhs) > toPesewas(actor.approvalLimitGhs)) {
    return {
      allowed: false,
      reason: `INSUFFICIENT_APPROVAL_LIMIT: Amount (${formatGhs(
        amountGhs
      )}) exceeds checker limit (${formatGhs(actor.approvalLimitGhs)}).`,
    };
  }
  return { allowed: true };
}

export function buildFinancialAlerts(
  dataset: FinanceDataset,
  branchId: string,
  referenceDate: string = FINANCE_REFERENCE_DATE
): FinancialAlert[] {
  const alerts: FinancialAlert[] = [];
  const kpis = computeFinanceKpis(dataset, branchId, referenceDate);

  if (kpis.overdueInvoicesCount > 0) {
    alerts.push({
      id: 'alert-overdue-ar',
      severity: 'critical',
      title: 'Overdue Customer Receivables',
      message: `${kpis.overdueInvoicesCount} approved/sent invoice(s) are past due date and require collection follow-up.`,
      targetWorkspace: 'receivables',
      metricValue: formatGhs(kpis.overdueInvoicesAmount),
    });
  }

  const variances = filterByBranch(dataset.supplierInvoices, branchId).filter(
    (s) => s.threeWayMatch !== 'MATCHED' && s.status !== 'PAID'
  );
  if (variances.length > 0) {
    alerts.push({
      id: 'alert-ap-variance',
      severity: 'warning',
      title: '3-Way Match Discrepancies',
      message: `${variances.length} supplier invoice(s) have PO/GRN price or quantity variances blocking release.`,
      targetWorkspace: 'payables',
      metricValue: `${variances.length} flagged`,
    });
  }

  const overBudgets = filterByBranch(dataset.budgets, branchId).filter(
    (b) => toPesewas(b.actualSpent) > toPesewas(b.allocatedAmount)
  );
  if (overBudgets.length > 0) {
    const excess = sumMoney(overBudgets.map((b) => subMoney(b.actualSpent, b.allocatedAmount)));
    alerts.push({
      id: 'alert-budget-overrun',
      severity: 'warning',
      title: 'Budget Overrun Detected',
      message: `${overBudgets.length} cost centre budget(s) exceeded allocation this period.`,
      targetWorkspace: 'budgets',
      metricValue: `+${formatGhs(excess)}`,
    });
  }

  if (kpis.pendingApprovalsCount > 0) {
    alerts.push({
      id: 'alert-pending-approvals',
      severity: 'info',
      title: 'Maker-Checker Queue Pending',
      message: `${kpis.pendingApprovalsCount} financial item(s) await independent checker sign-off.`,
      targetWorkspace: 'approvals',
      metricValue: `${kpis.pendingApprovalsCount} pending`,
    });
  }

  return alerts;
}

export function computeBudgetVarianceRow(budget: BudgetRecord) {
  const remaining = subMoney(budget.allocatedAmount, budget.actualSpent);
  const utilization = computePercentage(budget.actualSpent, budget.allocatedAmount);
  const projectedUtilization = computePercentage(
    addMoney(budget.actualSpent, budget.committedAmount),
    budget.allocatedAmount
  );
  const status: 'OVER_BUDGET' | 'AT_RISK' | 'ON_TRACK' =
    utilization > 100 ? 'OVER_BUDGET' : utilization >= 85 ? 'AT_RISK' : 'ON_TRACK';
  return { remaining, utilization, projectedUtilization, status };
}

export function buildFinancialReport(
  reportId: FinancialReportId,
  dataset: FinanceDataset,
  branchId: string,
  taxConfig: TaxConfig,
  referenceDate: string = FINANCE_REFERENCE_DATE
): ReportTableResult {
  const invoices = filterByBranch(dataset.customerInvoices, branchId);
  const supplierInvoices = filterByBranch(dataset.supplierInvoices, branchId);
  const expenses = filterByBranch(dataset.expenses, branchId);
  const budgets = filterByBranch(dataset.budgets, branchId);
  const payments = filterByBranch(dataset.payments, branchId);
  const accounts = filterByBranch(dataset.cashAccounts, branchId);

  const recognizedInvoices = invoices.filter((i) =>
    ['APPROVED', 'SENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'].includes(i.status)
  );
  const approvedExpenses = expenses.filter((e) => e.status === 'APPROVED' || e.status === 'PAID');

  if (reportId === 'income_statement') {
    const subtotalRevenue = sumMoney(recognizedInvoices.map((i) => i.subtotal));
    const creditsSubtotal = sumMoney(
      dataset.creditNotes
        .filter((c) => recognizedInvoices.some((i) => i.id === c.invoiceId))
        .map((c) => c.subtotal)
    );
    const netRevenue = Math.max(0, subMoney(subtotalRevenue, creditsSubtotal));

    const byCat = new Map<string, number>();
    for (const exp of approvedExpenses) {
      byCat.set(exp.category, addMoney(byCat.get(exp.category) ?? 0, exp.subtotal));
    }
    const totalOpEx = sumMoney(Array.from(byCat.values()));
    const ebitda = subMoney(netRevenue, totalOpEx);
    const margin = netRevenue > 0 ? computePercentage(ebitda, netRevenue) : 0;

    const rows: Array<Array<string | number>> = [
      ['REVENUE', 'Maintenance & Contracting Services (Excl. Tax)', formatGhs(subtotalRevenue)],
      ['REVENUE', 'Less: Credit Notes Issued', `(${formatGhs(creditsSubtotal)})`],
      ['REVENUE', 'Net Operating Revenue', formatGhs(netRevenue)],
      ...Array.from(byCat.entries()).map(([cat, amt]) => [
        'OPERATING EXPENSE',
        cat,
        formatGhs(amt),
      ]),
      ['OPERATING EXPENSE', 'Total Operating Expenditure (Excl. Tax)', formatGhs(totalOpEx)],
      ['NET RESULT', 'Net Operating Profit / (Loss)', formatGhs(ebitda)],
    ];

    return {
      reportId,
      title: 'Income Statement (Profit & Loss)',
      subtitle: 'Operational P&L derived from approved customer invoices, credit notes, and approved expenses (excl. VAT/levies).',
      backendNote:
        'Revenue & credit notes map to ZemiFix Invoice/CreditNote models; operating expenses require backend Expense ledger for live GL persistence.',
      isPartialBackendGap: true,
      summaryPairs: [
        { label: 'Net Revenue (Excl. Tax)', value: formatGhs(netRevenue), tone: 'positive' },
        { label: 'Operating Expenses', value: formatGhs(totalOpEx) },
        {
          label: 'Net Operating Profit',
          value: formatGhs(ebitda),
          tone: toPesewas(ebitda) >= 0 ? 'positive' : 'negative',
        },
        { label: 'Operating Margin', value: `${margin}%` },
      ],
      columns: ['Section', 'Account / Line Item', 'Amount (GHS)'],
      rows,
    };
  }

  if (reportId === 'balance_sheet') {
    const cash = sumMoney(accounts.map((a) => a.currentBalance));
    const ar = sumMoney(
      recognizedInvoices.filter((i) => toPesewas(i.balanceDue) > 0).map((i) => i.balanceDue)
    );
    const ap = sumMoney(
      supplierInvoices.filter((s) => toPesewas(s.balanceDue) > 0).map((s) => s.balanceDue)
    );
    const outputTax = sumMoney(
      recognizedInvoices.map((i) =>
        addMoney(addMoney(i.vatAmount, i.nhilAmount), addMoney(i.getFundAmount, i.otherTaxAmount))
      )
    );
    const inputTax = sumMoney(supplierInvoices.map((s) => s.taxAmount));
    const netTaxPayable = Math.max(0, subMoney(outputTax, inputTax));
    const totalCurrentAssets = addMoney(cash, ar);
    const totalCurrentLiabilities = addMoney(ap, netTaxPayable);
    const netWorkingCapital = subMoney(totalCurrentAssets, totalCurrentLiabilities);

    return {
      reportId,
      title: 'Balance Sheet (Working Capital Sub-Ledger View)',
      subtitle: 'Current assets & liabilities derived from Cash, AR, AP, and Net Tax sub-ledgers.',
      backendNote:
        'Fixed Assets, Accumulated Depreciation, Long-Term Debt, and Equity require a dedicated General Ledger / Chart of Accounts backend module (not in current Prisma schema).',
      isPartialBackendGap: true,
      summaryPairs: [
        { label: 'Current Assets (Cash + AR)', value: formatGhs(totalCurrentAssets), tone: 'positive' },
        { label: 'Current Liabilities (AP + Tax)', value: formatGhs(totalCurrentLiabilities), tone: 'warning' },
        { label: 'Net Working Capital', value: formatGhs(netWorkingCapital) },
      ],
      columns: ['Classification', 'Sub-Ledger Account', 'Source Status', 'Balance (GHS)'],
      rows: [
        ['Current Asset', 'Cash & Bank Balances', 'Bank/Cash Sub-Ledger (Demo)', formatGhs(cash)],
        ['Current Asset', 'Accounts Receivable (Trade Debtors)', 'ZemiFix Invoices API', formatGhs(ar)],
        ['Current Asset', 'Total Tracked Current Assets', 'Computed', formatGhs(totalCurrentAssets)],
        ['Current Liability', 'Accounts Payable (Trade Creditors)', 'Procurement 3-Way Match', formatGhs(ap)],
        ['Current Liability', 'Net Statutory Tax Payable (GRA)', 'Tax Engine Sub-Ledger', formatGhs(netTaxPayable)],
        ['Current Liability', 'Total Tracked Current Liabilities', 'Computed', formatGhs(totalCurrentLiabilities)],
        ['Working Capital', 'Net Current Position', 'Computed', formatGhs(netWorkingCapital)],
        ['Non-Current / Equity', 'Fixed Assets, Loans & Retained Earnings', 'Requires GL / COA Backend', 'Not Tracked'],
      ],
    };
  }

  if (reportId === 'cash_flow_statement') {
    const inflows = sumMoney(
      payments.filter((p) => p.direction === 'INCOMING' && p.status === 'CLEARED').map((p) => p.amount)
    );
    const outflows = sumMoney(
      payments.filter((p) => p.direction === 'OUTGOING' && p.status === 'CLEARED').map((p) => p.amount)
    );
    const netCash = subMoney(inflows, outflows);
    const endingCash = sumMoney(accounts.map((a) => a.currentBalance));
    const openingCash = subMoney(endingCash, netCash);

    return {
      reportId,
      title: 'Cash-Flow Statement',
      subtitle: 'Direct operating cash inflows from customer collections vs supplier/expense disbursements.',
      backendNote: 'Customer inflows map to ZemiFix Payment remittances; outgoing cash accounts await backend Bank/Cash ledger.',
      isPartialBackendGap: true,
      summaryPairs: [
        { label: 'Total Cash Inflows', value: formatGhs(inflows), tone: 'positive' },
        { label: 'Total Cash Outflows', value: formatGhs(outflows), tone: 'warning' },
        { label: 'Net Operating Cash Flow', value: formatGhs(netCash) },
        { label: 'Closing Cash Balance', value: formatGhs(endingCash) },
      ],
      columns: ['Period / Flow', 'Collections (Inflow)', 'Disbursements (Outflow)', 'Net Cash Flow'],
      rows: [
        ...dataset.monthlySeries.map((m) => [
          m.month,
          formatGhs(m.cashInflow),
          formatGhs(m.cashOutflow),
          formatGhs(subMoney(m.cashInflow, m.cashOutflow)),
        ]),
        ['Opening Cash Estimate (Current Period)', formatGhs(openingCash), '—', formatGhs(openingCash)],
        ['Recorded Cleared Period Flows', formatGhs(inflows), formatGhs(outflows), formatGhs(netCash)],
      ],
    };
  }

  if (reportId === 'revenue_report') {
    const totalBilled = sumMoney(recognizedInvoices.map((i) => i.totalAmount));
    const totalCollected = sumMoney(recognizedInvoices.map((i) => i.paidAmount));
    return {
      reportId,
      title: 'Commercial Revenue & Billing Register',
      subtitle: 'Mirrors ZemiFix reportService.ts (commercial_invoice_register) across approved & issued invoices.',
      backendNote: 'Supported by POST /api/reports/query (category: finance, reportId: commercial_invoice_register).',
      summaryPairs: [
        { label: 'Approved Invoices', value: String(recognizedInvoices.length) },
        { label: 'Total Invoiced (Incl. Tax)', value: formatGhs(totalBilled), tone: 'positive' },
        { label: 'Collected to Date', value: formatGhs(totalCollected) },
      ],
      columns: ['Invoice #', 'Customer', 'Branch', 'Issue Date', 'Subtotal', 'Total Tax', 'Total (GHS)', 'Paid', 'Status'],
      rows: recognizedInvoices.map((i) => [
        i.invoiceNumber ?? i.draftReference,
        i.customerName,
        i.branchName,
        i.issueDate,
        formatGhs(i.subtotal),
        formatGhs(subMoney(i.totalAmount, i.subtotal)),
        formatGhs(i.totalAmount),
        formatGhs(i.paidAmount),
        i.status,
      ]),
    };
  }

  if (reportId === 'expense_report') {
    const totalExp = sumMoney(approvedExpenses.map((e) => e.totalAmount));
    return {
      reportId,
      title: 'Operating & Maintenance Expense Report',
      subtitle: 'Approved and paid expenses grouped by category, branch, and linked work order.',
      backendNote: 'Work-order labour/parts costs exist on WorkOrder; general expense claims require backend Expense model.',
      isPartialBackendGap: true,
      summaryPairs: [
        { label: 'Approved Records', value: String(approvedExpenses.length) },
        { label: 'Total Expense (Incl. Tax)', value: formatGhs(totalExp) },
      ],
      columns: ['Expense #', 'Date', 'Category', 'Department', 'Branch', 'Work Order', 'Total (GHS)', 'Status'],
      rows: approvedExpenses.map((e) => [
        e.expenseNumber,
        e.date,
        e.category,
        e.departmentName,
        e.branchName,
        e.workOrderNumber ?? '—',
        formatGhs(e.totalAmount),
        e.status,
      ]),
    };
  }

  if (reportId === 'ar_ageing') {
    const open = recognizedInvoices.filter((i) => toPesewas(i.balanceDue) > 0);
    const buckets = buildAgeingSummary(open, referenceDate);
    return {
      reportId,
      title: 'Accounts Receivable Ageing Report',
      subtitle: 'Open customer invoice balances bucketed by days past due date.',
      backendNote: 'Supported by ZemiFix /api/dashboard/finance/kpis & outstanding_receivables report.',
      summaryPairs: [
        { label: 'Open Invoices', value: String(open.length) },
        { label: 'Total AR Balance', value: formatGhs(sumMoney(open.map((i) => i.balanceDue))) },
      ],
      columns: ['Ageing Bucket', 'Invoice Count', 'Amount Due (GHS)', 'Share of AR'],
      rows: buckets.map((b) => [b.label, b.count, formatGhs(b.amount), `${b.sharePercent}%`]),
    };
  }

  if (reportId === 'ap_ageing') {
    const open = supplierInvoices.filter((s) => s.status !== 'PAID' && toPesewas(s.balanceDue) > 0);
    const buckets = buildAgeingSummary(open, referenceDate);
    return {
      reportId,
      title: 'Accounts Payable Ageing Report',
      subtitle: 'Outstanding supplier liabilities bucketed by payment due date.',
      backendNote: 'Derived from Procurement PO/GRN 3-way match; requires SupplierInvoice backend persistence.',
      isPartialBackendGap: true,
      summaryPairs: [
        { label: 'Open Supplier Invoices', value: String(open.length) },
        { label: 'Total AP Balance', value: formatGhs(sumMoney(open.map((s) => s.balanceDue))) },
      ],
      columns: ['Ageing Bucket', 'Supplier Invoices', 'Payable Balance (GHS)', 'Share of AP'],
      rows: buckets.map((b) => [b.label, b.count, formatGhs(b.amount), `${b.sharePercent}%`]),
    };
  }

  if (reportId === 'budget_performance') {
    const totalAlloc = sumMoney(budgets.map((b) => b.allocatedAmount));
    const totalSpent = sumMoney(budgets.map((b) => b.actualSpent));
    return {
      reportId,
      title: 'Budget Performance & Variance Report',
      subtitle: 'Department and branch budget utilization against actual and committed spend.',
      backendNote: 'Requires new backend Budget & BudgetAllocation Prisma models.',
      isPartialBackendGap: true,
      summaryPairs: [
        { label: 'Total Allocated', value: formatGhs(totalAlloc) },
        { label: 'Actual Spend', value: formatGhs(totalSpent) },
        { label: 'Overall Utilization', value: `${computePercentage(totalSpent, totalAlloc)}%` },
      ],
      columns: ['Budget Code', 'Branch', 'Department', 'Category', 'Allocated', 'Actual', 'Variance', 'Utilization'],
      rows: budgets.map((b) => {
        const v = computeBudgetVarianceRow(b);
        return [
          b.budgetCode,
          b.branchName,
          b.departmentName,
          b.category,
          formatGhs(b.allocatedAmount),
          formatGhs(b.actualSpent),
          formatGhs(v.remaining),
          `${v.utilization}%`,
        ];
      }),
    };
  }

  if (reportId === 'tax_report') {
    const outVat = sumMoney(recognizedInvoices.map((i) => i.vatAmount));
    const outNhil = sumMoney(recognizedInvoices.map((i) => i.nhilAmount));
    const outGetFund = sumMoney(recognizedInvoices.map((i) => i.getFundAmount));
    const totalOutputTax = addMoney(addMoney(outVat, outNhil), outGetFund);
    const totalInputTax = sumMoney(supplierInvoices.map((s) => s.taxAmount));
    const netPayable = subMoney(totalOutputTax, totalInputTax);

    return {
      reportId,
      title: 'Ghana Statutory Tax & GRA Compliance Report',
      subtitle: `Tax scheme: ${taxConfig.schemeLabel}`,
      backendNote: 'Tax components mirror financialTaxUtil.ts; consolidated GRA filing return requires backend tax ledger endpoint.',
      summaryPairs: [
        { label: 'Output Tax (Sales)', value: formatGhs(totalOutputTax) },
        { label: 'Input Tax (Purchases)', value: formatGhs(totalInputTax) },
        { label: 'Net Tax Payable to GRA', value: formatGhs(Math.max(0, netPayable)), tone: 'warning' },
      ],
      columns: ['Tax Component', 'Configured Rate', 'Output Tax (Sales)', 'Input Tax / Claimable', 'Net Position (GHS)'],
      rows: [
        ['VAT (Value Added Tax)', '15.0%', formatGhs(outVat), formatGhs(roundMoney(totalInputTax * 0.75)), formatGhs(subMoney(outVat, roundMoney(totalInputTax * 0.75)))],
        ['NHIL (National Health Levy)', '2.5%', formatGhs(outNhil), formatGhs(roundMoney(totalInputTax * 0.125)), formatGhs(subMoney(outNhil, roundMoney(totalInputTax * 0.125)))],
        ['GETFund Levy', '2.5%', formatGhs(outGetFund), formatGhs(roundMoney(totalInputTax * 0.125)), formatGhs(subMoney(outGetFund, roundMoney(totalInputTax * 0.125)))],
        ['Total Statutory Taxes', '20.0%', formatGhs(totalOutputTax), formatGhs(totalInputTax), formatGhs(netPayable)],
      ],
    };
  }

  // branch_financial
  const activeBranches = dataset.branches.filter((b) => b.id !== 'ALL');
  return {
    reportId: 'branch_financial',
    title: 'Branch Financial Performance Report',
    subtitle: 'Revenue, recognized expenses, receivables, payables, and net contribution by ZemiFix branch.',
    backendNote: 'Enforces ZemiFix Branch / BranchAndBelow / Company organizational isolation rules.',
    summaryPairs: [
      { label: 'Active Branches', value: String(activeBranches.length) },
      { label: 'Total Recognized Revenue', value: formatGhs(computeRecognizedRevenue(dataset.customerInvoices, dataset, branchId)) },
    ],
    columns: ['Branch Code', 'Branch Name', 'Revenue', 'Expenses', 'Net Profit', 'Open AR', 'Open AP'],
    rows: activeBranches
      .filter((b) => branchId === 'ALL' || b.id === branchId)
      .map((b) => {
        const k = computeFinanceKpis(dataset, b.id, referenceDate);
        return [
          b.code,
          b.name,
          formatGhs(k.totalRevenue),
          formatGhs(k.totalExpenses),
          formatGhs(k.netOperatingProfit),
          formatGhs(k.accountsReceivable),
          formatGhs(k.accountsPayable),
        ];
      }),
  };
}

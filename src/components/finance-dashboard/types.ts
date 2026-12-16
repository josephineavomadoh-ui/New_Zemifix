// Self-contained TypeScript domain models for ZemiFix CMMS — Finance Dashboard.
// Aligned with ZemiFix Prisma models (Invoice, Payment, CreditNote, InternalRecharge,
// PurchaseOrder, GoodsReceivedNote, ApprovalRequest) while explicitly marking gaps
// where backend models do not yet exist.

export type FinanceWorkspaceId =
  | 'overview'
  | 'receivables'
  | 'quotes'
  | 'payables'
  | 'payments'
  | 'expenses'
  | 'budgets'
  | 'approvals'
  | 'reports'
  | 'tax';

export type FinanceRealmId = 'ALL' | 'FACILITY' | 'COMMERCIAL' | 'UNCLASSIFIED';

export type DatePeriodId = 'MTD_NOV_2026' | 'Q4_2026' | 'FY_2026' | 'LAST_6M';

export type InvoiceStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'SENT'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'CANCELLED';

export type InvoiceType =
  | 'JOB_INVOICE'
  | 'CONSOLIDATED_INVOICE'
  | 'CONTRACT_INVOICE'
  | 'PROFORMA_INVOICE';

export type PaymentMethod =
  | 'BANK_TRANSFER'
  | 'MOBILE_MONEY'
  | 'CHEQUE'
  | 'CASH'
  | 'CREDIT_CARD';

export type ThreeWayMatchStatus =
  | 'MATCHED'
  | 'PRICE_VARIANCE'
  | 'QUANTITY_VARIANCE'
  | 'UNMATCHED';

export type SupplierInvoiceStatus =
  | 'PENDING_MATCH'
  | 'MATCHED'
  | 'APPROVED_FOR_PAYMENT'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'DISPUTED';

export type ExpenseStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'PAID';

export type ExpenseCategory =
  | 'Spare Parts'
  | 'Technician Labour'
  | 'Contractor Services'
  | 'Fuel & Transport'
  | 'Utilities & Power'
  | 'Calibration & Tools';

export type ApprovalEntityType =
  | 'INVOICE'
  | 'EXPENSE'
  | 'SUPPLIER_PAYMENT'
  | 'PURCHASE_ORDER';

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type TaxSchemeId = 'GHANA_STATUTORY_2026' | 'ZERO_RATED' | 'EXEMPT' | 'CUSTOM';

export type AgeingBucketId = 'CURRENT' | 'DAYS_1_30' | 'DAYS_31_60' | 'DAYS_61_90' | 'OVER_90';

export interface BranchOption {
  id: string;
  code: string;
  name: string;
  type: 'All' | 'HeadOffice' | 'Region' | 'Branch' | 'Outlet';
}

export interface DepartmentOption {
  id: string;
  code: string;
  name: string;
}

export interface FinanceActor {
  id: string;
  name: string;
  email: string;
  roleName: string;
  canCreate: boolean;
  canApprove: boolean;
  approvalLimitGhs: number;
  branchId: string;
}

export interface TaxRateComponent {
  id: string;
  code: 'VAT' | 'NHIL' | 'GETFUND' | 'COVID_LEVY' | 'CUSTOM';
  label: string;
  ratePercent: number; // e.g. 15, 2.5, 2.5
  enabled: boolean;
  statutoryRef: string;
}

export interface TaxConfig {
  scheme: TaxSchemeId;
  schemeLabel: string;
  taxInclusive: boolean;
  components: TaxRateComponent[];
  updatedAt: string;
  sourceLabel: string;
}

export interface TaxBreakdownLine {
  code: string;
  label: string;
  ratePercent: number;
  baseAmount: number;
  taxAmount: number;
}

export interface TaxCalculationSummary {
  taxScheme: TaxSchemeId;
  taxInclusive: boolean;
  subtotal: number;
  lines: TaxBreakdownLine[];
  totalTax: number;
  totalAmount: number;
}

export interface InvoiceLineItem {
  id: string;
  workOrderNumber?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
}

export interface CustomerAccount {
  id: string;
  customerNumber: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  contractRef: string;
  branchId: string;
  branchName: string;
  paymentTermsDays: number;
  creditLimit: number;
  activeWorkOrders: number;
  isActive: boolean;
}

export interface CustomerInvoice {
  id: string;
  draftReference: string;
  invoiceNumber: string | null;
  invoiceType: InvoiceType;
  customerId: string;
  customerName: string;
  branchId: string;
  branchName: string;
  workOrderNumber?: string;
  contractRef?: string;
  issueDate: string;
  dueDate: string;
  taxScheme: TaxSchemeId;
  subtotal: number;
  vatAmount: number;
  nhilAmount: number;
  getFundAmount: number;
  otherTaxAmount: number;
  totalAmount: number;
  paidAmount: number;
  creditedAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
  createdByUserId: string;
  createdByName: string;
  approvedByUserId?: string;
  approvedByName?: string;
  sentAt?: string;
  lines: InvoiceLineItem[];
  notes?: string;
}

export interface CreditNoteRecord {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  reason: string;
  subtotal: number;
  totalTax: number;
  totalAmount: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'ISSUED' | 'APPLIED';
  issuedDate: string;
  issuedByName: string;
}

export interface InternalRechargeRecord {
  id: string;
  rechargeNumber: string;
  workOrderNumber: string;
  fromDepartment: string;
  toDepartment: string;
  branchName: string;
  amount: number;
  description: string;
  rechargeDate: string;
  recordedByName: string;
}

export interface VendorAccount {
  id: string;
  code: string;
  registeredName: string;
  vendorType: 'SUPPLIER' | 'CONTRACTOR' | 'SERVICE_PROVIDER';
  contactPerson: string;
  email: string;
  phone: string;
  taxId?: string;
  vatRegistered: boolean;
  paymentTermsDays: number;
  branchId: string;
  branchName: string;
  status: 'ACTIVE' | 'ON_HOLD';
}

export interface SupplierInvoice {
  id: string;
  supplierInvoiceNumber: string;
  vendorId: string;
  vendorName: string;
  poNumber: string;
  grnNumber: string | null;
  branchId: string;
  branchName: string;
  invoiceDate: string;
  dueDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: SupplierInvoiceStatus;
  threeWayMatch: ThreeWayMatchStatus;
  discrepancies: string[];
  createdByUserId: string;
  createdByName: string;
  approvedByUserId?: string;
}

export interface CashBankAccount {
  id: string;
  accountCode: string;
  name: string;
  institution: string;
  accountType: 'BANK_OPERATING' | 'BANK_COLLECTIONS' | 'MOBILE_MONEY' | 'PETTY_CASH';
  branchId: string;
  branchName: string;
  currency: 'GHS';
  openingBalance: number;
  currentBalance: number;
  lastReconciledAt: string;
}

export interface PaymentRecord {
  id: string;
  paymentNumber: string;
  direction: 'INCOMING' | 'OUTGOING';
  counterpartyId: string;
  counterpartyName: string;
  targetDocType: 'CUSTOMER_INVOICE' | 'SUPPLIER_INVOICE';
  targetDocId: string;
  targetDocNumber: string;
  accountId: string;
  accountName: string;
  branchId: string;
  branchName: string;
  paymentDate: string;
  method: PaymentMethod;
  referenceNumber: string;
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  status: 'PENDING_APPROVAL' | 'CLEARED' | 'BOUNCED' | 'REVERSED';
  recordedByUserId: string;
  recordedByName: string;
  approvedByUserId?: string;
  notes?: string;
}

export interface SupportingDocument {
  id: string;
  fileName: string;
  fileType: string;
  sizeLabel: string;
  uploadedAt: string;
}

export interface ExpenseRecord {
  id: string;
  expenseNumber: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  workOrderNumber?: string;
  branchId: string;
  branchName: string;
  departmentId: string;
  departmentName: string;
  vendorName?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  status: ExpenseStatus;
  submittedByUserId: string;
  submittedByName: string;
  approvedByUserId?: string;
  approvedByName?: string;
  rejectionReason?: string;
  documents: SupportingDocument[];
}

export interface BudgetRecord {
  id: string;
  budgetCode: string;
  periodType: 'MONTHLY' | 'ANNUAL';
  periodLabel: string;
  branchId: string;
  branchName: string;
  departmentId: string;
  departmentName: string;
  category: string;
  allocatedAmount: number;
  actualSpent: number;
  committedAmount: number; // open approved POs / pending obligations
  ownerName: string;
  notes?: string;
}

export interface ApprovalQueueItem {
  id: string;
  entityType: ApprovalEntityType;
  entityId: string;
  referenceNumber: string;
  title: string;
  counterpartyOrDept: string;
  branchId: string;
  branchName: string;
  amount: number;
  submittedAt: string;
  makerUserId: string;
  makerUserName: string;
  requiredRole: string;
  status: ApprovalStatus;
  stepLabel: string;
  payloadSummary: string;
}

export interface ApprovalHistoryEntry {
  id: string;
  entityType: ApprovalEntityType;
  referenceNumber: string;
  title: string;
  amount: number;
  makerName: string;
  checkerName: string;
  decision: 'APPROVED' | 'REJECTED';
  reason?: string;
  decidedAt: string;
  branchName: string;
}

export interface MonthlyCashFlowPoint {
  month: string;
  revenue: number;
  expenses: number;
  cashInflow: number;
  cashOutflow: number;
}

export interface FinancialAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  targetWorkspace: FinanceWorkspaceId;
  metricValue?: string;
}

export type BackendSupportStatus = 'live_api_mapped' | 'partial_api' | 'demo_only_gap';

export interface ModuleCapabilityNote {
  workspace: FinanceWorkspaceId;
  label: string;
  status: BackendSupportStatus;
  existingEndpoints: string[];
  missingBackend: string[];
}

export interface QuoteRecord {
  id: string;
  quoteNumber: string;
  title: string;
  description: string;
  customerId: string;
  customerName: string;
  contractId?: string;
  workOrderId?: string;
  branchId: string;
  branchName: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  status: 'DRAFT' | 'APPROVED' | 'ACCEPTED' | 'REJECTED';
  rawStatus?: string;
  createdAt: string;
  validUntil: string;
}

export type QuoteDisplayStatus = 'DRAFT' | 'APPROVED' | 'ACCEPTED' | 'REJECTED' | 'REVISED' | 'EXPIRED' | string;

export function normalizeQuoteStatus(rawStatus: string): QuoteDisplayStatus {
  const upper = String(rawStatus ?? '').toUpperCase();
  if (upper === 'CUSTOMER_ACCEPTED' || upper === 'ACCEPTED') return 'ACCEPTED';
  if (upper === 'CUSTOMER_DECLINED' || upper === 'DECLINED' || upper === 'REJECTED' || upper === 'CANCELLED') return 'REJECTED';
  if (upper === 'APPROVED_INTERNAL' || upper === 'APPROVED' || upper === 'SUBMITTED') return 'APPROVED';
  if (upper === 'DRAFT') return 'DRAFT';
  if (upper === 'REVISED') return 'REVISED';
  if (upper === 'EXPIRED') return 'EXPIRED';
  return rawStatus ? upper : 'DRAFT';
}

export interface FinanceOperatingModeMeta {
  facility: boolean;
  contractor: boolean;
  activeMode: 'facility' | 'contractor' | 'combined';
}

export interface FinanceDataset {
  isDemonstrationData: boolean;
  dataSourceLabel: string;
  branches: BranchOption[];
  departments: DepartmentOption[];
  actors: FinanceActor[];
  taxConfig: TaxConfig;
  customers: CustomerAccount[];
  customerInvoices: CustomerInvoice[];
  quotes: QuoteRecord[];
  creditNotes: CreditNoteRecord[];
  internalRecharges: InternalRechargeRecord[];
  vendors: VendorAccount[];
  supplierInvoices: SupplierInvoice[];
  cashAccounts: CashBankAccount[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  budgets: BudgetRecord[];
  approvalHistory: ApprovalHistoryEntry[];
  monthlySeries: MonthlyCashFlowPoint[];
  capabilities: ModuleCapabilityNote[];
  operatingMode?: FinanceOperatingModeMeta;
}

export interface AgeingBucketSummary {
  bucket: AgeingBucketId;
  label: string;
  count: number;
  amount: number;
  sharePercent: number;
}

export interface FinanceKpiSummary {
  totalRevenue: number;
  totalExpenses: number;
  netOperatingProfit: number;
  profitMarginPercent: number;
  accountsReceivable: number;
  accountsPayable: number;
  outstandingInvoicesCount: number;
  overdueInvoicesCount: number;
  overdueInvoicesAmount: number;
  cashAndBankBalance: number;
  totalBudgetAllocated: number;
  totalBudgetActual: number;
  budgetUtilizationPercent: number;
  pendingApprovalsCount: number;
}

export type FinancialReportId =
  | 'income_statement'
  | 'balance_sheet'
  | 'cash_flow_statement'
  | 'revenue_report'
  | 'expense_report'
  | 'ar_ageing'
  | 'ap_ageing'
  | 'budget_performance'
  | 'tax_report'
  | 'branch_financial';

export interface ReportTableResult {
  reportId: FinancialReportId;
  title: string;
  subtitle: string;
  backendNote: string;
  isPartialBackendGap?: boolean;
  summaryPairs: Array<{ label: string; value: string; tone?: 'default' | 'positive' | 'negative' | 'warning' }>;
  columns: string[];
  rows: Array<Array<string | number>>;
}

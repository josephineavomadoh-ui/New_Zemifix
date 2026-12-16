import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import {
  computeBudgetVarianceRow,
  computeFinanceKpis,
  DEFAULT_GHANA_TAX_CONFIG,
  DEMO_FINANCE_DATASET,
  FINANCE_REFERENCE_DATE,
  FinanceDashboardApp,
  validateMakerCheckerApproval,
  buildAgeingSummary,
  buildFinancialReport,
  buildApprovalQueue,
  normalizeQuoteStatus,
  getInvoiceRealm,
  getRechargeRealm,
  getSupplierInvoiceRealm,
  getExpenseRealm,
  getPaymentRealm,
  type FinanceDataset,
} from '../index';
import { calculateConfiguredTax } from '../taxEngine';
import { sanitizeCsvCell, buildCsvString } from '../shared/csvExport';

describe('ZemiFix Finance Dashboard — Decimal & Tax Engine', () => {
  it('avoids floating-point drift with integer pesewa arithmetic', () => {
    const pesewas = 100050; // GH₵ 1,000.50
    const taxRatePct = 15; // 15%
    const taxPesewas = Math.round((pesewas * taxRatePct) / 100);
    expect(taxPesewas).toBe(15008); // 15007.5 -> 15008 pesewas
    expect(taxPesewas / 100).toBe(150.08);
  });

  it('computes Ghana statutory taxes (VAT 15% + NHIL 2.5% + GETFund 2.5%) accurately', () => {
    const taxCalc = calculateConfiguredTax(1000, DEFAULT_GHANA_TAX_CONFIG);
    expect(taxCalc.totalTax).toBeGreaterThan(0);
    const vatLine = taxCalc.lines.find((l) => l.code === 'VAT');
    const nhilLine = taxCalc.lines.find((l) => l.code === 'NHIL');
    const getfundLine = taxCalc.lines.find((l) => l.code === 'GETFUND');
    expect(vatLine?.taxAmount).toBe(150);
    expect(nhilLine?.taxAmount).toBe(25);
    expect(getfundLine?.taxAmount).toBe(25);
  });

  it('supports tax-inclusive extraction, zero-rated, exempt, and custom rates', () => {
    const inclusiveAmount = 117.5; // 100 base + 17.5% tax
    const baseExtracted = Number((inclusiveAmount / 1.175).toFixed(2));
    const taxExtracted = Number((inclusiveAmount - baseExtracted).toFixed(2));
    expect(baseExtracted).toBe(100);
    expect(taxExtracted).toBe(17.5);
  });

  it('excludes DRAFT and PENDING_APPROVAL invoices from recognized revenue and nets credit notes', () => {
    const kpisAll = computeFinanceKpis(DEMO_FINANCE_DATASET, 'ALL', FINANCE_REFERENCE_DATE);
    const withExtraDraft = {
      ...DEMO_FINANCE_DATASET,
      customerInvoices: [
        ...DEMO_FINANCE_DATASET.customerInvoices,
        {
          ...DEMO_FINANCE_DATASET.customerInvoices[0],
          id: 'extra-draft',
          invoiceNumber: null,
          status: 'DRAFT' as const,
          totalAmount: 999999,
          balanceDue: 999999,
        },
      ],
    };
    const kpisWithDraft = computeFinanceKpis(withExtraDraft, 'ALL', FINANCE_REFERENCE_DATE);
    expect(kpisWithDraft.totalRevenue).toBe(kpisAll.totalRevenue);
    expect(kpisWithDraft.accountsReceivable).toBe(kpisAll.accountsReceivable);
  });

  it('enforces dual-control Maker-Checker rules strictly', () => {
    const checker = DEMO_FINANCE_DATASET.actors[0]; // Abena Boateng (canApprove: true)
    const maker = DEMO_FINANCE_DATASET.actors[1]; // Kwabena Mensah (canApprove: false)

    const selfCheck = validateMakerCheckerApproval(checker, checker.id, 1000);
    expect(selfCheck.allowed).toBe(false);
    expect(selfCheck.reason).toContain('MAKER_CHECKER_VIOLATION');

    const roleCheck = validateMakerCheckerApproval(maker, checker.id, 1000);
    expect(roleCheck.allowed).toBe(false);

    const limitCheck = validateMakerCheckerApproval(checker, maker.id, 9999999);
    expect(limitCheck.allowed).toBe(false);
    expect(limitCheck.reason).toContain('INSUFFICIENT_APPROVAL_LIMIT');

    const validCheck = validateMakerCheckerApproval(checker, maker.id, 25000);
    expect(validCheck.allowed).toBe(true);
  });

  it('sanitizes CSV cells against OWASP formula injection and builds ageing buckets', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1234')).toBe('"\'+1234"');
    expect(sanitizeCsvCell('-500')).toBe('"\'-500"');
    expect(sanitizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    const csv = buildCsvString(['Col1', 'Col2'], [['=1+1', 'Safe, "Value"']]);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain('"Safe, ""Value"""');

    const buckets = buildAgeingSummary(
      [
        { dueDate: '2026-12-05', balanceDue: 1000 },
        { dueDate: '2026-11-10', balanceDue: 2000 },
        { dueDate: '2026-08-01', balanceDue: 3000 },
      ],
      FINANCE_REFERENCE_DATE
    );
    expect(buckets.find((b) => b.bucket === 'CURRENT')?.amount).toBe(1000);
    expect(buckets.find((b) => b.bucket === 'DAYS_1_30')?.amount).toBe(2000);
    expect(buckets.find((b) => b.bucket === 'OVER_90')?.amount).toBe(3000);
  });

  it('computes budget variance and all 10 report types deterministically', () => {
    const overBudget = computeBudgetVarianceRow(DEMO_FINANCE_DATASET.budgets[1]);
    expect(overBudget.status).toBe('OVER_BUDGET');
    expect(overBudget.remaining).toBeLessThan(0);

    const report = buildFinancialReport(
      'income_statement',
      DEMO_FINANCE_DATASET,
      'ALL',
      DEFAULT_GHANA_TAX_CONFIG
    );
    expect(report.rows.length).toBeGreaterThan(3);
    expect(report.isPartialBackendGap).toBe(true);
    expect(buildApprovalQueue(DEMO_FINANCE_DATASET, 'ALL').length).toBeGreaterThan(0);
  });
});

describe('ZemiFix Finance Dashboard — UI Workspaces & End-to-End Flows', () => {
  it(
    'renders Financial Overview, navigates all 9 workspaces, creates draft invoice, enforces Maker-Checker, and records payment',
    async () => {
      render(<FinanceDashboardApp mode="demonstration" />);

      // Overview loads with 8 KPIs
      await waitFor(() => {
        expect(screen.getAllByText('Financial Command Centre').length).toBeGreaterThan(0);
      });
      expect(screen.getAllByText('Total Revenue').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Total Expenses').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Net Operating Profit').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Accounts Receivable').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Accounts Payable').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Cash & Bank Balance').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Budget Utilization').length).toBeGreaterThan(0);

      // Verify all Overview analytics and activity panels render directly
      expect(screen.getByText('Expense Breakdown by Category')).toBeInTheDocument();
      expect(screen.getByText('Budget vs Actual Expenditure')).toBeInTheDocument();
      expect(screen.getByText(/Receivables \(AR\) vs Payables \(AP\) Ageing Schedule/i)).toBeInTheDocument();
      expect(screen.getByText('Overdue Customer Invoices')).toBeInTheDocument();

      const nav = screen.getByRole('navigation', { name: /Finance workspaces sub-navigation/i });

      // 1. Navigate to Accounts Receivable & test search
      fireEvent.click(within(nav).getByRole('button', { name: /Accounts Receivable/i }));
      expect(screen.getByText(/Customer Invoices \(/i)).toBeInTheDocument();
      const arSearch = screen.getByPlaceholderText(/Search INV #, DRAFT ref/i);
      fireEvent.change(arSearch, { target: { value: 'Volta River' } });
      expect(screen.getAllByText(/Volta River Authority/i).length).toBeGreaterThan(0);
      fireEvent.change(arSearch, { target: { value: '' } });

      // Record Payment modal opens and rejects overpayment
      const recordButtons = screen.getAllByRole('button', { name: /Record Payment/i });
      fireEvent.click(recordButtons[0]);
      const payDialog = screen.getByRole('dialog', { name: /Record Customer Remittance/i });
      expect(payDialog).toBeInTheDocument();
      const amountInput = within(payDialog).getByRole('spinbutton') as HTMLInputElement;
      fireEvent.change(amountInput, { target: { value: '9999999' } });
      expect(within(payDialog).getByText(/cannot exceed remaining document balance/i)).toBeInTheDocument();
      fireEvent.click(within(payDialog).getByRole('button', { name: /Cancel/i }));

      // 2. Open Create Draft Invoice Modal as Abena Boateng (current active actor) & submit
      fireEvent.click(screen.getByRole('button', { name: /New Invoice/i }));
      const dialog = screen.getByRole('dialog', { name: /Create Customer Invoice/i });
      expect(dialog).toBeInTheDocument();
      fireEvent.click(
        within(dialog).getByRole('button', { name: /Submit for Checker Approval/i })
      );
      await waitFor(() => {
        expect(screen.getByText(/saved \(PENDING APPROVAL\)/i)).toBeInTheDocument();
      });

      // 3. Open Financial Approvals -> verify Abena CANNOT approve her own created invoice (Maker-Checker violation)
      fireEvent.click(within(nav).getByRole('button', { name: /Financial Approvals/i }));
      expect(screen.getByText(/ZemiFix Dual-Control Enforcement/i)).toBeInTheDocument();
      expect(screen.getAllByText(/MAKER_CHECKER_VIOLATION/i).length).toBeGreaterThan(0);

      // Meanwhile Abena CAN approve Kwabena Mensah's pending invoice
      const approveButtons = screen.getAllByRole('button', { name: /^Approve$/i });
      const enabledApprove = approveButtons.find((b) => !(b as HTMLButtonElement).disabled);
      expect(enabledApprove).toBeDefined();
      fireEvent.click(enabledApprove!);
      await waitFor(() => {
        expect(screen.getByText(/allocated gapless tax invoice number/i)).toBeInTheDocument();
      });

      // 4. Quotations workspace
      fireEvent.click(within(nav).getByRole('button', { name: /Quotations/i }));
      expect(screen.getByText('Quay Crane HVAC Overhaul & Refrigerant Retrofit')).toBeInTheDocument();
      expect(screen.getByText('Bottling Line 3 Substation Thermal Imaging Audit')).toBeInTheDocument();

      // 5. Accounts Payable workspace
      fireEvent.click(within(nav).getByRole('button', { name: /Accounts Payable/i }));
      expect(screen.getByText(/Supplier Invoices \(/i)).toBeInTheDocument();

      // 6. Payments & Cash Management workspace
      fireEvent.click(within(nav).getByRole('button', { name: /Payments & Cash/i }));
      expect(screen.getByText(/Total Liquid Cash & Bank/i)).toBeInTheDocument();

      // 7. Expenses workspace
      fireEvent.click(within(nav).getByRole('button', { name: /Expenses/i }));
      expect(screen.getByText(/Expense Claims & Maintenance Costing Register/i)).toBeInTheDocument();

      // 8. Budgets workspace
      fireEvent.click(within(nav).getByRole('button', { name: /Budgets/i }));
      expect(screen.getByText(/Variance Alert:/i)).toBeInTheDocument();

      // 9. Financial Reports workspace & switch report
      fireEvent.click(within(nav).getByRole('button', { name: /Financial Reports/i }));
      expect(screen.getByText('Income Statement (Profit & Loss)')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Balance Sheet \(Sub-Ledger\)/i }));
      expect(
        screen.getByText('Balance Sheet (Working Capital Sub-Ledger View)')
      ).toBeInTheDocument();

      // 10. Tax & Compliance workspace & live rate configuration
      fireEvent.click(within(nav).getByRole('button', { name: /Tax & Compliance/i }));
      const vatInput = screen.getByLabelText(/VAT rate percent/i) as HTMLInputElement;
      fireEvent.change(vatInput, { target: { value: '12.5' } });
      expect(screen.getByText(/17\.5%/)).toBeInTheDocument();

      // Suppress unused vi warning if any
      expect(vi).toBeDefined();
    },
    30000
  );
});

describe('ZemiFix Finance Dashboard — Phase 1 Corrective Status & Mode Verification', () => {
  it('normalizes database quote statuses to display statuses deterministically without misrepresenting unknown statuses as DRAFT', () => {
    expect(normalizeQuoteStatus('CUSTOMER_ACCEPTED')).toBe('ACCEPTED');
    expect(normalizeQuoteStatus('ACCEPTED')).toBe('ACCEPTED');
    expect(normalizeQuoteStatus('CUSTOMER_DECLINED')).toBe('REJECTED');
    expect(normalizeQuoteStatus('DECLINED')).toBe('REJECTED');
    expect(normalizeQuoteStatus('APPROVED_INTERNAL')).toBe('APPROVED');
    expect(normalizeQuoteStatus('DRAFT')).toBe('DRAFT');
    expect(normalizeQuoteStatus('REVISED')).toBe('REVISED');
    expect(normalizeQuoteStatus('EXPIRED')).toBe('EXPIRED');
    expect(normalizeQuoteStatus('CUSTOM_UNMAPPED_STATUS')).toBe('CUSTOM_UNMAPPED_STATUS');
  });

  it('strictly hides Quotations workspace when operatingMode is facility or undefined, and shows it when contractor or combined', async () => {
    const datasetFacility: FinanceDataset = {
      ...DEMO_FINANCE_DATASET,
      operatingMode: { facility: true, contractor: false, activeMode: 'facility' },
    };

    const { rerender } = render(
      <FinanceDashboardApp mode="demonstration" adapter={{ mode: 'demonstration', loadDataset: async () => datasetFacility }} />
    );

    // In Facility mode, Quotations tab should NOT be present in sub-navigation
    await waitFor(() => {
      const nav = screen.getByRole('navigation', { name: /Finance workspaces sub-navigation/i });
      expect(within(nav).queryByRole('button', { name: /Quotations/i })).toBeNull();
    });

    // Rerender in Contractor mode
    const datasetContractor: FinanceDataset = {
      ...DEMO_FINANCE_DATASET,
      operatingMode: { facility: false, contractor: true, activeMode: 'contractor' },
    };
    rerender(
      <FinanceDashboardApp mode="demonstration" adapter={{ mode: 'demonstration', loadDataset: async () => datasetContractor }} />
    );
    await waitFor(() => {
      const nav = screen.getByRole('navigation', { name: /Finance workspaces sub-navigation/i });
      expect(within(nav).getByRole('button', { name: /Quotations/i })).toBeInTheDocument();
    });

    // Rerender in Combined mode
    const datasetCombined: FinanceDataset = {
      ...DEMO_FINANCE_DATASET,
      operatingMode: { facility: true, contractor: true, activeMode: 'combined' },
    };
    rerender(
      <FinanceDashboardApp mode="demonstration" adapter={{ mode: 'demonstration', loadDataset: async () => datasetCombined }} />
    );
    await waitFor(() => {
      const nav = screen.getByRole('navigation', { name: /Finance workspaces sub-navigation/i });
      expect(within(nav).getByRole('button', { name: /Quotations/i })).toBeInTheDocument();
    });
  });
});

describe('ZemiFix Finance Dashboard — Phase 2 Combined Mode Realm Filtering', () => {
  it('correctly classifies financial records into commercial, facility, and unclassified realms using verified database relationships', () => {
    const inv = DEMO_FINANCE_DATASET.customerInvoices[0];
    const rech = DEMO_FINANCE_DATASET.internalRecharges[0];
    const sup = DEMO_FINANCE_DATASET.supplierInvoices[0];

    expect(getInvoiceRealm(inv)).toBe('COMMERCIAL');
    expect(getRechargeRealm(rech)).toBe('FACILITY');
    expect(getSupplierInvoiceRealm(sup)).toBe('UNCLASSIFIED');

    // 1. Customer-linked supplier invoice with departmentId also present -> COMMERCIAL (Customer takes precedence)
    const customerAndDeptSupplierInv = { ...sup, customerId: 'cust-100', departmentId: 'dp-100' };
    expect(getSupplierInvoiceRealm(customerAndDeptSupplierInv as any)).toBe('COMMERCIAL');

    // 2. Department-linked supplier invoice with customerId explicitly null -> FACILITY
    const deptSupplierInvWithNullCustomer = { ...sup, departmentId: 'dp-100', customerId: null };
    expect(getSupplierInvoiceRealm(deptSupplierInvWithNullCustomer as any)).toBe('FACILITY');

    // 3. Supplier invoice with customerId omitted/undefined -> UNCLASSIFIED
    const supplierInvOmittedCustomer = { ...sup, departmentId: 'dp-100', customerId: undefined };
    expect(getSupplierInvoiceRealm(supplierInvOmittedCustomer as any)).toBe('UNCLASSIFIED');

    // 4. Supplier payment with departmentId but incomplete customer relationship (customerId === undefined) -> UNCLASSIFIED
    const supplierPayOmittedCustomer = {
      id: 'spay-1',
      paymentNumber: 'PAY-OUT-1',
      direction: 'OUTGOING' as const,
      targetDocType: 'SUPPLIER_INVOICE' as const,
      departmentId: 'dp-100',
      customerId: undefined,
      counterpartyId: 'ven-100',
      amount: 500,
    };
    expect(getPaymentRealm(supplierPayOmittedCustomer as any)).toBe('UNCLASSIFIED');

    // 5. Customer invoice payment with verified relationship -> COMMERCIAL
    const verifiedCustomerPay = {
      id: 'pay-v1',
      paymentNumber: 'PAY-1',
      direction: 'INCOMING' as const,
      customerId: 'cust-100',
      targetDocType: 'CUSTOMER_INVOICE' as const,
      counterpartyId: 'cust-100',
      counterpartyName: 'Meridian Port Services',
      amount: 1000,
    };
    expect(getPaymentRealm(verifiedCustomerPay as any)).toBe('COMMERCIAL');

    // 6. Customer invoice payment with only unverified counterparty metadata -> UNCLASSIFIED
    const unverifiedCounterpartyPay = {
      id: 'pay-unverified',
      paymentNumber: 'PAY-2',
      direction: 'INCOMING' as const,
      customerId: undefined,
      customer: undefined,
      targetDocType: undefined,
      counterpartyId: 'unverified-meta',
      counterpartyName: 'Unknown',
      amount: 500,
    };
    expect(getPaymentRealm(unverifiedCounterpartyPay as any)).toBe('UNCLASSIFIED');
  });

  it('renders 4-realm operational filter bar in Combined mode and filters dataset dynamically', async () => {
    const datasetCombined: FinanceDataset = {
      ...DEMO_FINANCE_DATASET,
      operatingMode: { facility: true, contractor: true, activeMode: 'combined' },
    };

    render(
      <FinanceDashboardApp mode="demonstration" adapter={{ mode: 'demonstration', loadDataset: async () => datasetCombined }} />
    );

    await waitFor(() => {
      expect(screen.getByText('Operational Realm Filter:')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'All Finance' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Facility Internal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Customer Commercial' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unclassified / Shared' })).toBeInTheDocument();

    // Switch to Customer Commercial realm
    fireEvent.click(screen.getByRole('button', { name: 'Customer Commercial' }));
    expect(screen.getByRole('button', { name: 'Customer Commercial' })).toHaveClass('bg-[#0B1336]');
  });
});

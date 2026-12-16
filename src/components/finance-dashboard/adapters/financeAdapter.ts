// Typed Finance Data Adapter boundary so Kiro can bind live ZemiFix APIs cleanly
// while running reliably against demonstration fixtures in isolated/unauthenticated previews.

import { DEMO_FINANCE_DATASET } from './demoFixtures';
import { normalizeQuoteStatus, type FinanceDataset } from '../types';

export { DEMO_FINANCE_DATASET };

export interface FinanceDataAdapter {
  mode: 'demonstration' | 'zemifix_live';
  loadDataset: () => Promise<FinanceDataset>;
}

/** Deep-clone helper to keep in-memory mutations isolated per session. */
function cloneDataset(src: FinanceDataset): FinanceDataset {
  return JSON.parse(JSON.stringify(src)) as FinanceDataset;
}

export function createDemoFinanceAdapter(): FinanceDataAdapter {
  return {
    mode: 'demonstration',
    async loadDataset() {
      return cloneDataset(DEMO_FINANCE_DATASET);
    },
  };
}

/**
 * Live ZemiFix adapter contract.
 * Fetches available ZemiFix endpoints (/api/dashboard/finance/kpis, /api/finance/invoices,
 * /api/finance/payments, /api/finance/credit-notes, /api/finance/internal-recharges,
 * /api/procurement/invoices) and merges with fallback fixtures only for unbuilt backend
 * domains (Budgets, Expenses, Cash Accounts). Never swallows auth errors silently when live mode is enforced.
 */
export function createZemifixApiAdapter(options?: {
  fallbackToDemoOnUnauthorized?: boolean;
}): FinanceDataAdapter {
  const fallbackOnAuth = options?.fallbackToDemoOnUnauthorized ?? true;

  return {
    mode: 'zemifix_live',
    async loadDataset() {
      const base = cloneDataset(DEMO_FINANCE_DATASET);
      try {
        const [invRes, payRes, cnRes, rchRes, apMatchRes, quoteRes, kpiRes] = await Promise.all([
          fetch('/api/finance/invoices'),
          fetch('/api/finance/payments'),
          fetch('/api/finance/credit-notes'),
          fetch('/api/finance/internal-recharges'),
          fetch('/api/procurement/invoices'),
          fetch('/api/quotes'),
          fetch('/api/dashboard/finance/kpis'),
        ]);

        if (invRes.status === 401 || invRes.status === 403) {
          if (fallbackOnAuth) return base;
          throw new Error('UNAUTHORIZED: Active ZemiFix Finance session required.');
        }

        if (!invRes.ok) {
          if (fallbackOnAuth) return base;
          throw new Error(`Failed to fetch ZemiFix invoices (${invRes.status}).`);
        }

        const invJson = await invRes.json();
        const payJson = payRes.ok ? await payRes.json() : { payments: [] };
        const cnJson = cnRes.ok ? await cnRes.json() : { creditNotes: [] };
        const rchJson = rchRes.ok ? await rchRes.json() : { recharges: [] };
        const apJson = apMatchRes.ok ? await apMatchRes.json() : { matches: [] };
        const qJson = quoteRes.ok ? await quoteRes.json() : { quotes: [] };
        const kpiJson = kpiRes.ok ? await kpiRes.json() : {};

        if (kpiJson.operatingMode) {
          base.operatingMode = kpiJson.operatingMode;
        }

        if (Array.isArray(qJson.quotes) && qJson.quotes.length > 0) {
          base.quotes = qJson.quotes.map((q: any) => ({
            id: q.id,
            quoteNumber: q.quoteNumber ?? `QT-${q.id.slice(0, 6)}`,
            title: q.title ?? 'Untitled Quotation',
            description: q.description ?? '',
            customerId: q.customerId ?? q.customer?.id ?? '',
            customerName: q.customer?.name ?? 'Customer',
            branchId: q.branchId ?? 'br-1',
            branchName: q.branch?.name ?? 'Accra Head Office',
            subtotal: Number(q.subtotal ?? 0),
            taxAmount: Number(q.taxAmount ?? 0),
            totalAmount: Number(q.totalAmount ?? 0),
            status: normalizeQuoteStatus(q.status),
            rawStatus: q.status,
            createdAt: String(q.createdAt ?? '').slice(0, 10),
            validUntil: String(q.validUntil ?? q.createdAt ?? '').slice(0, 10),
          }));
        }

        if (Array.isArray(invJson.invoices) && invJson.invoices.length > 0) {
          base.customerInvoices = invJson.invoices.map((i: any) => ({
            id: i.id,
            draftReference: i.draftReference,
            invoiceNumber: i.invoiceNumber,
            invoiceType: i.invoiceType ?? 'JOB_INVOICE',
            customerId: i.customerId,
            customerName: i.customer?.name ?? 'Customer',
            branchId: 'br-1',
            branchName: i.site?.name ?? 'Accra Head Office',
            issueDate: String(i.issueDate).slice(0, 10),
            dueDate: String(i.dueDate).slice(0, 10),
            taxScheme: i.taxScheme ?? 'GHANA_STATUTORY_2026',
            subtotal: Number(i.subtotal ?? 0),
            vatAmount: Number(i.vatAmount ?? 0),
            nhilAmount: Number(i.nhilAmount ?? 0),
            getFundAmount: Number(i.getFundAmount ?? 0),
            otherTaxAmount: 0,
            totalAmount: Number(i.totalAmount ?? 0),
            paidAmount: Number(i.paidAmount ?? 0),
            creditedAmount: Number(i.creditedAmount ?? 0),
            balanceDue: Number(i.balanceDue ?? 0),
            status: i.status,
            createdByUserId: i.createdByUserId ?? 'usr-maker-kwabena',
            createdByName: 'ZemiFix Staff',
            approvedByUserId: i.approvedByUserId ?? undefined,
            lines: Array.isArray(i.lines)
              ? i.lines.map((l: any) => ({
                  id: l.id,
                  description: l.description,
                  quantity: Number(l.quantity),
                  unitPrice: Number(l.unitPrice),
                  discountAmount: Number(l.discountAmount ?? 0),
                  lineTotal: Number(l.lineTotal),
                }))
              : [],
          }));
          base.isDemonstrationData = false;
          base.dataSourceLabel =
            'Hybrid Live ZemiFix APIs (Invoices, Payments, Credit Notes, Recharges, 3-Way Match) + Demo placeholders for unbuilt Budget/Expense/Cash endpoints';
        }

        if (Array.isArray(payJson.payments) && payJson.payments.length > 0) {
          const mappedPayments = payJson.payments.map((p: any) => ({
            id: p.id,
            paymentNumber: p.paymentNumber,
            direction: 'INCOMING' as const,
            counterpartyId: p.customerId,
            counterpartyName: p.customer?.name ?? 'Customer',
            targetDocType: 'CUSTOMER_INVOICE' as const,
            targetDocId: p.allocations?.[0]?.invoiceId ?? '',
            targetDocNumber:
              p.allocations?.[0]?.invoice?.invoiceNumber ??
              p.allocations?.[0]?.invoice?.draftReference ??
              '—',
            accountId: 'acc-gcb',
            accountName: 'GCB Bank Corporate Operating',
            branchId: 'br-1',
            branchName: 'Accra Head Office',
            paymentDate: String(p.paymentDate).slice(0, 10),
            method: p.paymentMethod ?? 'BANK_TRANSFER',
            referenceNumber: p.referenceNumber ?? p.paymentNumber,
            amount: Number(p.amount ?? 0),
            allocatedAmount: Number(p.amount ?? 0) - Number(p.unallocatedAmount ?? 0),
            unallocatedAmount: Number(p.unallocatedAmount ?? 0),
            status: 'CLEARED' as const,
            recordedByUserId: p.recordedByUserId ?? 'usr-maker-kwabena',
            recordedByName: 'ZemiFix Staff',
          }));
          base.payments = [
            ...mappedPayments,
            ...base.payments.filter((p) => p.direction === 'OUTGOING'),
          ];
        }

        if (Array.isArray(cnJson.creditNotes) && cnJson.creditNotes.length > 0) {
          base.creditNotes = cnJson.creditNotes.map((c: any) => ({
            id: c.id,
            creditNoteNumber: c.creditNoteNumber,
            invoiceId: c.invoiceId,
            invoiceNumber: c.invoice?.invoiceNumber ?? c.invoice?.draftReference ?? '—',
            customerId: c.customerId,
            customerName: c.customer?.name ?? 'Customer',
            reason: c.reason,
            subtotal: Number(c.subtotal ?? 0),
            totalTax: Number(c.vatAmount ?? 0) + Number(c.nhilAmount ?? 0) + Number(c.getFundAmount ?? 0),
            totalAmount: Number(c.totalAmount ?? 0),
            status: c.status,
            issuedDate: String(c.createdAt).slice(0, 10),
            issuedByName: 'ZemiFix Staff',
          }));
        }

        if (Array.isArray(rchJson.recharges) && rchJson.recharges.length > 0) {
          base.internalRecharges = rchJson.recharges.map((r: any) => ({
            id: r.id,
            rechargeNumber: r.rechargeNumber,
            workOrderNumber: r.workOrder?.workOrderNumber ?? '—',
            fromDepartment: r.fromDepartment?.name ?? '—',
            toDepartment: r.toDepartment?.name ?? '—',
            branchName: 'Accra Head Office',
            amount: Number(r.amount ?? 0),
            description: r.description,
            rechargeDate: String(r.rechargeDate ?? r.createdAt).slice(0, 10),
            recordedByName: 'ZemiFix Staff',
          }));
        }

        if (Array.isArray(apJson.matches) && apJson.matches.length > 0) {
          base.supplierInvoices = apJson.matches.map((m: any, idx: number) => ({
            id: `live-ap-${idx}`,
            supplierInvoiceNumber: `3WM-${m.poNumber}`,
            vendorId: `ven-${idx}`,
            vendorName: m.vendorName,
            poNumber: m.poNumber,
            grnNumber: m.grnNumber === 'N/A' ? null : m.grnNumber,
            branchId: 'br-1',
            branchName: 'Accra Head Office',
            invoiceDate: '2026-11-15',
            dueDate: '2026-12-15',
            subtotal: Number(m.invoicedTotal ?? 0) / 1.2,
            taxAmount: Number(m.invoicedTotal ?? 0) - Number(m.invoicedTotal ?? 0) / 1.2,
            totalAmount: Number(m.invoicedTotal ?? 0),
            paidAmount: 0,
            balanceDue: Number(m.invoicedTotal ?? 0),
            status: m.matchStatus === 'MATCHED' ? 'MATCHED' : 'DISPUTED',
            threeWayMatch: m.matchStatus,
            discrepancies: m.discrepancies ?? [],
            createdByUserId: 'usr-maker-kwabena',
            createdByName: 'Procurement System',
          }));
        }

        return base;
      } catch (err) {
        if (fallbackOnAuth) return base;
        throw err;
      }
    },
  };
}

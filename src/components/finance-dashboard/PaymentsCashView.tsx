'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Landmark,
  Plus,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { filterByBranch } from './financeAnalytics';
import { formatGhs, formatShortDate, sumMoney } from './money';
import { downloadCsvFile } from './shared/csvExport';
import {
  FinanceCapabilityBanner,
  FinanceEmptyState,
  FinancePagination,
  FinanceStatusBadge,
  FinanceToolbar,
} from './shared/FinanceUi';
import type { CashBankAccount, FinanceDataset, PaymentRecord } from './types';

interface PaymentsCashViewProps {
  dataset: FinanceDataset;
  selectedBranchId: string;
  globalSearch: string;
  onRecordPayment: (direction?: 'INCOMING' | 'OUTGOING') => void;
}

type PaymentsTab = 'transactions' | 'allocations' | 'accounts';

export const PaymentsCashView: React.FC<PaymentsCashViewProps> = ({
  dataset,
  selectedBranchId,
  globalSearch,
  onRecordPayment,
}) => {
  const [tab, setTab] = useState<PaymentsTab>('transactions');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'INCOMING' | 'OUTGOING'>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const cap = dataset.capabilities.find((c) => c.workspace === 'payments');
  const query = (search || globalSearch).trim().toLowerCase();

  const scopedAccounts = useMemo(
    () => filterByBranch(dataset.cashAccounts, selectedBranchId),
    [dataset.cashAccounts, selectedBranchId]
  );

  const scopedPayments = useMemo(
    () => filterByBranch(dataset.payments, selectedBranchId),
    [dataset.payments, selectedBranchId]
  );

  const filteredPayments = useMemo(() => {
    return scopedPayments
      .filter((p) => {
        if (directionFilter !== 'ALL' && p.direction !== directionFilter) return false;
        if (methodFilter !== 'ALL' && p.method !== methodFilter) return false;
        if (accountFilter !== 'ALL' && p.accountId !== accountFilter) return false;
        if (query) {
          const hay = `${p.paymentNumber} ${p.counterpartyName} ${p.targetDocNumber} ${p.referenceNumber} ${p.accountName}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [scopedPayments, directionFilter, methodFilter, accountFilter, query]);

  const pagedPayments = filteredPayments.slice((page - 1) * pageSize, page * pageSize);

  const totalCashBalance = sumMoney(scopedAccounts.map((a) => a.currentBalance));
  const clearedInflows = sumMoney(
    scopedPayments
      .filter((p) => p.direction === 'INCOMING' && p.status === 'CLEARED')
      .map((p) => p.amount)
  );
  const clearedOutflows = sumMoney(
    scopedPayments
      .filter((p) => p.direction === 'OUTGOING' && p.status === 'CLEARED')
      .map((p) => p.amount)
  );
  const pendingOutflows = sumMoney(
    scopedPayments
      .filter((p) => p.direction === 'OUTGOING' && p.status === 'PENDING_APPROVAL')
      .map((p) => p.amount)
  );

  const handleExport = () => {
    downloadCsvFile(
      'zemifix_payments_cash_ledger.csv',
      [
        'Payment #',
        'Direction',
        'Counterparty',
        'Target Doc',
        'Account',
        'Date',
        'Method',
        'Reference',
        'Amount (GHS)',
        'Allocated (GHS)',
        'Status',
      ],
      filteredPayments.map((p) => [
        p.paymentNumber,
        p.direction,
        p.counterpartyName,
        p.targetDocNumber,
        p.accountName,
        p.paymentDate,
        p.method,
        p.referenceNumber,
        p.amount.toFixed(2),
        p.allocatedAmount.toFixed(2),
        p.status,
      ])
    );
  };

  const renderAccountIcon = (type: CashBankAccount['accountType']) => {
    if (type === 'MOBILE_MONEY') return <Smartphone className="h-4 w-4 text-[#FF5B00]" />;
    if (type === 'PETTY_CASH') return <Wallet className="h-4 w-4 text-emerald-700" />;
    return <Landmark className="h-4 w-4 text-[#0B1336]" />;
  };

  return (
    <div className="space-y-4">
      {cap && (
        <FinanceCapabilityBanner
          status={cap.status}
          existingEndpoints={cap.existingEndpoints}
          missingBackend={cap.missingBackend}
        />
      )}

      {/* Cash & Bank Account Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {scopedAccounts.map((acc) => (
          <div
            key={acc.id}
            className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold text-slate-400">
                  {acc.accountCode} · {acc.institution}
                </p>
                <h3 className="mt-0.5 truncate text-xs font-bold text-[#0B1336]">
                  {acc.name}
                </h3>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC]">
                {renderAccountIcon(acc.accountType)}
              </span>
            </div>

            <div className="mt-3">
              <p className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
                {formatGhs(acc.currentBalance)}
              </p>
              <p className="mt-1 text-[10px] text-slate-500">
                {acc.branchName} · Reconciled {formatShortDate(acc.lastReconciledAt.slice(0, 10))}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Treasury Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total Liquid Cash & Bank
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0B1336] tabular-nums">
            {formatGhs(totalCashBalance)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Cleared Incoming Collections
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            +{formatGhs(clearedInflows)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Cleared Disbursements
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-[#0F172A] tabular-nums">
            -{formatGhs(clearedOutflows)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Awaiting Dual-Control Sign-Off
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {formatGhs(pendingOutflows)}
          </p>
        </div>
      </div>

      {/* Main Ledger Card */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 pt-2">
          <nav className="-mb-px flex flex-wrap gap-1" aria-label="Payments and cash views">
            {[
              { id: 'transactions', label: `Transaction History (${filteredPayments.length})` },
              { id: 'allocations', label: 'Payment Allocations' },
              { id: 'accounts', label: `Bank & MoMo Register (${scopedAccounts.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as PaymentsTab)}
                className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'border-[#FF5B00] text-[#0B1336]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => onRecordPayment('OUTGOING')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B1336] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1336] hover:bg-slate-50"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Disburse Supplier
            </button>
            <button
              type="button"
              onClick={() => onRecordPayment('INCOMING')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5B00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E65200]"
            >
              <Plus className="h-3.5 w-3.5" />
              Record Collection
            </button>
          </div>
        </div>

        {tab === 'transactions' && (
          <>
            <FinanceToolbar
              search={search}
              onSearchChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              searchPlaceholder="Search payment #, counterparty, ref #, invoice…"
            >
              <select
                aria-label="Filter by direction"
                value={directionFilter}
                onChange={(e) => {
                  setDirectionFilter(e.target.value as 'ALL' | 'INCOMING' | 'OUTGOING');
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="ALL">All Flows (In & Out)</option>
                <option value="INCOMING">Incoming Collections</option>
                <option value="OUTGOING">Outgoing Disbursements</option>
              </select>
              <select
                aria-label="Filter by payment method"
                value={methodFilter}
                onChange={(e) => {
                  setMethodFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="ALL">All Methods</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="MOBILE_MONEY">Mobile Money</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </select>
              <select
                aria-label="Filter by cash account"
                value={accountFilter}
                onChange={(e) => {
                  setAccountFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="ALL">All Accounts</option>
                {dataset.cashAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </FinanceToolbar>

            {filteredPayments.length === 0 ? (
              <FinanceEmptyState
                icon={Landmark}
                title="No payment transactions found"
                description="Adjust filter criteria or record a customer collection or supplier payment."
                actionLabel="Record Collection"
                onAction={() => onRecordPayment('INCOMING')}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Payment #</th>
                        <th className="px-4 py-3">Flow & Counterparty</th>
                        <th className="px-4 py-3">Allocated To</th>
                        <th className="px-4 py-3">Bank / Wallet Account</th>
                        <th className="px-4 py-3">Date & Method</th>
                        <th className="px-4 py-3 text-right">Amount (GHS)</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedPayments.map((p: PaymentRecord) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-mono font-bold text-[#0B1336]">
                              {p.paymentNumber}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {p.referenceNumber}
                            </p>
                          </td>
                          <td className="max-w-[210px] px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              {p.direction === 'INCOMING' ? (
                                <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                              )}
                              <span className="truncate font-semibold text-[#0F172A]">
                                {p.counterpartyName}
                              </span>
                            </div>
                            <p className="pl-5 text-[10px] text-slate-500">{p.branchName}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                            {p.targetDocNumber}
                          </td>
                          <td className="max-w-[180px] truncate px-4 py-3 text-slate-600">
                            {p.accountName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <p className="text-slate-700">{formatShortDate(p.paymentDate)}</p>
                            <p className="text-[10px] text-slate-400">
                              {p.method.replace(/_/g, ' ')}
                            </p>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums ${
                              p.direction === 'INCOMING' ? 'text-emerald-700' : 'text-[#0B1336]'
                            }`}
                          >
                            {p.direction === 'INCOMING' ? '+' : '-'}
                            {formatGhs(p.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <FinanceStatusBadge status={p.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <FinancePagination
                  page={page}
                  pageSize={pageSize}
                  totalItems={filteredPayments.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )}

        {tab === 'allocations' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Payment #</th>
                  <th className="px-4 py-3">Target Document</th>
                  <th className="px-4 py-3">Counterparty</th>
                  <th className="px-4 py-3 text-right">Total Paid</th>
                  <th className="px-4 py-3 text-right">Allocated</th>
                  <th className="px-4 py-3 text-right">Unallocated Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">
                      {p.paymentNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {p.targetDocNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {p.counterpartyName}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatGhs(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatGhs(p.allocatedAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                      {formatGhs(p.unallocatedAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'accounts' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Account Code</th>
                  <th className="px-4 py-3">Account Title</th>
                  <th className="px-4 py-3">Institution</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Opening Balance</th>
                  <th className="px-4 py-3 text-right">Current Balance</th>
                  <th className="px-4 py-3">Last Reconciled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedAccounts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">
                      {a.accountCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0F172A]">{a.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.institution}</td>
                    <td className="px-4 py-3 text-slate-600">{a.branchName}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                      {formatGhs(a.openingBalance)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#0B1336] tabular-nums">
                      {formatGhs(a.currentBalance)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatShortDate(a.lastReconciledAt.slice(0, 10))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

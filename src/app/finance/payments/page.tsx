'use client';

import React from 'react';
import { Shell } from '@/src/components/layout/Shell';
import { FinanceDashboardApp } from '@/src/components/finance-dashboard';

export default function FinancePaymentsPage() {
  return (
    <Shell>
      <FinanceDashboardApp mode="zemifix_live" initialWorkspace="payments" />
    </Shell>
  );
}

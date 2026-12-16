'use client';

import React from 'react';
import { Shell } from '@/src/components/layout/Shell';
import { FinanceDashboardApp } from '@/src/components/finance-dashboard';

export default function FinanceCustomersPage() {
  return (
    <Shell>
      <FinanceDashboardApp mode="zemifix_live" initialWorkspace="receivables" />
    </Shell>
  );
}

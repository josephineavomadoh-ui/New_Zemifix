'use client';

import React from 'react';
import {
  FinanceDashboardApp,
  type FinanceWorkspaceId,
} from '@/src/components/finance-dashboard';

export interface FinanceDashboardViewProps {
  initialWorkspace?: FinanceWorkspaceId;
}

export const FinanceDashboardView: React.FC<FinanceDashboardViewProps> = ({
  initialWorkspace = 'overview',
}) => {
  return <FinanceDashboardApp mode="zemifix_live" initialWorkspace={initialWorkspace} />;
};

export default FinanceDashboardView;

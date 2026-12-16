'use client';

import React from 'react';
import { PlatformAdminShell } from './layout/PlatformAdminShell';
import { PlatformAdminProvider, usePlatformAdmin } from './store';
import { AuditComplianceView } from './views/AuditComplianceView';
import { BillingPaymentsView } from './views/BillingPaymentsView';
import { CompaniesTenantsView } from './views/CompaniesTenantsView';
import { ExecutiveInsightsView } from './views/ExecutiveInsightsView';
import { GlobalConfigurationView } from './views/GlobalConfigurationView';
import { PlatformOverviewView } from './views/PlatformOverviewView';
import { PlatformUsersView } from './views/PlatformUsersView';
import { RolesPermissionsView } from './views/RolesPermissionsView';
import { SecurityCentreView } from './views/SecurityCentreView';
import { SubscriptionsPlansView } from './views/SubscriptionsPlansView';
import { SupportIncidentsView } from './views/SupportIncidentsView';
import { SystemHealthView } from './views/SystemHealthView';
import { TenantOnboardingView } from './views/TenantOnboardingView';
import { TenantOperationsView } from './views/TenantOperationsView';

function WorkspaceRouter() {
  const { activeWorkspace } = usePlatformAdmin();

  switch (activeWorkspace) {
    case 'overview':
      return <PlatformOverviewView />;
    case 'executive-insights':
      return <ExecutiveInsightsView />;
    case 'tenants':
      return <CompaniesTenantsView />;
    case 'onboarding':
      return <TenantOnboardingView />;
    case 'tenant-ops':
      return <TenantOperationsView />;
    case 'subscriptions':
      return <SubscriptionsPlansView />;
    case 'billing':
      return <BillingPaymentsView />;
    case 'platform-users':
      return <PlatformUsersView />;
    case 'roles-permissions':
      return <RolesPermissionsView />;
    case 'system-health':
      return <SystemHealthView />;
    case 'security':
      return <SecurityCentreView />;
    case 'support':
      return <SupportIncidentsView />;
    case 'audit':
      return <AuditComplianceView />;
    case 'configuration':
      return <GlobalConfigurationView />;
    default:
      return <PlatformOverviewView />;
  }
}

export function PlatformAdminCommandCenter() {
  return (
    <PlatformAdminProvider>
      <PlatformAdminShell>
        <WorkspaceRouter />
      </PlatformAdminShell>
    </PlatformAdminProvider>
  );
}

import React, { useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRightLeft,
  BarChart3,
  BookmarkCheck,
  Boxes,
  Inbox,
  LayoutDashboard,
  PackageCheck,
  PackageMinus,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDashboardSubNav, FallbackSubNav, DashboardSubNavProvider } from '@/src/lib/dashboard-subnav-context';
import { StorekeeperProvider, useStorekeeper } from '@/src/components/storekeeper/store';
import { StorekeeperTopbar } from './layout/StorekeeperTopbar';
import { ItemDetailsDrawer } from './modals/ItemDetailsDrawer';
import { ItemFormModal } from './modals/ItemFormModal';
import { PrintDocumentModal, ToastBannerContainer } from './shared/StorekeeperUI';
import { GoodsReceivingView } from './views/GoodsReceivingView';
import { OverviewDashboard } from './views/OverviewDashboard';
import { ReportsAnalyticsView } from './views/ReportsAnalyticsView';
import { RequisitionsView } from './views/RequisitionsView';
import { ReservationsView } from './views/ReservationsView';
import { StockAdjustmentsView } from './views/StockAdjustmentsView';
import { StockIssuesView } from './views/StockIssuesView';
import { StockManagementView } from './views/StockManagementView';
import { StockTransfersView } from './views/StockTransfersView';
import { SuppliersProcurementView } from './views/SuppliersProcurementView';
import type { StorekeeperSectionId } from './types';

interface StorekeeperNavSection {
  id: StorekeeperSectionId;
  label: string;
  icon: LucideIcon;
  badgeKey?: keyof ReturnType<typeof useStorekeeper>['badgeCounts'];
}

const STOREKEEPER_SECTIONS: StorekeeperNavSection[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'stock_management', label: 'Stock Management', icon: Boxes, badgeKey: 'lowAndOutStock' },
  { id: 'goods_receiving', label: 'Goods Receiving', icon: PackageCheck, badgeKey: 'pendingReceipts' },
  { id: 'stock_issues', label: 'Stock Issues', icon: PackageMinus },
  { id: 'stock_transfers', label: 'Stock Transfers', icon: ArrowRightLeft, badgeKey: 'pendingTransfers' },
  { id: 'stock_adjustments', label: 'Stock Adjustments', icon: SlidersHorizontal, badgeKey: 'pendingAdjustments' },
  { id: 'requisitions', label: 'Requisitions', icon: Inbox, badgeKey: 'pendingRequisitions' },
  { id: 'reservations', label: 'Reservations', icon: BookmarkCheck, badgeKey: 'activeReservations' },
  { id: 'suppliers_procurement', label: 'Suppliers & Procurement', icon: Truck },
  { id: 'reports_analytics', label: 'Reports & Analytics', icon: BarChart3 },
];

function StorekeeperWorkspaceSync() {
  const { navigateTo } = useStorekeeper();
  const searchParams = useSearchParams();
  const paramWorkspace = searchParams?.get('workspace') as StorekeeperSectionId | null;

  useEffect(() => {
    if (paramWorkspace && STOREKEEPER_SECTIONS.some((s) => s.id === paramWorkspace)) {
      navigateTo(paramWorkspace);
    }
  }, [paramWorkspace, navigateTo]);

  return null;
}

const StorekeeperWorkspaceShell: React.FC = () => {
  const {
    activeSection,
    navigateTo,
    badgeCounts,
    printDocument,
    closePrintDocument,
    toasts,
    dismissToast,
  } = useStorekeeper();

  const { setSubNavConfig } = useDashboardSubNav();

  const storekeeperSubNavItems = useMemo(() => {
    return STOREKEEPER_SECTIONS.map((sec) => ({
      id: sec.id,
      label: sec.label,
      icon: sec.icon,
      count: sec.badgeKey ? badgeCounts[sec.badgeKey] : 0,
    }));
  }, [badgeCounts]);

  useEffect(() => {
    setSubNavConfig({
      navAriaLabel: 'Storekeeper workspaces sub-navigation',
      sectionTitle: 'INVENTORY WORKSPACES',
      items: storekeeperSubNavItems,
      activeId: activeSection,
      onSelect: (id) => navigateTo(id as StorekeeperSectionId),
    });
  }, [activeSection, storekeeperSubNavItems, navigateTo, setSubNavConfig]);

  const renderSection = () => {
    switch (activeSection) {
      case 'overview':
        return <OverviewDashboard />;
      case 'stock_management':
        return <StockManagementView />;
      case 'goods_receiving':
        return <GoodsReceivingView />;
      case 'stock_issues':
        return <StockIssuesView />;
      case 'stock_transfers':
        return <StockTransfersView />;
      case 'stock_adjustments':
        return <StockAdjustmentsView />;
      case 'requisitions':
        return <RequisitionsView />;
      case 'reservations':
        return <ReservationsView />;
      case 'suppliers_procurement':
        return <SuppliersProcurementView />;
      case 'reports_analytics':
        return <ReportsAnalyticsView />;
      default:
        return <OverviewDashboard />;
    }
  };

  return (
    <div className="min-h-full space-y-4">
      <Suspense fallback={null}>
        <StorekeeperWorkspaceSync />
      </Suspense>
      <FallbackSubNav
        navAriaLabel="Storekeeper workspaces sub-navigation"
        items={storekeeperSubNavItems}
        activeId={activeSection}
        onSelect={(id) => navigateTo(id as StorekeeperSectionId)}
      />

      {/* Topbar Command Header */}
      <StorekeeperTopbar onOpenMobileSidebar={() => {}} />

      {/* Main Active Workspace Content Viewport */}
      <main className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            {renderSection()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Cross-module Drawers, Modals & Notifications */}
      <ItemDetailsDrawer />
      <ItemFormModal />
      <PrintDocumentModal doc={printDocument} onClose={closePrintDocument} />
      <ToastBannerContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export const StorekeeperCommandCenter: React.FC = () => {
  return (
    <DashboardSubNavProvider>
      <StorekeeperProvider>
        <StorekeeperWorkspaceShell />
      </StorekeeperProvider>
    </DashboardSubNavProvider>
  );
};

'use client';

import React, { useState } from 'react';
import {
  ArrowRightLeft,
  BarChart3,
  BookmarkCheck,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  LayoutDashboard,
  PackageCheck,
  PackageMinus,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ZemifixLogo } from '@/src/components/ui/ZemifixLogo';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { StorekeeperSectionId, StorekeeperSubViewId } from '@/src/components/storekeeper/types';

interface SubNavItem {
  id: StorekeeperSubViewId;
  label: string;
}

interface NavGroupConfig {
  id: StorekeeperSectionId;
  label: string;
  icon: LucideIcon;
  badgeKey?: keyof ReturnType<typeof useStorekeeper>['badgeCounts'];
  items: SubNavItem[];
}

const STOREKEEPER_NAV: NavGroupConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [{ id: 'executive_overview', label: 'Executive Dashboard' }],
  },
  {
    id: 'stock_management',
    label: 'Stock Management',
    icon: Boxes,
    badgeKey: 'lowAndOutStock',
    items: [
      { id: 'product_catalogue', label: 'Product Catalogue' },
      { id: 'stock_levels', label: 'Stock Levels' },
      { id: 'categories', label: 'Categories' },
      { id: 'units_of_measure', label: 'Units of Measure' },
      { id: 'warehouse_locations', label: 'Warehouse Locations' },
    ],
  },
  {
    id: 'goods_receiving',
    label: 'Goods Receiving',
    icon: PackageCheck,
    badgeKey: 'pendingReceipts',
    items: [
      { id: 'expected_deliveries', label: 'Expected Deliveries' },
      { id: 'po_receiving', label: 'Purchase Order Receiving' },
      { id: 'goods_received_notes', label: 'Goods Received Notes' },
      { id: 'receiving_history', label: 'Receiving History' },
      { id: 'receiving_discrepancies', label: 'Receiving Discrepancies' },
    ],
  },
  {
    id: 'stock_issues',
    label: 'Stock Issues',
    icon: PackageMinus,
    items: [
      { id: 'issue_stock', label: 'Issue Stock' },
      { id: 'work_order_issues', label: 'Work Order Issues' },
      { id: 'technician_issues', label: 'Technician Issues' },
      { id: 'issue_history', label: 'Issue History' },
    ],
  },
  {
    id: 'stock_transfers',
    label: 'Stock Transfers',
    icon: ArrowRightLeft,
    badgeKey: 'pendingTransfers',
    items: [
      { id: 'new_transfer', label: 'New Transfer' },
      { id: 'pending_transfers', label: 'Pending Transfers' },
      { id: 'transfer_tracking', label: 'Transfer Tracking' },
      { id: 'transfer_history', label: 'Transfer History' },
    ],
  },
  {
    id: 'stock_adjustments',
    label: 'Stock Adjustments',
    icon: SlidersHorizontal,
    badgeKey: 'pendingAdjustments',
    items: [
      { id: 'new_adjustment', label: 'New Adjustment' },
      { id: 'pending_approvals', label: 'Pending Approvals' },
      { id: 'adjustment_history', label: 'Adjustment History' },
    ],
  },
  {
    id: 'requisitions',
    label: 'Requisitions',
    icon: Inbox,
    badgeKey: 'pendingRequisitions',
    items: [
      { id: 'requisition_inbox', label: 'Requisition Inbox' },
      { id: 'pending_requests', label: 'Pending Requests' },
      { id: 'approved_requests', label: 'Approved Requests' },
      { id: 'fulfilled_requests', label: 'Fulfilled Requests' },
      { id: 'rejected_requests', label: 'Rejected Requests' },
    ],
  },
  {
    id: 'reservations',
    label: 'Reservations',
    icon: BookmarkCheck,
    badgeKey: 'activeReservations',
    items: [
      { id: 'reserved_stock', label: 'Reserved Stock' },
      { id: 'work_order_reservations', label: 'Work Order Reservations' },
      { id: 'reservation_history', label: 'Reservation History' },
    ],
  },
  {
    id: 'suppliers_procurement',
    label: 'Suppliers & Procurement',
    icon: Truck,
    items: [
      { id: 'purchase_orders', label: 'Purchase Orders' },
      { id: 'procurement_expected_deliveries', label: 'Expected Deliveries' },
      { id: 'supplier_directory', label: 'Supplier Directory' },
    ],
  },
  {
    id: 'reports_analytics',
    label: 'Reports & Analytics',
    icon: BarChart3,
    items: [
      { id: 'report_valuation', label: 'Stock Valuation' },
      { id: 'report_movement', label: 'Stock Movement' },
      { id: 'report_consumption', label: 'Consumption Analysis' },
      { id: 'report_ageing', label: 'Inventory Ageing' },
      { id: 'report_reorder', label: 'Reorder Report' },
      { id: 'report_reconciliation', label: 'Stock Reconciliation' },
    ],
  },
];

export const StorekeeperSidebar: React.FC<{
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}> = ({ collapsed, onToggleCollapse, mobileOpen = false, onCloseMobile }) => {
  const { activeSection, activeSubView, navigateTo, badgeCounts } = useStorekeeper();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    overview: true,
    stock_management: true,
    goods_receiving: true,
    stock_issues: true,
    stock_transfers: false,
    stock_adjustments: false,
    requisitions: true,
    reservations: false,
    suppliers_procurement: false,
    reports_analytics: false,
  });

  const handleGroupClick = (group: NavGroupConfig) => {
    if (collapsed) {
      navigateTo(group.id, group.items[0].id);
      onCloseMobile?.();
      return;
    }
    if (group.items.length === 1) {
      navigateTo(group.id, group.items[0].id);
      onCloseMobile?.();
      return;
    }
    setExpanded((prev) => ({ ...prev, [group.id]: !(prev[group.id] ?? false) }));
    if (activeSection !== group.id) {
      navigateTo(group.id, group.items[0].id);
    }
  };

  const handleSubItemClick = (section: StorekeeperSectionId, subView: StorekeeperSubViewId) => {
    navigateTo(section, subView);
    onCloseMobile?.();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#080E29] text-white border-r border-white/10">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#080E29] px-3">
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <ZemifixLogo variant="full" size="sm" theme="light" />
            <span className="rounded bg-[#FF5B00] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
              Stores
            </span>
          </div>
        )}
        {collapsed && (
          <div className="mx-auto">
            <ZemifixLogo variant="icon-only" size="sm" theme="light" />
          </div>
        )}
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse Storekeeper sidebar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {collapsed && (
        <div className="border-b border-white/10 p-1.5 flex justify-center bg-[#080E29]">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand Storekeeper sidebar"
            className="flex h-7 w-full items-center justify-center rounded border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <nav aria-label="Storekeeper modules" className="min-h-0 flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {STOREKEEPER_NAV.map((group) => {
          const Icon = group.icon;
          const isSectionActive = activeSection === group.id;
          const isSingleItem = group.items.length === 1;
          const isOpen = expanded[group.id] || isSectionActive;
          const badgeVal = group.badgeKey ? badgeCounts[group.badgeKey] : 0;

          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleGroupClick(group)}
                title={collapsed ? group.label : undefined}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                  isSectionActive && (isSingleItem || collapsed)
                    ? 'bg-[#FF5B00] font-semibold text-white'
                    : isSectionActive
                    ? 'bg-white/10 font-semibold text-white'
                    : 'font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isSectionActive && (isSingleItem || collapsed)
                      ? 'text-white'
                      : isSectionActive
                      ? 'text-[#FF5B00]'
                      : 'text-slate-400'
                  }`}
                />
                {!collapsed && (
                  <>
                    <span className="min-w-0 flex-1 truncate">{group.label}</span>
                    {badgeVal > 0 && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          isSectionActive
                            ? 'bg-[#FF5B00] text-white'
                            : 'bg-[#FF5B00]/20 text-[#FF7A32] border border-[#FF5B00]/30'
                        }`}
                      >
                        {badgeVal}
                      </span>
                    )}
                    {group.items.length > 1 && (
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          isOpen ? '' : '-rotate-90'
                        } ${isSectionActive ? 'text-slate-200' : 'text-slate-400'}`}
                      />
                    )}
                  </>
                )}
              </button>

              {!collapsed && group.items.length > 1 && isOpen && (
                <div className="ml-4 border-l border-white/15 pl-2.5 py-0.5 space-y-0.5">
                  {group.items.map((sub) => {
                    const isSubActive = isSectionActive && activeSubView === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSubItemClick(group.id, sub.id)}
                        className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                          isSubActive
                            ? 'bg-[#FF5B00] font-semibold text-white'
                            : 'font-medium text-slate-400 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close Storekeeper navigation"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/60"
          />
          <aside className="relative z-10 h-full w-64 shrink-0">{navContent}</aside>
        </div>
      )}
      <aside
        className={`hidden shrink-0 lg:block transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-4 h-[calc(100vh-112px)] overflow-hidden rounded-lg border border-white/10 shadow-sm">
          {navContent}
        </div>
      </aside>
    </>
  );
};

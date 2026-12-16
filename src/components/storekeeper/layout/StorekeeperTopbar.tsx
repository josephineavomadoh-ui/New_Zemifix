'use client';

import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  ArrowRightLeft,
  Bell,
  Boxes,
  Calendar,
  ChevronDown,
  Menu,
  PackageCheck,
  PackageMinus,
  Plus,
  QrCode,
  Search,
  SlidersHorizontal,
  UserCheck,
  Warehouse,
} from 'lucide-react';
import { useAuth } from '@/src/lib/auth-context';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import type { ReportingPeriod } from '@/src/components/storekeeper/types';

const PERIOD_LABELS: Record<ReportingPeriod, string> = {
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
  ytd: 'Year to Date (2026)',
};

const SECTION_TITLES: Record<string, string> = {
  overview: 'Executive Overview',
  stock_management: 'Stock Management',
  goods_receiving: 'Goods Receiving',
  stock_issues: 'Stock Issues',
  stock_transfers: 'Stock Transfers',
  stock_adjustments: 'Stock Adjustments',
  requisitions: 'Requisitions',
  reservations: 'Reservations',
  suppliers_procurement: 'Suppliers & Procurement',
  reports_analytics: 'Reports & Analytics',
};

export const StorekeeperTopbar: React.FC<{
  onOpenMobileSidebar: () => void;
}> = ({ onOpenMobileSidebar }) => {
  const { user } = useAuth();
  const {
    activeSection,
    warehouses,
    selectedWarehouseId,
    setSelectedWarehouseId,
    reportingPeriod,
    setReportingPeriod,
    globalSearch,
    setGlobalSearch,
    items,
    purchaseOrders,
    requisitions,
    notifications,
    badgeCounts,
    markNotificationRead,
    markAllNotificationsRead,
    navigateTo,
    openItemDrawer,
    openCreateItemModal,
    scanBarcode,
  } = useStorekeeper();

  const [notifOpen, setNotifOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (quickRef.current && !quickRef.current.contains(target)) setQuickOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { items: [], pos: [], reqs: [] };
    return {
      items: items
        .filter((i) => i.sku.toLowerCase().includes(q) || i.name.toLowerCase().includes(q) || (i.batchNumber && i.batchNumber.toLowerCase().includes(q)))
        .slice(0, 4),
      pos: purchaseOrders
        .filter((p) => p.poNumber.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q))
        .slice(0, 3),
      reqs: requisitions
        .filter((r) => r.reqNumber.toLowerCase().includes(q) || r.requestedBy.toLowerCase().includes(q))
        .slice(0, 3),
    };
  }, [globalSearch, items, purchaseOrders, requisitions]);

  const hasSearchHits =
    searchResults.items.length > 0 || searchResults.pos.length > 0 || searchResults.reqs.length > 0;

  const currentUserName = user?.name || 'Kofi Boateng';
  const currentUserRole = user?.role?.name || 'Lead Storekeeper';

  return (
    <header className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Left: Workspace identity + mobile menu */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open Storekeeper menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] text-[#0B1336] hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-[#0B1336] sm:text-lg">
                Storekeeper Command Center
              </h1>
              <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#64748B]">
                {SECTION_TITLES[activeSection] ?? 'Workspace'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Enterprise inventory control, goods receiving, stock issuing, transfers &amp; reconciliation
            </p>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Warehouse / Branch Selector */}
          <div className="relative flex items-center">
            <Warehouse className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#0B1336]" />
            <select
              aria-label="Filter by warehouse"
              value={selectedWarehouseId}
              onChange={(e) => setSelectedWarehouseId(e.target.value)}
              className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-6 text-xs font-semibold text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            >
              <option value="all">All Branches &amp; Warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.branchName}
                </option>
              ))}
            </select>
          </div>

          {/* Reporting Period */}
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B]" />
            <select
              aria-label="Reporting period"
              value={reportingPeriod}
              onChange={(e) => setReportingPeriod(e.target.value as ReportingPeriod)}
              className="h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-6 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
            >
              {(Object.keys(PERIOD_LABELS) as ReportingPeriod[]).map((key) => (
                <option key={key} value={key}>
                  {PERIOD_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          {/* Global Command Search with Barcode / QR Scanner */}
          <div ref={searchRef} className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search SKU, Barcode, PO #…"
              className="h-8 w-full rounded-md border border-[#E2E8F0] bg-white pl-8 pr-8 text-xs text-[#0F172A] placeholder-slate-400 focus:border-[#FF5B00] focus:outline-none focus:ring-1 focus:ring-[#FF5B00]"
            />
            <button
              type="button"
              onClick={() => {
                const code = prompt('Scan Barcode or enter SKU / Part Number:', 'GEN-OIL-15W40');
                if (code) scanBarcode(code);
              }}
              aria-label="Scan barcode or QR code"
              title="Scan Barcode / QR Code"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-[#FF5B00]"
            >
              <QrCode className="h-3.5 w-3.5" />
            </button>
            {searchFocused && globalSearch.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-80 rounded-lg border border-[#E2E8F0] bg-white p-2 shadow-xl z-40">
                {!hasSearchHits ? (
                  <p className="px-2 py-3 text-center text-xs text-[#64748B]">No matching SKUs, POs, or requisitions.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {searchResults.items.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Inventory Items
                        </p>
                        {searchResults.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              openItemDrawer(item.id);
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                          >
                            <span className="truncate font-medium text-[#0F172A]">
                              <span className="font-mono font-bold text-[#0B1336]">{item.sku}</span> · {item.name}
                            </span>
                            <span className="ml-2 shrink-0 font-mono text-[11px] text-[#64748B]">
                              {item.onHand} {item.uomCode}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.pos.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Purchase Orders
                        </p>
                        {searchResults.pos.map((po) => (
                          <button
                            key={po.id}
                            type="button"
                            onClick={() => {
                              navigateTo('suppliers_procurement', 'purchase_orders');
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                          >
                            <span className="font-mono font-bold text-[#FF5B00]">{po.poNumber}</span>
                            <span className="truncate ml-2 text-[#64748B]">{po.supplierName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.reqs.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Requisitions
                        </p>
                        {searchResults.reqs.map((req) => (
                          <button
                            key={req.id}
                            type="button"
                            onClick={() => {
                              navigateTo('requisitions', 'requisition_inbox');
                              setSearchFocused(false);
                            }}
                            className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                          >
                            <span className="font-mono font-bold text-[#0B1336]">{req.reqNumber}</span>
                            <span className="truncate ml-2 text-[#64748B]">{req.requestedBy}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notifications Bell */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Storekeeper notifications"
              className="relative flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
              {badgeCounts.unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF5B00] px-1 font-mono text-[9px] font-bold text-white">
                  {badgeCounts.unreadNotifications}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-1.5 w-80 rounded-lg border border-[#E2E8F0] bg-white shadow-xl z-40">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5">
                  <span className="text-xs font-bold text-[#0B1336]">Warehouse Alerts</span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] font-semibold text-[#FF5B00] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        navigateTo(n.targetSection, n.targetSubView);
                        setNotifOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left hover:bg-[#F8FAFC] ${
                        !n.read ? 'bg-orange-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F172A]">{n.title}</span>
                        {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF5B00]" />}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">{n.description}</p>
                      <span className="mt-1 block text-[10px] text-slate-400">{n.timestamp}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Storekeeper User Profile Chip */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex h-8 items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#0B1336] hover:bg-slate-100"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#FF5B00]" />
              <span className="hidden sm:inline truncate max-w-[110px]">
                {currentUserName}
              </span>
              <ChevronDown className="h-3 w-3 text-[#64748B]" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-xl z-40 text-xs">
                <p className="font-bold text-[#0B1336]">
                  {currentUserName}
                </p>
                <p className="text-[11px] text-[#64748B]">{currentUserRole} · Inventory Control</p>
                <div className="mt-2.5 border-t border-slate-100 pt-2 space-y-1 text-[11px] text-[#64748B]">
                  <p>Branch: {user?.branch?.name ?? 'Accra Main Branch'}</p>
                  <p>Shift Status: Active Duty</p>
                </div>
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div ref={quickRef} className="relative">
            <button
              type="button"
              onClick={() => setQuickOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#FF5B00] px-3 text-xs font-bold text-white hover:bg-[#F95700] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Quick Actions
              <ChevronDown className="h-3 w-3" />
            </button>
            {quickOpen && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-lg border border-[#E2E8F0] bg-white p-1.5 shadow-xl z-40">
                <button
                  type="button"
                  onClick={() => {
                    openCreateItemModal();
                    setQuickOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <Boxes className="h-3.5 w-3.5 text-[#0B1336]" />
                  Add Catalogue Item
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('goods_receiving', 'po_receiving');
                    setQuickOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Receive PO Goods
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('stock_issues', 'issue_stock');
                    setQuickOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <PackageMinus className="h-3.5 w-3.5 text-[#FF5B00]" />
                  Issue Stock
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('stock_transfers', 'new_transfer');
                    setQuickOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5 text-blue-600" />
                  Create Transfer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('stock_adjustments', 'new_adjustment');
                    setQuickOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
                  Stock Adjustment
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

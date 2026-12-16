'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Building2, Edit3, Eye, Layers, Plus, Ruler } from 'lucide-react';
import { useStorekeeper } from '@/src/components/storekeeper/store';
import {
  computeAvailableQty,
  computeItemStatus,
  computeStockValue,
  downloadCsv,
  formatGhsCurrency,
  formatQty,
} from '@/src/components/storekeeper/utils';
import {
  DataToolbar,
  InventoryStatusBadge,
  PaginationBar,
  SectionPageHeader,
} from '../shared/StorekeeperUI';

export const StockManagementView: React.FC = () => {
  const {
    activeSubView,
    navigateTo,
    filteredItems,
    categories,
    uoms,
    warehouses,
    openItemDrawer,
    openCreateItemModal,
    openEditItemModal,
    stockLevelStatusFilter,
    setStockLevelStatusFilter,
  } = useStorekeeper();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'onHand' | 'value'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const processedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = filteredItems.filter((item) => {
      const status = computeItemStatus(item);
      const matchesQ =
        !q ||
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.partNumber.toLowerCase().includes(q) ||
        item.binLocation.toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'all' || item.categoryId === categoryFilter;
      const matchesStatus = stockLevelStatusFilter === 'all' || status === stockLevelStatusFilter;
      return matchesQ && matchesCat && matchesStatus;
    });

    return list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'onHand') cmp = a.onHand - b.onHand;
      else cmp = computeStockValue(a) - computeStockValue(b);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filteredItems, search, categoryFilter, stockLevelStatusFilter, sortBy, sortDir]);

  const pagedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return processedItems.slice(start, start + pageSize);
  }, [processedItems, page]);

  const handleSort = (field: 'name' | 'onHand' | 'value') => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const handleExportCatalogue = () => {
    downloadCsv(
      `zemifix-stock-catalogue-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Part Number', 'Item Name', 'Category', 'Warehouse', 'Bin', 'On Hand', 'Reserved', 'Available', 'Reorder Point', 'Unit WAC (GHS)', 'Total Value (GHS)', 'Status'],
      processedItems.map((i) => [
        i.sku,
        i.partNumber,
        i.name,
        i.categoryName,
        i.warehouseName,
        i.binLocation,
        i.onHand,
        i.reserved,
        computeAvailableQty(i),
        i.reorderPoint,
        i.unitCostWac,
        computeStockValue(i),
        computeItemStatus(i),
      ])
    );
  };

  if (activeSubView === 'categories') {
    return (
      <div className="space-y-4">
        <SectionPageHeader
          title="Product Categories"
          subtitle="Structured CMMS inventory classification and replenishment cover policies."
          actions={
            <button
              type="button"
              onClick={() => navigateTo('stock_management', 'product_catalogue')}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0B1336] hover:bg-slate-50"
            >
              View Product Catalogue
            </button>
          }
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((cat) => {
            const catItems = filteredItems.filter((i) => i.categoryId === cat.id);
            const catValue = catItems.reduce((s, i) => s + computeStockValue(i), 0);
            const lowCount = catItems.filter((i) => computeItemStatus(i) !== 'Healthy').length;
            return (
              <div key={cat.id} className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-[#FF5B00]">{cat.code}</span>
                    <h3 className="text-sm font-bold text-[#0B1336]">{cat.name}</h3>
                  </div>
                  <InventoryStatusBadge status={cat.criticality} />
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">{cat.description}</p>
                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">SKUs</span>
                    <p className="font-mono font-bold text-[#0F172A]">{catItems.length}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">Value</span>
                    <p className="font-mono font-bold text-[#0B1336]">{formatGhsCurrency(catValue, 0)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">Alerts</span>
                    <p className={`font-mono font-bold ${lowCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {lowCount}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeSubView === 'units_of_measure') {
    return (
      <div className="space-y-4">
        <SectionPageHeader
          title="Units of Measure (UoM)"
          subtitle="Standardized inventory counting, volume, weight, and pack conversion factors."
        />
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Unit Name</th>
                  <th className="px-4 py-3">Symbol</th>
                  <th className="px-4 py-3">Measurement Type</th>
                  <th className="px-4 py-3">Base Unit</th>
                  <th className="px-4 py-3 text-right">Conversion Factor</th>
                  <th className="px-4 py-3 text-right">Active SKUs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {uoms.map((u) => {
                  const skuCount = filteredItems.filter((i) => i.uomCode === u.code).length;
                  return (
                    <tr key={u.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-bold text-[#0B1336]">{u.code}</td>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">{u.name}</td>
                      <td className="px-4 py-3 font-mono text-[#64748B]">{u.symbol}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#0F172A]">
                          <Ruler className="h-3 w-3 text-[#64748B]" /> {u.measureType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#64748B]">{u.baseUnit}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{u.conversionFactor}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#0B1336]">{skuCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeSubView === 'warehouse_locations') {
    return (
      <div className="space-y-4">
        <SectionPageHeader
          title="Warehouse Locations & Bins"
          subtitle="Active regional stores, workshop buffers, bin capacity, and branch custodians."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {warehouses.map((wh) => {
            const whItems = filteredItems.filter((i) => i.warehouseId === wh.id);
            const whVal = whItems.reduce((s, i) => s + computeStockValue(i), 0);
            return (
              <div key={wh.id} className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#0B1336]">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#FF5B00]">{wh.code}</span>
                      <h3 className="text-sm font-bold text-[#0B1336]">{wh.name}</h3>
                      <p className="text-xs text-[#64748B]">{wh.branchName} · {wh.type}</p>
                    </div>
                  </div>
                  <InventoryStatusBadge status={wh.status} />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Rack Utilization</span>
                    <span className="font-mono font-bold text-[#0B1336]">{wh.utilizationPct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded bg-[#F1F5F9]">
                    <div
                      className={`h-full rounded ${wh.utilizationPct > 80 ? 'bg-[#FF5B00]' : 'bg-[#0B1336]'}`}
                      style={{ width: `${wh.utilizationPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">Zones / Bins</span>
                    <p className="font-mono font-bold text-[#0F172A]">{wh.zoneCount} / {wh.binCount}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">SKUs</span>
                    <p className="font-mono font-bold text-[#0F172A]">{whItems.length}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">Value</span>
                    <p className="font-mono font-bold text-[#0B1336]">{formatGhsCurrency(whVal, 0)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-[#64748B]">Custodian</span>
                    <p className="truncate font-semibold text-[#0F172A]">{wh.managerName}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const isStockLevelsView = activeSubView === 'stock_levels';

  return (
    <div className="space-y-4">
      <SectionPageHeader
        title={isStockLevelsView ? 'Multi-Warehouse Stock Levels' : 'Product Catalogue'}
        subtitle={
          isStockLevelsView
            ? 'Inspect On-Hand, Reserved, Available, and Reorder thresholds across active bins.'
            : 'Master spare parts & consumables catalogue with WAC cost and click-through ledger details.'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => navigateTo('stock_management', isStockLevelsView ? 'product_catalogue' : 'stock_levels')}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <Layers className="h-3.5 w-3.5 text-[#64748B]" />
              {isStockLevelsView ? 'Switch to Catalogue' : 'Stock Level Matrix'}
            </button>
            <button
              type="button"
              onClick={openCreateItemModal}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#FF5B00] px-3.5 text-xs font-bold text-white hover:bg-[#F95700]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </button>
          </>
        }
      />

      <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <DataToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search SKU, part #, item name, or bin location…"
          onExport={handleExportCatalogue}
          filters={
            <>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by stock status"
                value={stockLevelStatusFilter}
                onChange={(e) => {
                  setStockLevelStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#FF5B00] focus:outline-none"
              >
                <option value="all">All Stock Statuses</option>
                <option value="Healthy">Healthy</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Critical">Critical</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                  >
                    SKU / Item <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Warehouse / Bin</th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('onHand')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                  >
                    On Hand <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Reserved</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3 text-right">Min / ROP / Max</th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('value')}
                    className="inline-flex items-center gap-1 hover:text-[#0B1336]"
                  >
                    Total Value <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-xs text-[#64748B]">
                    No inventory items match the selected search or status filters.
                  </td>
                </tr>
              ) : (
                pagedItems.map((item) => {
                  const avail = computeAvailableQty(item);
                  const status = computeItemStatus(item);
                  const val = computeStockValue(item);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => openItemDrawer(item.id)}
                      className="cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0B1336]">{item.sku}</p>
                        <p className="mt-0.5 max-w-[230px] truncate font-medium text-[#0F172A]">{item.name}</p>
                      </td>
                      <td className="px-4 py-3 text-[#64748B]">{item.categoryName}</td>
                      <td className="px-4 py-3">
                        <p className="text-[#0F172A]">{item.warehouseName}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">Bin {item.binLocation}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#0F172A]">
                        {formatQty(item.onHand)} <span className="font-normal text-[#64748B]">{item.uomCode}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                        {formatQty(item.reserved)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-emerald-700">
                        {formatQty(avail)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] tabular-nums text-[#64748B]">
                        {item.minLevel} / {item.reorderPoint} / {item.maxLevel}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0B1336]">
                        {formatGhsCurrency(val)}
                      </td>
                      <td className="px-4 py-3">
                        <InventoryStatusBadge status={status} />
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openItemDrawer(item.id)}
                            title="Inspect item details"
                            className="rounded border border-[#E2E8F0] p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#0B1336]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditItemModal(item)}
                            title="Edit item"
                            className="rounded border border-[#E2E8F0] p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#FF5B00]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={processedItems.length}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};

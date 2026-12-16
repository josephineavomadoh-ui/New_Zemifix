'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Search } from 'lucide-react';

export interface TableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: 'left' | 'right';
  defaultVisible?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

interface PlatformDataTableProps<T extends { id: string }> {
  rows: T[];
  columns: TableColumn<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  pageSize?: number;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarExtra?: React.ReactNode;
  enableColumnToggle?: boolean;
}

export function PlatformDataTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = 'Search records...',
  searchFilter,
  pageSize = 8,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  onRowClick,
  emptyTitle = 'No matching records found',
  emptyDescription = 'Adjust your active filters or search query to inspect platform records.',
  toolbarExtra,
  enableColumnToggle = true,
}: PlatformDataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(columns.map((c) => [c.key, c.defaultVisible !== false]))
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchFilter) return rows;
    return rows.filter((row) => searchFilter(row, q));
  }, [rows, query, searchFilter]);

  const sorted = React.useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const getter = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);
  const visibleColumns = columns.filter((c) => visibleKeys[c.key] !== false);

  const allOnPageSelected =
    pagedRows.length > 0 && pagedRows.every((r) => selectedIds.includes(r.id));

  const toggleAllOnPage = () => {
    if (!onSelectionChange) return;
    if (allOnPageSelected) {
      onSelectionChange(selectedIds.filter((id) => !pagedRows.some((r) => r.id === id)));
    } else {
      const merged = new Set([...selectedIds, ...pagedRows.map((r) => r.id)]);
      onSelectionChange(Array.from(merged));
    }
  };

  const toggleOne = (id: string) => {
    if (!onSelectionChange) return;
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((x) => x !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white">
      {(searchFilter || toolbarExtra || enableColumnToggle) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
            {searchFilter && (
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#FF5B00] focus:bg-white focus:outline-none"
                />
              </div>
            )}
            {toolbarExtra}
          </div>

          {enableColumnToggle && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowColumnsMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#64748B]" />
                <span>Columns</span>
              </button>
              {showColumnsMenu && (
                <div className="absolute right-0 z-20 mt-1.5 w-52 rounded-md border border-[#E2E8F0] bg-white p-2 shadow-lg">
                  <p className="mb-1.5 px-2 text-[11px] font-semibold text-[#64748B]">
                    Visible Columns
                  </p>
                  {columns.map((col) => (
                    <label
                      key={col.key}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <input
                        type="checkbox"
                        checked={visibleKeys[col.key] !== false}
                        onChange={() =>
                          setVisibleKeys((prev) => ({
                            ...prev,
                            [col.key]: prev[col.key] === false,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-[#FF5B00]"
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
              {selectable && (
                <th className="w-10 px-4 py-2.5">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={allOnPageSelected}
                    onChange={toggleAllOnPage}
                    className="h-3.5 w-3.5 accent-[#FF5B00]"
                  />
                </th>
              )}
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-2.5 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.sortable && col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 font-semibold text-[#64748B] hover:text-[#0F172A]"
                    >
                      <span>{col.label}</span>
                      {sortKey === col.key ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-[#FF5B00]" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[#FF5B00]" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E2E8F0]">
            {pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (selectable ? 1 : 0)}
                  className="px-6 py-12 text-center"
                >
                  <p className="text-sm font-semibold text-[#0F172A]">{emptyTitle}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{emptyDescription}</p>
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]/60'
                  } ${selectedIds.includes(row.id) ? 'bg-orange-50/40' : ''}`}
                >
                  {selectable && (
                    <td
                      className="px-4 py-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Select row ${row.id}`}
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleOne(row.id)}
                        className="h-3.5 w-3.5 accent-[#FF5B00]"
                      />
                    </td>
                  )}
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3 ${
                        col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-2.5 text-xs text-[#64748B]">
        <span className="tabular-nums">
          Showing {sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
          {Math.min(safePage * pageSize, sorted.length)} of {sorted.length} records
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40 hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-2 font-medium text-[#0F172A] tabular-nums">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40 hover:bg-slate-50"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface DashboardSubNavItem {
  id: string;
  label: string;
  icon?: LucideIcon | React.ElementType;
  count?: number;
  badgeVal?: number;
  badgeKey?: string;
  urgent?: boolean;
}

export interface DashboardSubNavState {
  navAriaLabel: string;
  sectionTitle: string;
  items: DashboardSubNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
}

interface DashboardSubNavContextType {
  subNavConfig: DashboardSubNavState | null;
  setSubNavConfig: (config: DashboardSubNavState | null) => void;
  clearSubNavConfig: () => void;
}

const DashboardSubNavContext = createContext<DashboardSubNavContextType>({
  subNavConfig: null,
  setSubNavConfig: () => {},
  clearSubNavConfig: () => {},
});

export const HasSidebarContext = createContext<boolean>(false);

export const DashboardSubNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [subNavConfig, setSubNavConfigState] = useState<DashboardSubNavState | null>(null);

  const setSubNavConfig = useCallback((config: DashboardSubNavState | null) => {
    setSubNavConfigState((prev) => {
      if (!config && !prev) return null;
      if (!config || !prev) return config;

      // Deep equality check to prevent unnecessary state updates
      if (
        prev.navAriaLabel === config.navAriaLabel &&
        prev.activeId === config.activeId &&
        prev.items.length === config.items.length &&
        prev.items.every(
          (it, idx) =>
            it.id === config.items[idx]?.id &&
            it.label === config.items[idx]?.label &&
            (it.count ?? it.badgeVal ?? 0) === (config.items[idx]?.count ?? config.items[idx]?.badgeVal ?? 0)
        )
      ) {
        return prev;
      }
      return config;
    });
  }, []);

  const clearSubNavConfig = useCallback(() => {
    setSubNavConfigState(null);
  }, []);

  return (
    <DashboardSubNavContext.Provider
      value={{
        subNavConfig,
        setSubNavConfig,
        clearSubNavConfig,
      }}
    >
      {children}
    </DashboardSubNavContext.Provider>
  );
};

export function useDashboardSubNav() {
  return useContext(DashboardSubNavContext);
}

/**
 * FallbackSubNav — renders accessibility sub-navigation if AppSidebar is not mounted (e.g. in unit tests).
 */
export const FallbackSubNav: React.FC<{
  navAriaLabel?: string;
  items?: DashboardSubNavItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
}> = ({ navAriaLabel, items, activeId, onSelect }) => {
  const hasSidebar = useContext(HasSidebarContext);
  const { subNavConfig } = useDashboardSubNav();

  if (hasSidebar) {
    return null;
  }

  const effectiveLabel = navAriaLabel ?? subNavConfig?.navAriaLabel;
  const effectiveItems = items ?? subNavConfig?.items ?? [];
  const effectiveActiveId = activeId ?? subNavConfig?.activeId;
  const effectiveOnSelect = onSelect ?? subNavConfig?.onSelect;

  if (!effectiveLabel || effectiveItems.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={effectiveLabel}
      className="flex flex-wrap items-center gap-1.5 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#080E29] p-1.5 text-white shadow-sm"
    >
      {effectiveItems.map((sec) => {
        const Icon = sec.icon;
        const isActive = effectiveActiveId === sec.id;
        const countVal = typeof sec.count === 'number' ? sec.count : (sec.badgeVal ?? 0);

        return (
          <button
            key={sec.id}
            type="button"
            onClick={() => effectiveOnSelect?.(sec.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#FF5B00] text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {Icon && (
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                }`}
              />
            )}
            <span>{sec.label}</span>
            {countVal > 0 && (
              <span className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums">
                {countVal}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};

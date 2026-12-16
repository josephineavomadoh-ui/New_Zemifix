'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { usePlatformAdmin } from '../store';
import { PlatformAdminSidebar } from './PlatformAdminSidebar';
import { PlatformAdminTopbar } from './PlatformAdminTopbar';

export function PlatformAdminShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { toasts, dismissToast, config } = usePlatformAdmin();

  return (
    <div className="min-h-screen w-full max-w-full bg-[#F8FAFC] text-[#0F172A] overflow-x-hidden">
      <PlatformAdminSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className={`flex min-h-screen min-w-0 w-full flex-col transition-[padding-left] duration-200 ${
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-[252px]'
        }`}
      >
        <PlatformAdminTopbar onOpenMobile={() => setMobileOpen(true)} />

        {config.features.maintenanceMode && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs font-medium text-amber-900">
            Maintenance Mode Enabled: {config.features.maintenanceBannerText}
          </div>
        )}

        <main className="flex-1 min-w-0 max-w-full p-4 md:p-6 overflow-x-hidden">
          <div className="mx-auto min-w-0 w-full max-w-[1440px] space-y-5">{children}</div>
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
          aria-live="polite"
        >
          {toasts.map((t) => {
            const Icon =
              t.type === 'success'
                ? CheckCircle2
                : t.type === 'error' || t.type === 'warning'
                ? AlertCircle
                : Info;
            const iconColor =
              t.type === 'success'
                ? 'text-[#16A34A]'
                : t.type === 'error'
                ? 'text-[#DC2626]'
                : t.type === 'warning'
                ? 'text-[#D97706]'
                : 'text-[#0B1336]';
            return (
              <div
                key={t.id}
                className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-white p-3.5 shadow-lg"
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-[#0F172A]">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-[#64748B]">{t.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

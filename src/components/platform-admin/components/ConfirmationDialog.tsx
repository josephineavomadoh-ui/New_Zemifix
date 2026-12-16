'use client';

import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  consequences?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  consequences,
  confirmLabel = 'Confirm Action',
  cancelLabel = 'Cancel',
  variant = 'danger',
  requireReason = false,
  reasonLabel = 'Administrative Justification (recorded in audit log)',
  reasonPlaceholder = 'Enter operational or compliance justification...',
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleConfirm = () => {
    if (requireReason && !reason.trim()) {
      setError('A justification note is required for this governance action.');
      return;
    }
    const finalReason = reason.trim();
    setReason('');
    setError(null);
    onConfirm(finalReason);
  };

  const handleClose = () => {
    setReason('');
    setError(null);
    onCancel();
  };

  const confirmBtnStyle =
    variant === 'danger'
      ? 'bg-[#DC2626] hover:bg-rose-700 text-white'
      : variant === 'warning'
      ? 'bg-[#D97706] hover:bg-amber-700 text-white'
      : 'bg-[#FF5B00] hover:bg-[#E65200] text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E29]/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                variant === 'danger'
                  ? 'bg-rose-50 text-[#DC2626]'
                  : variant === 'warning'
                  ? 'bg-amber-50 text-[#D97706]'
                  : 'bg-orange-50 text-[#FF5B00]'
              }`}
            >
              {variant === 'primary' ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <AlertTriangle className="h-4 w-4" />
              )}
            </span>
            <h3 id="confirm-dialog-title" className="text-sm font-semibold text-[#0F172A]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="text-xs leading-relaxed text-[#64748B]">{description}</p>

          {consequences && consequences.length > 0 && (
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="mb-1.5 text-[11px] font-semibold text-[#0F172A]">
                Operational & Governance Consequences
              </p>
              <ul className="space-y-1 text-xs text-[#64748B]">
                {consequences.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {requireReason && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                {reasonLabel} <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError(null);
                }}
                placeholder={reasonPlaceholder}
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#FF5B00] focus:outline-none"
              />
              {error && <p className="mt-1 text-[11px] text-[#DC2626]">{error}</p>}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${confirmBtnStyle}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

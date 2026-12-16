'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info' | 'orange';

const toneMap: Record<Tone, string> = {
  success: 'border-emerald-200 bg-emerald-50/80 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50/80 text-amber-800',
  danger: 'border-rose-200 bg-rose-50/80 text-rose-800',
  neutral: 'border-slate-200 bg-slate-50 text-slate-700',
  info: 'border-sky-200 bg-sky-50/80 text-sky-800',
  orange: 'border-orange-200 bg-orange-50/80 text-[#C94400]',
};

function inferTone(label: string): Tone {
  const v = label.toLowerCase();
  if (
    v.includes('active') ||
    v.includes('operational') ||
    v.includes('paid') ||
    v.includes('settled') ||
    v.includes('resolved') ||
    v.includes('approved') ||
    v.includes('verified') ||
    v.includes('current') ||
    v.includes('success') ||
    v.includes('hardware') ||
    v.includes('totp enabled')
  ) {
    return 'success';
  }
  if (
    v.includes('trial') ||
    v.includes('pending') ||
    v.includes('awaiting') ||
    v.includes('degraded') ||
    v.includes('warning') ||
    v.includes('medium') ||
    v.includes('retrying') ||
    v.includes('review') ||
    v.includes('provisioning') ||
    v.includes('investigating')
  ) {
    return 'warning';
  }
  if (
    v.includes('suspended') ||
    v.includes('critical') ||
    v.includes('overdue') ||
    v.includes('failed') ||
    v.includes('rejected') ||
    v.includes('escalated') ||
    v.includes('expired') ||
    v.includes('high') ||
    v.includes('denied')
  ) {
    return 'danger';
  }
  if (v.includes('maintenance') || v.includes('refunded') || v.includes('received') || v.includes('open')) {
    return 'info';
  }
  return 'neutral';
}

function getIcon(label: string, tone: Tone) {
  const v = label.toLowerCase();
  if (v.includes('maintenance')) return Wrench;
  if (v.includes('suspended') || v.includes('locked')) return PauseCircle;
  if (v.includes('critical') || v.includes('escalated')) return ShieldAlert;
  if (v.includes('hardware')) return Lock;
  if (tone === 'success') return CheckCircle2;
  if (tone === 'warning') return Clock;
  if (tone === 'danger') return v.includes('rejected') || v.includes('failed') || v.includes('cancelled') ? XCircle : AlertTriangle;
  return Clock;
}

export function StatusBadge({
  label,
  tone,
  showIcon = true,
  className = '',
}: {
  label: string;
  tone?: Tone;
  showIcon?: boolean;
  className?: string;
}) {
  const resolvedTone = tone ?? inferTone(label);
  const Icon = getIcon(label, resolvedTone);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${toneMap[resolvedTone]} ${className}`}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}

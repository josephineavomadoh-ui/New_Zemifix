'use client';

import React, { useState } from 'react';

export function InteractiveAreaChart({
  data,
  height = 180,
  stroke = '#FF5B00',
  valueFormatter = (v) => String(v),
}: {
  data: Array<{ label: string; value: number }>;
  height?: number;
  stroke?: string;
  valueFormatter?: (v: number) => string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 480;
  const h = 140;
  const padX = 16;
  const padY = 14;
  const max = Math.max(...data.map((d) => d.value), 1);
  const min = Math.min(...data.map((d) => d.value), 0);
  const range = max - min || 1;

  const points = data.map((d, i) => {
    const x = data.length > 1 ? padX + (i * (w - padX * 2)) / (data.length - 1) : w / 2;
    const y = h - padY - ((d.value - min) / range) * (h - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1]?.x ?? w} ${h - padY} L ${points[0]?.x ?? 0} ${h - padY} Z`;

  return (
    <div className="relative w-full">
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full overflow-visible">
          {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
            const y = padY + t * (h - padY * 2);
            return (
              <line
                key={idx}
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="#F1F5F9"
                strokeWidth="1"
              />
            );
          })}
          <path d={areaPath} fill={stroke} fillOpacity="0.08" />
          <path d={linePath} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />

          {points.map((pt, idx) => (
            <g key={pt.label}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoverIdx === idx ? 5 : 3.2}
                fill={hoverIdx === idx ? '#0B1336' : '#FFFFFF'}
                stroke={stroke}
                strokeWidth="2"
                className="transition-all"
              />
              <rect
                x={pt.x - 24}
                y={0}
                width={48}
                height={h}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          ))}
        </svg>

        {hoverIdx !== null && points[hoverIdx] && (
          <div
            className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-md border border-[#E2E8F0] bg-[#0B1336] px-2.5 py-1.5 text-[11px] text-white shadow-md"
            style={{ left: `${(points[hoverIdx].x / w) * 100}%` }}
          >
            <p className="font-medium text-slate-300">{points[hoverIdx].label}</p>
            <p className="font-semibold tabular-nums">{valueFormatter(points[hoverIdx].value)}</p>
          </div>
        )}
      </div>

      <div className="mt-1 flex items-center justify-between px-2 text-[11px] text-[#64748B] tabular-nums">
        {data.map((d, i) => (
          <span key={d.label} className={hoverIdx === i ? 'font-semibold text-[#0F172A]' : ''}>
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function GroupedBarChart({
  data,
  series,
  height = 175,
}: {
  data: Array<Record<string, string | number>>;
  series: Array<{ key: string; label: string; color: string }>;
  height?: number;
}) {
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const maxVal = Math.max(
    ...data.flatMap((row) => series.map((s) => Number(row[s.key] ?? 0))),
    1
  );

  return (
    <div className="space-y-3">
      <div className="relative flex items-end gap-3 border-b border-[#E2E8F0] pb-2" style={{ height }}>
        {data.map((row, idx) => (
          <div
            key={String(row.label)}
            onMouseEnter={() => setHoverCol(idx)}
            onMouseLeave={() => setHoverCol(null)}
            className="relative flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-t px-1 transition-colors hover:bg-[#F8FAFC]"
          >
            {hoverCol === idx && (
              <div className="pointer-events-none absolute -top-2 z-10 w-max rounded-md border border-[#E2E8F0] bg-[#0B1336] px-2.5 py-1.5 text-[11px] text-white shadow-md">
                <p className="mb-0.5 font-semibold">{String(row.label)}</p>
                {series.map((s) => (
                  <p key={s.key} className="flex items-center justify-between gap-3 tabular-nums">
                    <span className="text-slate-300">{s.label}</span>
                    <span className="font-semibold">{String(row[s.key] ?? 0)}</span>
                  </p>
                ))}
              </div>
            )}
            <div className="flex h-[82%] w-full items-end justify-center gap-1">
              {series.map((s) => {
                const val = Number(row[s.key] ?? 0);
                const pct = Math.max((val / maxVal) * 100, val > 0 ? 6 : 2);
                return (
                  <div
                    key={s.key}
                    className="w-2.5 sm:w-3.5 rounded-t transition-opacity"
                    style={{ height: `${pct}%`, backgroundColor: s.color }}
                    title={`${s.label}: ${val}`}
                  />
                );
              })}
            </div>
            <span className="text-[11px] text-[#64748B]">{String(row.label)}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#64748B]">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
            <span>{s.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function DonutBreakdownChart({
  data,
  centreValue,
  centreLabel,
}: {
  data: Array<{ label: string; value: number; color: string }>;
  centreValue: string;
  centreLabel: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
          {data.map((d, i) => {
            const dash = (d.value / total) * circumference;
            const seg = (
              <circle
                key={d.label}
                cx="20"
                cy="20"
                r={radius}
                fill="none"
                stroke={d.color}
                strokeWidth={hoverIdx === i ? 6.5 : 5.5}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
            offset += dash;
            return seg;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-base font-bold text-[#0F172A] tabular-nums">
            {hoverIdx !== null ? data[hoverIdx].value : centreValue}
          </span>
          <span className="max-w-[76px] truncate text-[10px] font-medium text-[#64748B]">
            {hoverIdx !== null ? data[hoverIdx].label : centreLabel}
          </span>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 w-full">
        {data.map((d, i) => {
          const pct = Math.round((d.value / total) * 100);
          return (
            <div
              key={d.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className={`flex items-center justify-between gap-2 rounded px-2 py-1 text-xs transition-colors ${
                hoverIdx === i ? 'bg-[#F1F5F9]' : ''
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: d.color }} />
                <span className="truncate text-[#64748B]">{d.label}</span>
              </span>
              <span className="shrink-0 font-semibold text-[#0F172A] tabular-nums">
                {d.value} <span className="font-normal text-[#64748B]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalDistributionBars({
  items,
  formatter = (v) => String(v),
}: {
  items: Array<{ label: string; value: number; color?: string; sublabel?: string }>;
  formatter?: (v: number) => string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-xs">
            <span className="truncate font-medium text-[#0F172A]">
              {item.label}
              {item.sublabel && (
                <span className="ml-1.5 font-normal text-[#64748B]">{item.sublabel}</span>
              )}
            </span>
            <span className="shrink-0 font-semibold text-[#0F172A] tabular-nums">
              {formatter(item.value)}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-sm bg-[#F1F5F9]">
            <div
              className="h-full rounded-sm transition-all"
              style={{
                width: `${Math.max((item.value / max) * 100, item.value > 0 ? 3 : 0)}%`,
                backgroundColor: item.color ?? '#0B1336',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

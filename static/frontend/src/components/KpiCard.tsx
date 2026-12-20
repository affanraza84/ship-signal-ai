import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
  accent?: 'blue' | 'teal' | 'amber' | 'rose' | 'neutral';
  meta?: ReactNode;
}

const ACCENT_BORDER: Record<NonNullable<KpiCardProps['accent']>, string> = {
  blue: 'border-navy-700 hover:border-signal-blue/40',
  teal: 'border-navy-700 hover:border-signal-teal/40',
  amber: 'border-navy-700 hover:border-signal-amber/40',
  rose: 'border-navy-700 hover:border-signal-rose/40',
  neutral: 'border-navy-700 hover:border-navy-600',
};

const ICON_TONE: Record<NonNullable<KpiCardProps['accent']>, string> = {
  blue: 'bg-signal-blue/10 text-signal-blue border-signal-blue/25',
  teal: 'bg-signal-teal/10 text-signal-teal border-signal-teal/25',
  amber: 'bg-signal-amber/10 text-signal-amber border-signal-amber/25',
  rose: 'bg-signal-rose/10 text-signal-rose border-signal-rose/25',
  neutral: 'bg-navy-800 text-slate-300 border-navy-700',
};

export function KpiCard({
  label,
  value,
  detail,
  icon,
  accent = 'neutral',
  meta,
}: KpiCardProps) {
  return (
    <div
      className={`rounded-xl border bg-navy-900/90 p-4 transition-colors ${ACCENT_BORDER[accent]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium tracking-wide text-slate-400 uppercase">
          {label}
        </span>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${ICON_TONE[accent]}`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="tabular-nums text-2xl font-semibold tracking-tight text-white">
          {value}
        </p>
        {meta}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{detail}</p>
    </div>
  );
}

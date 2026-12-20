import type { ReactNode } from 'react';

interface StatusCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

const TONE_CLASSES: Record<NonNullable<StatusCardProps['tone']>, string> = {
  default: 'border-navy-700/80 bg-navy-900/90',
  success: 'border-signal-teal/30 bg-navy-900/90',
  warning: 'border-signal-amber/30 bg-navy-900/90',
  danger: 'border-signal-rose/30 bg-navy-900/90',
};

const LABEL_TONE: Record<NonNullable<StatusCardProps['tone']>, string> = {
  default: 'text-slate-400',
  success: 'text-signal-teal',
  warning: 'text-signal-amber',
  danger: 'text-signal-rose',
};

export function StatusCard({
  icon,
  label,
  value,
  detail,
  tone = 'default',
}: StatusCardProps) {
  return (
    <div className={`rounded-xl border p-4 transition-colors ${TONE_CLASSES[tone]}`}>
      <div className="flex items-center justify-between gap-3">
        <span className={`text-xs font-medium tracking-wide uppercase ${LABEL_TONE[tone]}`}>
          {label}
        </span>
        <span className="text-slate-400">{icon}</span>
      </div>
      <p className="mt-2.5 truncate text-lg font-semibold text-slate-100">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{detail}</p>
    </div>
  );
}

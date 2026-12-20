import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
  accent?: 'blue' | 'teal' | 'amber' | 'rose' | 'neutral';
  meta?: ReactNode;
  progressPct?: number;
}

const ICON_TONE: Record<NonNullable<KpiCardProps['accent']>, string> = {
  blue: 'bg-ds-info-bg text-ds-info-text border-ds-info-border',
  teal: 'bg-ds-success-bg text-ds-success-text border-ds-success-border',
  amber: 'bg-ds-warning-bg text-ds-warning-text border-ds-warning-border',
  rose: 'bg-ds-danger-bg text-ds-danger-text border-ds-danger-border',
  neutral: 'bg-ds-neutral text-ds-text-subtle border-ds-border',
};

const PROGRESS_TONE: Record<NonNullable<KpiCardProps['accent']>, string> = {
  blue: 'bg-ds-brand-bold',
  teal: 'bg-ds-success-bold',
  amber: 'bg-ds-warning-bold',
  rose: 'bg-ds-danger-bold',
  neutral: 'bg-ds-border-bold',
};

export function KpiCard({
  label,
  value,
  detail,
  icon,
  accent = 'neutral',
  meta,
  progressPct,
}: KpiCardProps) {
  const clamped =
    typeof progressPct === 'number'
      ? Math.max(0, Math.min(100, Math.round(progressPct)))
      : undefined;

  return (
    <div className="flex flex-col rounded-lg border border-ds-border bg-ds-surface-raised p-4 shadow-ds-raised">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold tracking-wider text-ds-text-subtle uppercase">
          {label}
        </span>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${ICON_TONE[accent]}`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="tabular-nums text-2xl font-semibold tracking-tight text-ds-text">
          {value}
        </p>
        {meta}
      </div>
      {clamped !== undefined && (
        <div
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-ds-neutral"
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${PROGRESS_TONE[accent]}`}
            style={{ width: `${clamped}%` }}
          />
        </div>
      )}
      <p className="mt-2 text-xs leading-relaxed text-ds-text-subtlest">{detail}</p>
    </div>
  );
}

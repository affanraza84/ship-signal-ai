import type { ReactNode } from 'react';

interface StatusCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

const TONE_CLASSES: Record<NonNullable<StatusCardProps['tone']>, string> = {
  default: 'border-ds-border bg-ds-surface-raised',
  success: 'border-ds-success-border bg-ds-surface-raised',
  warning: 'border-ds-warning-border bg-ds-surface-raised',
  danger: 'border-ds-danger-border bg-ds-surface-raised',
};

const LABEL_TONE: Record<NonNullable<StatusCardProps['tone']>, string> = {
  default: 'text-ds-text-subtle',
  success: 'text-ds-success-text',
  warning: 'text-ds-warning-text',
  danger: 'text-ds-danger-text',
};

export function StatusCard({
  icon,
  label,
  value,
  detail,
  tone = 'default',
}: StatusCardProps) {
  return (
    <div className={`rounded-lg border p-4 shadow-ds-raised ${TONE_CLASSES[tone]}`}>
      <div className="flex items-center justify-between gap-3">
        <span className={`text-[11px] font-semibold tracking-wider uppercase ${LABEL_TONE[tone]}`}>
          {label}
        </span>
        <span className="text-ds-text-subtlest">{icon}</span>
      </div>
      <p className="mt-2 truncate text-lg font-semibold text-ds-text">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-ds-text-subtlest">{detail}</p>
    </div>
  );
}

import { AlertTriangle, Inbox, Info } from 'lucide-react';
import { SAMPLE_DATA_NOTICE } from '../data/sampleData';

export function SampleDataBanner() {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-md border border-ds-warning-border bg-ds-warning-bg px-3.5 py-2.5 text-xs text-ds-warning-text"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{SAMPLE_DATA_NOTICE}</span>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading ShipSignal AI">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-lg border border-ds-border bg-ds-skeleton"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-lg border border-ds-border bg-ds-skeleton lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-lg border border-ds-border bg-ds-skeleton" />
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-ds-border bg-ds-surface-sunken px-6 py-10 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-ds-border bg-ds-surface text-ds-text-subtlest">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-ds-text">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-ds-text-subtle">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface ErrorBannerProps {
  title: string;
  message: string;
  hint?: string;
}

export function ErrorBanner({ title, message, hint }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-md border border-ds-danger-border bg-ds-danger-bg p-3.5 text-ds-danger-text"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed">{message}</p>
        {hint && <p className="mt-1 text-xs opacity-90">{hint}</p>}
      </div>
    </div>
  );
}

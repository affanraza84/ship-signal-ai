import { AlertTriangle, Inbox, Info } from 'lucide-react';
import { SAMPLE_DATA_NOTICE } from '../data/sampleData';

export function SampleDataBanner() {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-signal-amber/30 bg-signal-amber/10 px-3.5 py-2.5 text-xs text-amber-100"
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-amber" aria-hidden="true" />
      <span>{SAMPLE_DATA_NOTICE}</span>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading ShipSignal AI">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-navy-800 bg-navy-900/70"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-xl border border-navy-800 bg-navy-900/70 lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-xl border border-navy-800 bg-navy-900/70" />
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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-navy-700 bg-navy-900/40 px-6 py-10 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-navy-700 bg-navy-850 text-slate-400">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-100">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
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
      className="flex items-start gap-3 rounded-xl border border-signal-rose/35 bg-signal-rose/10 p-4"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-signal-rose" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-200">{message}</p>
        {hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}

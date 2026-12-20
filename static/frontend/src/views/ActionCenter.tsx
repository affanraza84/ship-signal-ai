import { useState } from 'react';
import { Check, Info, RotateCcw, X } from 'lucide-react';
import { SAMPLE_ACTIONS } from '../data/sampleData';
import type { ActionRecommendation } from '../lib/types';
import { EvidenceChip, PriorityLabel, SeverityBadge } from '../components/Badges';
import { EmptyState } from '../components/StateViews';

export function ActionCenter() {
  const [actions, setActions] = useState<ActionRecommendation[]>(SAMPLE_ACTIONS);

  const updateStatus = (id: string, status: ActionRecommendation['status']) => {
    setActions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item)),
    );
  };

  const pendingCount = actions.filter((a) => a.status === 'pending').length;
  const queuedCount = actions.filter((a) => a.status === 'queued-preview').length;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-xl border border-navy-700 bg-navy-900/90 p-4 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-signal-blue" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-white">Preview mode only:</strong> Queuing an action below
          updates local UI state only. It does <strong className="text-white">not</strong> create
          a real Jira issue yet. Live Jira task creation via{' '}
          <code className="font-mono text-slate-200">POST /rest/api/3/issue</code> and{' '}
          <code className="font-mono text-slate-200">write:jira-work</code> scope will be added in
          the Jira integration phase.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          <strong className="tabular-nums text-white">{pendingCount}</strong> awaiting review ·{' '}
          <strong className="tabular-nums text-signal-teal">{queuedCount}</strong> queued locally
        </span>
      </div>

      {actions.length === 0 ? (
        <EmptyState
          title="No recommendations available"
          description="Once live Jira integration is enabled, recommendations will be generated directly from detected release risk factors."
        />
      ) : (
        <div className="space-y-3.5">
          {actions.map((action) => {
            const isQueued = action.status === 'queued-preview';
            const isDismissed = action.status === 'dismissed';

            return (
              <article
                key={action.id}
                className={`rounded-xl border p-5 transition-colors ${
                  isQueued
                    ? 'border-signal-teal/35 bg-navy-900/90'
                    : isDismissed
                      ? 'border-navy-800 bg-navy-900/40 opacity-65'
                      : 'border-navy-800 bg-navy-900/80'
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={action.severity} />
                      <span className="rounded border border-navy-700 bg-navy-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        {action.suggestedType}
                      </span>
                      <PriorityLabel priority={action.suggestedPriority} />
                      <span className="text-[11px] text-slate-500">
                        Effort: {action.effort}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-sm font-semibold text-white">
                      {action.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {action.rationale}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        Suggested owner: <span className="text-slate-300">{action.suggestedAssignee}</span>
                      </span>
                      <span className="text-navy-700">·</span>
                      <span className="text-[11px] text-slate-500">Evidence:</span>
                      {action.evidenceKeys.map((key) => (
                        <EvidenceChip key={key} issueKey={key} />
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {action.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateStatus(action.id, 'queued-preview')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-signal-blue px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-500"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Queue (Preview)
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(action.id, 'dismissed')}
                          aria-label={`Dismiss ${action.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-1.5 text-xs text-slate-400 hover:border-navy-600 hover:text-slate-200"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Dismiss
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                            isQueued
                              ? 'border-signal-teal/35 bg-signal-teal/10 text-signal-teal'
                              : 'border-navy-700 bg-navy-950 text-slate-400'
                          }`}
                        >
                          {isQueued ? 'Queued locally' : 'Dismissed'}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateStatus(action.id, 'pending')}
                          aria-label="Reset recommendation status"
                          className="rounded-lg border border-navy-700 bg-navy-950 p-1.5 text-slate-400 hover:text-slate-200"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

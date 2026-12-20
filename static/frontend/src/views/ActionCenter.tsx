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
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-md border border-ds-info-border bg-ds-info-bg p-3.5 text-xs text-ds-info-text">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Preview mode only:</strong> Queuing an action below updates local UI state
          only. It does <strong>not</strong> create a real Jira issue yet. Live Jira task creation
          via <code className="font-mono">POST /rest/api/3/issue</code> and{' '}
          <code className="font-mono">write:jira-work</code> scope will be added in the Jira write
          phase.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ds-text-subtle">
        <span>
          <strong className="tabular-nums text-ds-text">{pendingCount}</strong> awaiting review ·{' '}
          <strong className="tabular-nums text-ds-success-text">{queuedCount}</strong> queued
          locally
        </span>
      </div>

      {actions.length === 0 ? (
        <EmptyState
          title="No recommendations available"
          description="Once live Jira integration is enabled, recommendations will be generated directly from detected release risk factors."
        />
      ) : (
        <div className="space-y-3">
          {actions.map((action) => {
            const isQueued = action.status === 'queued-preview';
            const isDismissed = action.status === 'dismissed';

            return (
              <article
                key={action.id}
                className={`rounded-lg border p-5 shadow-ds-raised transition-colors ${
                  isQueued
                    ? 'border-ds-success-border bg-ds-surface-raised'
                    : isDismissed
                      ? 'border-ds-border bg-ds-surface-sunken opacity-70'
                      : 'border-ds-border bg-ds-surface-raised'
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={action.severity} />
                      <span className="rounded-[3px] border border-ds-border bg-ds-surface-sunken px-1.5 py-0.5 font-mono text-[10px] text-ds-text-subtle">
                        {action.suggestedType}
                      </span>
                      <PriorityLabel priority={action.suggestedPriority} />
                      <span className="text-[11px] text-ds-text-subtlest">
                        Effort: {action.effort}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-sm font-semibold text-ds-text">
                      {action.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-ds-text-subtle">
                      {action.rationale}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-ds-text-subtlest">
                        Suggested owner:{' '}
                        <span className="font-medium text-ds-text">{action.suggestedAssignee}</span>
                      </span>
                      <span className="text-ds-border">·</span>
                      <span className="text-[11px] text-ds-text-subtlest">Evidence:</span>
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
                          className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3 py-1.5 text-xs font-medium text-ds-text-inverse transition-colors hover:bg-ds-brand-bold-hovered"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Queue (Preview)
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(action.id, 'dismissed')}
                          aria-label={`Dismiss ${action.title}`}
                          className="inline-flex items-center gap-1 rounded-[3px] border border-ds-border bg-ds-neutral px-2.5 py-1.5 text-xs font-medium text-ds-text hover:bg-ds-neutral-hovered"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Dismiss
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-[3px] border px-2.5 py-1 text-xs font-medium ${
                            isQueued
                              ? 'border-ds-success-border bg-ds-success-bg text-ds-success-text'
                              : 'border-ds-border bg-ds-neutral text-ds-text-subtle'
                          }`}
                        >
                          {isQueued ? 'Queued locally' : 'Dismissed'}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateStatus(action.id, 'pending')}
                          aria-label="Reset recommendation status"
                          className="rounded-[3px] border border-ds-border bg-ds-neutral p-1.5 text-ds-text-subtle hover:bg-ds-neutral-hovered hover:text-ds-text"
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

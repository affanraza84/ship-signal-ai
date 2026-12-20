import { useState } from 'react';
import { Check, Info, RotateCcw, X } from 'lucide-react';
import type { ReleaseAnalysisPayload } from '../lib/types';
import { EvidenceChip, PriorityText, SeverityBadge } from '../components/Badges';
import { EmptyState } from '../components/StateViews';

type LocalActionState = 'pending' | 'queued-preview' | 'dismissed';

interface ActionCenterProps {
  data: ReleaseAnalysisPayload | null;
}

export function ActionCenter({ data }: ActionCenterProps) {
  const [statuses, setStatuses] = useState<Record<string, LocalActionState>>({});

  if (!data) {
    return (
      <EmptyState
        title="No Recommendations Available"
        description="Select a Jira project and version to generate evidence-backed release recommendations."
      />
    );
  }

  const recommendations = data.risk.recommendations;

  const updateStatus = (id: string, status: LocalActionState) => {
    setStatuses((prev) => ({ ...prev, [id]: status }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-md border border-ds-info-border bg-ds-info-bg p-3.5 text-xs text-ds-info-text">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Live recommendations, local review:</strong> These items are generated directly
          from your live Jira risk findings. Queuing updates local UI state only — direct Jira
          issue creation (<code className="font-mono">POST /rest/api/3/issue</code> with{' '}
          <code className="font-mono">write:jira-work</code>) will be wired in the Action Center
          write phase.
        </p>
      </div>

      {recommendations.length === 0 ? (
        <EmptyState
          title="No Actionable Risks Detected"
          description="The deterministic risk engine did not identify critical bugs, blocked dependencies, unassigned open items, or incomplete requirements requiring follow-up."
        />
      ) : (
        <div className="space-y-3">
          {recommendations.map((action) => {
            const state: LocalActionState = statuses[action.id] ?? 'pending';
            const isQueued = state === 'queued-preview';
            const isDismissed = state === 'dismissed';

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
                      <PriorityText priority={action.suggestedPriority} />
                    </div>

                    <h3 className="mt-2.5 text-sm font-semibold text-ds-text">
                      {action.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-ds-text-subtle">
                      {action.rationale}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-ds-text-subtlest">Evidence:</span>
                      {action.evidenceKeys.slice(0, 8).map((key) => (
                        <EvidenceChip key={key} issueKey={key} />
                      ))}
                      {action.evidenceKeys.length > 8 && (
                        <span className="text-[10px] text-ds-text-subtlest">
                          +{action.evidenceKeys.length - 8} more
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {state === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateStatus(action.id, 'queued-preview')}
                          className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3 py-1.5 text-xs font-medium text-ds-text-inverse transition-colors hover:bg-ds-brand-bold-hovered"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve (Local)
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
                          {isQueued ? 'Approved locally' : 'Dismissed'}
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

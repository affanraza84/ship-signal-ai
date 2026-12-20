import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import {
  createActionIssue,
  getCreateIssueMetadata,
  listCreatedActions,
  openExternalUrl,
} from '../lib/bridge';
import type {
  ActionRecommendation,
  CreatableIssueType,
  CreatedActionRecord,
  ReleaseAnalysisPayload,
} from '../lib/types';
import { EvidenceChip, PriorityText, SeverityBadge } from '../components/Badges';
import { EmptyState, ErrorBanner } from '../components/StateViews';
import { Select, type SelectOption } from '../components/Select';

interface ActionCenterProps {
  data: ReleaseAnalysisPayload | null;
  projectKey: string | null;
  versionId: string | null;
  onIssueCreated: () => void;
}

export function ActionCenter({
  data,
  projectKey,
  versionId,
  onIssueCreated,
}: ActionCenterProps) {
  const [issueTypes, setIssueTypes] = useState<CreatableIssueType[]>([]);
  const [createdHistory, setCreatedHistory] = useState<CreatedActionRecord[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState<ActionRecommendation | null>(null);

  const [draftSummary, setDraftSummary] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftIssueType, setDraftIssueType] = useState('');
  const [draftPriority, setDraftPriority] = useState<'Highest' | 'High' | 'Medium' | 'Low'>('High');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<CreatedActionRecord | null>(null);

  useEffect(() => {
    if (!projectKey) {
      setIssueTypes([]);
      setCreatedHistory([]);
      setHistoryError(null);
      return;
    }

    let cancelled = false;
    setLoadingMeta(true);
    setMetaError(null);
    setHistoryError(null);

    const loadMeta = getCreateIssueMetadata(projectKey)
      .then((metaRes) => {
        if (cancelled) return;
        if (metaRes.ok && metaRes.data) {
          setIssueTypes(metaRes.data);
        } else {
          setMetaError(
            metaRes.error?.message ?? 'Unable to load creatable issue types for this project.',
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setMetaError(
          err instanceof Error ? err.message : 'Unable to fetch Action Center metadata.',
        );
      });

    const loadHistory = listCreatedActions(projectKey)
      .then((histRes) => {
        if (cancelled) return;
        if (histRes.ok && histRes.data) {
          setCreatedHistory(histRes.data);
        } else {
          setHistoryError(
            histRes.error?.message ??
              'Previously created actions could not be retrieved from Forge storage.',
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setHistoryError(
          err instanceof Error
            ? `Previously created actions could not be retrieved: ${err.message}`
            : 'Previously created actions could not be retrieved from Forge storage.',
        );
      });

    void Promise.all([loadMeta, loadHistory]).finally(() => {
      if (!cancelled) setLoadingMeta(false);
    });

    return () => {
      cancelled = true;
    };
  }, [projectKey]);

  const openConfirmModal = (rec: ActionRecommendation) => {
    const preferredType =
      issueTypes.find((t) => t.name.toLowerCase() === rec.suggestedType.toLowerCase())?.name ??
      issueTypes[0]?.name ??
      rec.suggestedType;

    setConfirming(rec);
    setDraftSummary(rec.title);
    setDraftDescription(rec.rationale);
    setDraftIssueType(preferredType);
    setDraftPriority(rec.suggestedPriority);
    setSubmitError(null);
  };

  const handleConfirmCreate = async () => {
    if (!confirming || !projectKey || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await createActionIssue({
        projectKey,
        versionId,
        recommendationId: confirming.id,
        summary: draftSummary.trim(),
        description: draftDescription.trim(),
        issueTypeName: draftIssueType,
        priorityName: draftPriority,
        labels: ['release-risk'],
        evidenceKeys: confirming.evidenceKeys,
        confirmed: true,
      });

      if (res.ok && res.data) {
        const record = res.data;
        setLastCreated(record);
        setCreatedHistory((prev) => [record, ...prev]);
        setConfirming(null);
        onIssueCreated();
      } else {
        setSubmitError(res.error?.message ?? 'Jira rejected the issue creation request.');
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to invoke createActionIssue resolver.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!data || !projectKey) {
    return (
      <EmptyState
        title="No Recommendations Available"
        description="Select a Jira project and version to review recommendations and create real Jira tasks."
      />
    );
  }

  const recommendations = data.risk.recommendations;

  return (
    <div className="space-y-5">
      {metaError && (
        <ErrorBanner
          title="Issue Creation Metadata Notice"
          message={metaError}
          hint="Confirm your account has permission to create issues in this Jira project and that the app has been upgraded with the write:jira-work scope."
        />
      )}

      {lastCreated && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ds-success-border bg-ds-success-bg px-4 py-3 text-xs text-ds-success-text"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Created Jira {lastCreated.issueTypeName}{' '}
              <code className="font-mono font-semibold">{lastCreated.issueKey}</code>:{' '}
              {lastCreated.summary}
            </span>
          </span>
          {lastCreated.browseUrl && (
            <button
              type="button"
              onClick={() => void openExternalUrl(lastCreated.browseUrl!)}
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              Open in Jira
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Confirmation Panel */}
      {confirming && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Jira issue creation"
          className="rounded-lg border border-ds-border-selected bg-ds-surface-raised p-5 shadow-ds-overlay"
        >
          <div className="flex items-start justify-between gap-3 border-b border-ds-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-ds-text">
                Confirm New Jira Issue in {projectKey}
              </h2>
              <p className="mt-0.5 text-xs text-ds-text-subtlest">
                This will create a real issue under your authenticated Jira account.
                {versionId && /^\d+$/.test(versionId)
                  ? ` It will be linked to fixVersion ID ${versionId}.`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirming(null)}
              aria-label="Cancel issue creation"
              title="Cancel issue creation"
              className="rounded-[3px] border border-ds-border bg-ds-neutral p-1 text-ds-text-subtle transition-colors hover:bg-ds-neutral-hovered hover:text-ds-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 space-y-3.5">
            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
                Summary
              </span>
              <input
                type="text"
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                maxLength={255}
                aria-invalid={draftSummary.trim().length < 3}
                className="mt-1 h-9 w-full rounded-[3px] border border-ds-border bg-ds-surface-input px-3 text-xs text-ds-text focus:border-ds-border-focused focus:outline-none"
              />
              {draftSummary.trim().length < 3 && (
                <span className="mt-1 block text-[11px] text-ds-danger-text">
                  Summary must be at least 3 characters.
                </span>
              )}
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
                  Issue Type
                </span>
                <Select
                  value={draftIssueType}
                  onChange={setDraftIssueType}
                  ariaLabel="Select Jira issue type"
                  fullWidth
                  options={
                    (issueTypes.length > 0
                      ? issueTypes.map((t) => ({
                          value: t.name,
                          label: t.name,
                          description: t.description ?? undefined,
                        }))
                      : [
                          { value: 'Task', label: 'Task' },
                          { value: 'Bug', label: 'Bug' },
                        ]) satisfies SelectOption[]
                  }
                />
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
                  Priority
                </span>
                <Select
                  value={draftPriority}
                  onChange={(val) =>
                    setDraftPriority(val as 'Highest' | 'High' | 'Medium' | 'Low')
                  }
                  ariaLabel="Select Jira issue priority"
                  fullWidth
                  options={(['Highest', 'High', 'Medium', 'Low'] as const).map((p) => ({
                    value: p,
                    label: p,
                  }))}
                />
              </div>
            </div>

            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
                Description
              </span>
              <textarea
                rows={3}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-ds-border bg-ds-surface-input px-3 py-2 text-xs text-ds-text focus:border-ds-border-focused focus:outline-none"
              />
            </label>

            {confirming.evidenceKeys.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ds-text-subtlest">
                <span>Linked evidence appended:</span>
                {confirming.evidenceKeys.slice(0, 8).map((k) => (
                  <EvidenceChip key={k} issueKey={k} />
                ))}
              </div>
            )}

            {submitError && (
              <p className="flex items-center gap-1.5 text-xs text-ds-danger-text">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-ds-border pt-3">
              <button
                type="button"
                onClick={() => setConfirming(null)}
                disabled={submitting}
                className="rounded-[3px] border border-ds-border bg-ds-neutral px-3 py-1.5 text-xs font-medium text-ds-text hover:bg-ds-neutral-hovered disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCreate()}
                disabled={submitting || draftSummary.trim().length < 3 || !draftIssueType}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3.5 py-1.5 text-xs font-medium text-ds-text-inverse hover:bg-ds-brand-bold-hovered disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm &amp; Create in Jira
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Recommendations List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
            Prioritized Recommendations ({recommendations.length})
          </h2>
          {loadingMeta && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ds-text-subtlest">
              <Loader2 className="h-3 w-3 animate-spin" />
              Loading Jira issue types…
            </span>
          )}
        </div>

        {recommendations.length === 0 ? (
          <EmptyState
            title="No Actionable Risks Detected"
            description="The deterministic risk engine did not identify critical bugs, blockers, unassigned open items, or incomplete requirements requiring follow-up."
          />
        ) : (
          recommendations.map((action) => {
            const isDismissed = Boolean(dismissedIds[action.id]);
            const alreadyCreated = createdHistory.find(
              (rec) => rec.recommendationId === action.id,
            );

            return (
              <article
                key={action.id}
                className={`rounded-lg border p-5 shadow-ds-raised transition-colors ${
                  alreadyCreated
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
                    {alreadyCreated ? (
                      <button
                        type="button"
                        onClick={() =>
                          alreadyCreated.browseUrl
                            ? void openExternalUrl(alreadyCreated.browseUrl)
                            : undefined
                        }
                        className="inline-flex items-center gap-1.5 rounded-[3px] border border-ds-success-border bg-ds-success-bg px-3 py-1.5 font-mono text-xs font-semibold text-ds-success-text"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {alreadyCreated.issueKey}
                      </button>
                    ) : isDismissed ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDismissedIds((prev) => ({ ...prev, [action.id]: false }))
                        }
                        className="rounded-[3px] border border-ds-border bg-ds-neutral px-2.5 py-1.5 text-xs text-ds-text-subtle hover:bg-ds-neutral-hovered"
                      >
                        Restore
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openConfirmModal(action)}
                          className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3 py-1.5 text-xs font-medium text-ds-text-inverse hover:bg-ds-brand-bold-hovered"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Create Jira Task
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDismissedIds((prev) => ({ ...prev, [action.id]: true }))
                          }
                          aria-label={`Dismiss ${action.title}`}
                          className="rounded-[3px] border border-ds-border bg-ds-neutral px-2.5 py-1.5 text-xs font-medium text-ds-text hover:bg-ds-neutral-hovered"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Non-blocking Audit Storage Warning */}
      {historyError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-ds-warning-border bg-ds-warning-bg px-4 py-3 text-xs text-ds-warning-text"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Action Audit History Unavailable</p>
            <p className="mt-0.5 leading-relaxed">{historyError}</p>
            <p className="mt-1 opacity-90">
              You can still review recommendations and create new Jira tasks normally.
            </p>
          </div>
        </div>
      )}

      {/* Persisted Audit Trail */}
      {createdHistory.length > 0 && (
        <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
            Created in Jira ({createdHistory.length}) · Stored in Forge KVS
          </h2>
          <div className="mt-3 divide-y divide-ds-border">
            {createdHistory.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-ds-text-brand">
                    {item.issueKey}
                  </span>{' '}
                  <span className="text-ds-text">{item.summary}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-ds-text-subtlest">
                  <span>{item.issueTypeName}</span>
                  <span>{new Date(item.createdAt).toLocaleString()}</span>
                  {item.browseUrl && (
                    <button
                      type="button"
                      onClick={() => void openExternalUrl(item.browseUrl!)}
                      className="inline-flex items-center gap-1 text-ds-text-brand hover:underline"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  Link2,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { getIssueDetails, openExternalUrl } from '../lib/bridge';
import type {
  ApiErrorPayload,
  NormalizedIssue,
  NormalizedVersion,
  ReleaseIssuesPayload,
} from '../lib/types';
import { EmptyState, ErrorBanner } from '../components/StateViews';
import { PriorityText } from '../components/Badges';

interface ReleaseIntelligenceProps {
  projectKey: string | null;
  versions: NormalizedVersion[];
  selectedVersionId: string | null;
  onSelectVersion: (versionId: string | null) => void;
  issuesPayload: ReleaseIssuesPayload | null;
  loadingVersions: boolean;
  loadingIssues: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  versionsError: ApiErrorPayload | null;
  issuesError: ApiErrorPayload | null;
  fetchedAt: string | null;
}

const CATEGORY_BADGE: Record<NormalizedIssue['statusCategory'], string> = {
  Done: 'border-ds-success-border bg-ds-success-bg text-ds-success-text',
  'In Progress': 'border-ds-info-border bg-ds-info-bg text-ds-info-text',
  'To Do': 'border-ds-border bg-ds-neutral text-ds-text-subtle',
  Unknown: 'border-ds-border bg-ds-neutral text-ds-text-subtlest',
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ReleaseIntelligence({
  projectKey,
  versions,
  selectedVersionId,
  onSelectVersion,
  issuesPayload,
  loadingVersions,
  loadingIssues,
  loadingMore,
  onLoadMore,
  versionsError,
  issuesError,
  fetchedAt,
}: ReleaseIntelligenceProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    'All' | NormalizedIssue['statusCategory']
  >('All');

  const [detailIssue, setDetailIssue] = useState<NormalizedIssue | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const issues = useMemo(() => issuesPayload?.issues ?? [], [issuesPayload]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (categoryFilter !== 'All' && issue.statusCategory !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        issue.key.toLowerCase().includes(q) ||
        issue.summary.toLowerCase().includes(q) ||
        issue.status.toLowerCase().includes(q) ||
        (issue.assignee?.displayName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [issues, searchQuery, categoryFilter]);

  const inspectIssue = async (issue: NormalizedIssue) => {
    setDetailIssue(issue);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await getIssueDetails(issue.key);
      if (res.ok && res.data) {
        setDetailIssue(res.data);
      } else {
        setDetailError(res.error?.message ?? 'Unable to load full issue details.');
      }
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to fetch issue details from Jira.',
      );
    } finally {
      setDetailLoading(false);
    }
  };

  if (!projectKey) {
    return (
      <EmptyState
        title="No Jira Project Selected"
        description="Select a Jira project from the header dropdown or open ShipSignal AI inside a Jira Cloud project page to retrieve live versions and issues."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Data Provenance Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ds-success-border bg-ds-success-bg px-3.5 py-2 text-xs text-ds-success-text">
        <span>
          <strong className="font-semibold">Live Jira Data:</strong>{' '}
          Project <code className="font-mono font-semibold">{projectKey}</code>
          {issuesPayload && (
            <>
              {' '}· {issuesPayload.totalFetched} issue
              {issuesPayload.totalFetched === 1 ? '' : 's'} loaded
              {issuesPayload.truncated ? ' (more available)' : ''}
            </>
          )}
        </span>
        {fetchedAt && (
          <span className="font-mono text-[11px] opacity-85">
            Synced {new Date(fetchedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      {versionsError && (
        <ErrorBanner
          title={`Failed to Load Versions (${versionsError.code})`}
          message={versionsError.message}
        />
      )}

      {issuesError && (
        <ErrorBanner
          title={`Failed to Load Issues (${issuesError.code})`}
          message={issuesError.message}
        />
      )}

      {/* Versions Row */}
      <section aria-label="Jira project versions" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
            Project Versions ({loadingVersions ? '…' : versions.length})
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectVersion(null)}
              aria-pressed={selectedVersionId === null}
              className={`rounded-[3px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedVersionId === null
                  ? 'border-ds-border-selected bg-ds-selected text-ds-text-selected'
                  : 'border-ds-border bg-ds-surface text-ds-text-subtle hover:bg-ds-surface-hovered hover:text-ds-text'
              }`}
            >
              All issues
            </button>
            <button
              type="button"
              onClick={() => onSelectVersion('unversioned')}
              aria-pressed={selectedVersionId === 'unversioned'}
              className={`rounded-[3px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedVersionId === 'unversioned'
                  ? 'border-ds-border-selected bg-ds-selected text-ds-text-selected'
                  : 'border-ds-border bg-ds-surface text-ds-text-subtle hover:bg-ds-surface-hovered hover:text-ds-text'
              }`}
            >
              Unversioned
            </button>
          </div>
        </div>

        {loadingVersions ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg border border-ds-border bg-ds-skeleton"
              />
            ))}
          </div>
        ) : versions.length === 0 ? (
          <EmptyState
            title={`No versions defined in ${projectKey}`}
            description="This Jira project currently has zero Fix Versions. You can still inspect all project issues below using the 'All issues' view."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {versions.map((v) => {
              const isSelected = selectedVersionId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVersion(v.id)}
                  aria-pressed={isSelected}
                  className={`rounded-lg border p-4 text-left shadow-ds-raised transition-colors ${
                    isSelected
                      ? 'border-ds-border-selected bg-ds-selected/60'
                      : 'border-ds-border bg-ds-surface-raised hover:bg-ds-surface-hovered'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-ds-text">{v.name}</p>
                    <span
                      className={`shrink-0 rounded-[3px] border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        v.released
                          ? 'border-ds-success-border bg-ds-success-bg text-ds-success-text'
                          : v.overdue
                            ? 'border-ds-danger-border bg-ds-danger-bg text-ds-danger-text'
                            : 'border-ds-border bg-ds-neutral text-ds-text-subtle'
                      }`}
                    >
                      {v.released
                        ? 'Released'
                        : v.overdue
                          ? 'Overdue'
                          : v.archived
                            ? 'Archived'
                            : 'Unreleased'}
                    </span>
                  </div>
                  {v.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-ds-text-subtle">
                      {v.description}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ds-text-subtlest">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    <span>Release date: {formatDate(v.releaseDate)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Active JQL Display */}
      {issuesPayload?.jql && (
        <div className="rounded-md border border-ds-border bg-ds-surface px-3.5 py-2 text-[11px] text-ds-text-subtle">
          <span className="font-semibold text-ds-text">Active JQL: </span>
          <code className="font-mono text-ds-text-subtle">{issuesPayload.jql}</code>
        </div>
      )}

      {/* Issues Table */}
      <section className="overflow-hidden rounded-lg border border-ds-border bg-ds-surface-raised shadow-ds-raised">
        <div className="flex flex-col gap-3 border-b border-ds-border p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ds-text-subtlest"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Filter loaded issues..."
              aria-label="Filter loaded Jira issues"
              className="w-full rounded-[3px] border border-ds-border bg-ds-surface-input py-1.5 pr-3 pl-8 text-xs text-ds-text placeholder:text-ds-text-subtlest focus:border-ds-border-focused focus:outline-none"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Status category filter"
          >
            {(['All', 'To Do', 'In Progress', 'Done'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={categoryFilter === cat}
                className={`rounded-[3px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'border-ds-border-selected bg-ds-selected text-ds-text-selected'
                    : 'border-ds-border bg-ds-surface text-ds-text-subtle hover:bg-ds-surface-hovered hover:text-ds-text'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loadingIssues ? (
          <div className="flex items-center justify-center gap-2 p-10 text-xs text-ds-text-subtle">
            <Loader2 className="h-4 w-4 animate-spin text-ds-text-brand" />
            Fetching live issues from Jira Cloud...
          </div>
        ) : filteredIssues.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No Jira issues matched"
              description={
                issues.length === 0
                  ? 'No issues were returned for this project/version selection in Jira Cloud.'
                  : 'Adjust your search query or status category filter to view loaded issues.'
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-ds-border bg-ds-surface-sunken text-[11px] uppercase tracking-wider text-ds-text-subtlest">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Key</th>
                  <th className="px-4 py-2.5 font-semibold">Summary</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Priority</th>
                  <th className="px-4 py-2.5 font-semibold">Links</th>
                  <th className="px-4 py-2.5 font-semibold">Assignee</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ds-border">
                {filteredIssues.map((issue) => {
                  const blockerCount = issue.links.filter((l) => l.isBlockerRelation).length;
                  return (
                    <tr
                      key={issue.id}
                      tabIndex={0}
                      onClick={() => void inspectIssue(issue)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void inspectIssue(issue);
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-ds-surface-hovered focus-visible:bg-ds-selected/40 focus-visible:outline-none"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded-[3px] border border-ds-border bg-ds-surface-sunken px-1.5 py-0.5 font-mono text-[11px] font-medium text-ds-text-brand">
                          {issue.key}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        <p className="font-medium text-ds-text">{issue.summary}</p>
                        <p className="mt-0.5 text-[11px] text-ds-text-subtlest">
                          {issue.issueType}
                          {issue.fixVersions.length > 0
                            ? ` · ${issue.fixVersions.map((fv) => fv.name).join(', ')}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${CATEGORY_BADGE[issue.statusCategory]}`}
                        >
                          {issue.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <PriorityText priority={issue.priority} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {issue.links.length > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] ${
                              blockerCount > 0 ? 'font-medium text-ds-warning-text' : 'text-ds-text-subtle'
                            }`}
                          >
                            <Link2 className="h-3 w-3" aria-hidden="true" />
                            {issue.links.length}
                            {blockerCount > 0 ? ` (${blockerCount} blocker)` : ''}
                          </span>
                        ) : (
                          <span className="text-ds-text-subtlest">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-ds-text">
                        {issue.assignee ? (
                          issue.assignee.displayName
                        ) : (
                          <span className="text-ds-warning-text">Unassigned</span>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-ds-text-subtle whitespace-nowrap">
                        {formatDate(issue.updated)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {issuesPayload && !issuesPayload.isLast && issuesPayload.nextPageToken && (
          <div className="flex items-center justify-center border-t border-ds-border p-3.5">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 rounded-[3px] border border-ds-border bg-ds-neutral px-4 py-1.5 text-xs font-medium text-ds-text hover:bg-ds-neutral-hovered disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Load more issues
            </button>
          </div>
        )}
      </section>

      {/* Issue Details & Links Inspector */}
      {detailIssue && (
        <section
          aria-label={`Issue details for ${detailIssue.key}`}
          className="rounded-lg border border-ds-border-selected bg-ds-surface-raised p-5 shadow-ds-overlay"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ds-border pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[3px] border border-ds-border bg-ds-surface-sunken px-2 py-0.5 font-mono text-xs font-semibold text-ds-text-brand">
                  {detailIssue.key}
                </span>
                <span
                  className={`rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${CATEGORY_BADGE[detailIssue.statusCategory]}`}
                >
                  {detailIssue.status}
                </span>
                <span className="text-xs text-ds-text-subtle">{detailIssue.priority}</span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-ds-text">
                {detailIssue.summary}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              {detailIssue.browseUrl && (
                <button
                  type="button"
                  onClick={() => void openExternalUrl(detailIssue.browseUrl!)}
                  className="inline-flex items-center gap-1.5 rounded-[3px] bg-ds-brand-bold px-3 py-1.5 text-xs font-medium text-ds-text-inverse hover:bg-ds-brand-bold-hovered"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open in Jira
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailIssue(null)}
                aria-label="Close issue details"
                title="Close issue details"
                className="rounded-[3px] border border-ds-border bg-ds-neutral p-1.5 text-ds-text-subtle transition-colors hover:bg-ds-neutral-hovered hover:text-ds-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {detailLoading && (
            <p className="mt-3 flex items-center gap-2 text-xs text-ds-text-subtle">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-ds-text-brand" />
              Refreshing live issue details from Jira...
            </p>
          )}

          {detailError && (
            <p className="mt-3 flex items-center gap-2 text-xs text-ds-warning-text">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {detailError}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
                Description
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ds-text">
                {detailIssue.descriptionText ?? 'No description provided in Jira.'}
              </p>

              {detailIssue.labels.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detailIssue.labels.map((label) => (
                    <span
                      key={label}
                      className="rounded-[3px] border border-ds-border bg-ds-neutral px-2 py-0.5 font-mono text-[10px] text-ds-text-subtle"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
                Issue Links ({detailIssue.links.length})
              </p>
              {detailIssue.links.length === 0 ? (
                <p className="mt-1.5 text-xs text-ds-text-subtlest">
                  No linked issues recorded in Jira for {detailIssue.key}.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {detailIssue.links.map((link) => (
                    <li
                      key={`${link.id}-${link.direction}-${link.linkedIssueKey}`}
                      className="rounded-md border border-ds-border bg-ds-surface-sunken p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-ds-text">
                          {link.relation}{' '}
                          <code className="font-mono text-ds-text-brand">
                            {link.linkedIssueKey}
                          </code>
                        </span>
                        {link.isBlockerRelation && (
                          <span className="rounded-[3px] border border-ds-danger-border bg-ds-danger-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ds-danger-text">
                            Blocker
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-ds-text-subtle">
                        {link.linkedIssueSummary}
                      </p>
                      {link.linkedIssueStatus && (
                        <p className="mt-0.5 text-[10px] text-ds-text-subtlest">
                          Status: {link.linkedIssueStatus}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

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
  Done: 'border-signal-teal/30 bg-signal-teal/10 text-signal-teal',
  'In Progress': 'border-signal-blue/30 bg-signal-blue/10 text-blue-300',
  'To Do': 'border-navy-600 bg-navy-800 text-slate-300',
  Unknown: 'border-navy-600 bg-navy-800 text-slate-400',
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-signal-teal/30 bg-signal-teal/10 px-3.5 py-2 text-xs text-teal-100">
        <span>
          <strong className="font-semibold text-white">Live Jira Data:</strong>{' '}
          Project <code className="font-mono">{projectKey}</code>
          {issuesPayload && (
            <>
              {' '}· {issuesPayload.totalFetched} issue
              {issuesPayload.totalFetched === 1 ? '' : 's'} loaded
              {issuesPayload.truncated ? ' (more available)' : ''}
            </>
          )}
        </span>
        {fetchedAt && (
          <span className="font-mono text-[10px] text-teal-200/80">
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
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Project Versions ({loadingVersions ? '…' : versions.length})
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectVersion(null)}
              aria-pressed={selectedVersionId === null}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedVersionId === null
                  ? 'border-signal-blue/40 bg-signal-blue/15 text-white'
                  : 'border-navy-700 bg-navy-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              All issues
            </button>
            <button
              type="button"
              onClick={() => onSelectVersion('unversioned')}
              aria-pressed={selectedVersionId === 'unversioned'}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedVersionId === 'unversioned'
                  ? 'border-signal-blue/40 bg-signal-blue/15 text-white'
                  : 'border-navy-700 bg-navy-900 text-slate-400 hover:text-slate-200'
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
                className="h-24 animate-pulse rounded-xl border border-navy-800 bg-navy-900/70"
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
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-signal-blue/50 bg-navy-900'
                      : 'border-navy-800 bg-navy-900/55 hover:border-navy-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-white">{v.name}</p>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        v.released
                          ? 'border-signal-teal/30 bg-signal-teal/10 text-signal-teal'
                          : v.overdue
                            ? 'border-signal-rose/30 bg-signal-rose/10 text-signal-rose'
                            : 'border-navy-600 bg-navy-800 text-slate-300'
                      }`}
                    >
                      {v.released ? 'Released' : v.overdue ? 'Overdue' : v.archived ? 'Archived' : 'Unreleased'}
                    </span>
                  </div>
                  {v.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {v.description}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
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
        <div className="rounded-lg border border-navy-800 bg-navy-900/60 px-3.5 py-2 text-[11px] text-slate-400">
          <span className="font-medium text-slate-300">Active JQL: </span>
          <code className="font-mono text-slate-300">{issuesPayload.jql}</code>
        </div>
      )}

      {/* Issues Table */}
      <section className="rounded-xl border border-navy-800 bg-navy-900/80">
        <div className="flex flex-col gap-3 border-b border-navy-800 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Filter loaded issues..."
              aria-label="Filter loaded Jira issues"
              className="w-full rounded-lg border border-navy-700 bg-navy-950 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder-slate-500 focus:border-signal-blue focus:outline-none"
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
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'border-signal-blue/40 bg-signal-blue/15 text-white'
                    : 'border-navy-700 bg-navy-950/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loadingIssues ? (
          <div className="flex items-center justify-center gap-2 p-10 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-signal-blue" />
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
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-navy-800 bg-navy-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Key</th>
                  <th className="px-4 py-3 font-medium">Summary</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                  <th className="px-4 py-3 font-medium">Links</th>
                  <th className="px-4 py-3 font-medium">Assignee</th>
                  <th className="px-4 py-3 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800/80">
                {filteredIssues.map((issue) => {
                  const blockerCount = issue.links.filter((l) => l.isBlockerRelation).length;
                  return (
                    <tr
                      key={issue.id}
                      onClick={() => void inspectIssue(issue)}
                      className="cursor-pointer transition-colors hover:bg-navy-850/70"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded border border-navy-600 bg-navy-850 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-100">
                          {issue.key}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        <p className="font-medium text-slate-100">{issue.summary}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {issue.issueType}
                          {issue.fixVersions.length > 0
                            ? ` · ${issue.fixVersions.map((fv) => fv.name).join(', ')}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${CATEGORY_BADGE[issue.statusCategory]}`}
                        >
                          {issue.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-200">
                        {issue.priority}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {issue.links.length > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] ${
                              blockerCount > 0 ? 'text-signal-amber' : 'text-slate-400'
                            }`}
                          >
                            <Link2 className="h-3 w-3" aria-hidden="true" />
                            {issue.links.length}
                            {blockerCount > 0 ? ` (${blockerCount} blocker)` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {issue.assignee ? (
                          issue.assignee.displayName
                        ) : (
                          <span className="text-signal-amber">Unassigned</span>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right text-slate-400 whitespace-nowrap">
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
          <div className="flex items-center justify-center border-t border-navy-800 p-4">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-950 px-4 py-1.5 text-xs font-medium text-slate-200 hover:border-signal-blue/50 hover:bg-navy-850 disabled:opacity-60"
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
          className="rounded-xl border border-signal-blue/35 bg-navy-900 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy-800 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-navy-600 bg-navy-850 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                  {detailIssue.key}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-xs font-medium ${CATEGORY_BADGE[detailIssue.statusCategory]}`}
                >
                  {detailIssue.status}
                </span>
                <span className="text-xs text-slate-400">{detailIssue.priority}</span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-white">
                {detailIssue.summary}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              {detailIssue.browseUrl && (
                <button
                  type="button"
                  onClick={() => void openExternalUrl(detailIssue.browseUrl!)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-signal-blue/50"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open in Jira
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailIssue(null)}
                aria-label="Close issue details"
                className="rounded-lg border border-navy-700 bg-navy-950 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {detailLoading && (
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-signal-blue" />
              Refreshing live issue details from Jira...
            </p>
          )}

          {detailError && (
            <p className="mt-3 flex items-center gap-2 text-xs text-signal-amber">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {detailError}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Description
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {detailIssue.descriptionText ?? 'No description provided in Jira.'}
              </p>

              {detailIssue.labels.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detailIssue.labels.map((label) => (
                    <span
                      key={label}
                      className="rounded border border-navy-700 bg-navy-950 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Issue Links ({detailIssue.links.length})
              </p>
              {detailIssue.links.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  No linked issues recorded in Jira for {detailIssue.key}.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {detailIssue.links.map((link) => (
                    <li
                      key={`${link.id}-${link.direction}-${link.linkedIssueKey}`}
                      className="rounded-lg border border-navy-800 bg-navy-950/70 p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-200">
                          {link.relation}{' '}
                          <code className="font-mono text-white">
                            {link.linkedIssueKey}
                          </code>
                        </span>
                        {link.isBlockerRelation && (
                          <span className="rounded border border-signal-rose/35 bg-signal-rose/10 px-1.5 py-0.5 text-[10px] font-medium text-signal-rose">
                            Blocker
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {link.linkedIssueSummary}
                      </p>
                      {link.linkedIssueStatus && (
                        <p className="mt-0.5 text-[10px] text-slate-500">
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

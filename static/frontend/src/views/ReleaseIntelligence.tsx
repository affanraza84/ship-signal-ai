import { useMemo, useState } from 'react';
import { Calendar, Search } from 'lucide-react';
import { SAMPLE_ISSUES, SAMPLE_RELEASES } from '../data/sampleData';
import type { IssueStatusCategory } from '../lib/types';
import {
  EvidenceChip,
  IssueStatusBadge,
  PriorityLabel,
  ReadinessBadge,
} from '../components/Badges';
import { EmptyState } from '../components/StateViews';

const STATUS_FILTERS: Array<'All' | IssueStatusCategory> = [
  'All',
  'Blocked',
  'In Progress',
  'In Review',
  'To Do',
  'Done',
];

export function ReleaseIntelligence() {
  const [selectedReleaseId, setSelectedReleaseId] = useState(SAMPLE_RELEASES[0]!.id);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | IssueStatusCategory>('All');

  const selectedRelease =
    SAMPLE_RELEASES.find((rel) => rel.id === selectedReleaseId) ?? SAMPLE_RELEASES[0]!;

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_ISSUES.filter((issue) => {
      if (statusFilter !== 'All' && issue.status !== statusFilter) return false;
      if (!q) return true;
      return (
        issue.key.toLowerCase().includes(q) ||
        issue.summary.toLowerCase().includes(q) ||
        (issue.assignee?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Release Selector Cards */}
      <section aria-label="Sample releases" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {SAMPLE_RELEASES.map((release) => {
          const isSelected = release.id === selectedRelease.id;
          const pct = Math.round((release.completedIssues / release.totalIssues) * 100);
          return (
            <button
              key={release.id}
              type="button"
              onClick={() => setSelectedReleaseId(release.id)}
              aria-pressed={isSelected}
              className={`rounded-xl border p-5 text-left transition-colors ${
                isSelected
                  ? 'border-signal-blue/50 bg-navy-900'
                  : 'border-navy-800 bg-navy-900/55 hover:border-navy-700'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">{release.name}</h2>
                  <p className="mt-1 text-xs text-slate-400">{release.description}</p>
                </div>
                <ReadinessBadge tier={release.tier} />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Target {release.releaseDate}
                </span>
                <span className="tabular-nums text-slate-300">
                  {release.completedIssues}/{release.totalIssues} done ({pct}%)
                </span>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-navy-800">
                <div
                  className="h-full rounded-full bg-signal-blue transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter Bar + Table */}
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
              placeholder="Filter by key, summary, assignee..."
              aria-label="Filter release issues"
              className="w-full rounded-lg border border-navy-700 bg-navy-950 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder-slate-500 focus:border-signal-blue focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Status filter">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  aria-pressed={active}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-signal-blue/40 bg-signal-blue/15 text-white'
                      : 'border-navy-700 bg-navy-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching sample issues"
              description="Adjust your search query or reset the status filter to view all release issues."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                  }}
                  className="rounded-lg border border-navy-700 bg-navy-850 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-navy-800"
                >
                  Reset filters
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-navy-800 bg-navy-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Key</th>
                  <th className="px-4 py-3 font-medium">Summary</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                  <th className="px-4 py-3 font-medium">Assignee</th>
                  <th className="px-4 py-3 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800/80">
                {filteredIssues.map((issue) => (
                  <tr
                    key={issue.key}
                    className="transition-colors hover:bg-navy-850/60"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <EvidenceChip issueKey={issue.key} />
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <p className="font-medium text-slate-100">{issue.summary}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {issue.type}
                        {issue.isBlocker ? ' · Release blocker' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <IssueStatusBadge status={issue.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PriorityLabel priority={issue.priority} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {issue.assignee ?? (
                        <span className="text-signal-amber">Unassigned</span>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right text-slate-400 whitespace-nowrap">
                      {issue.updatedDaysAgo}d ago
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

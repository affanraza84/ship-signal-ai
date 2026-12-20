import { FolderGit2, Menu, RefreshCw, Tag } from 'lucide-react';
import type { NavSection, NormalizedVersion, ProjectSummary } from '../lib/types';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  'command-center': {
    title: 'Command Center',
    subtitle: 'Executive release readiness, risk trends, and key evidence signals',
  },
  'release-intelligence': {
    title: 'Release Intelligence',
    subtitle: 'Live Jira projects, versions, JQL issues, and issue links',
  },
  'risk-intelligence': {
    title: 'Risk Intelligence',
    subtitle: 'Deterministic, weighted risk factor breakdown with formula traceability',
  },
  'ai-copilot': {
    title: 'AI Copilot',
    subtitle: 'Evidence-grounded release analysis (preview mode on sample snapshot)',
  },
  'dependency-explorer': {
    title: 'Dependency Explorer',
    subtitle: 'Upstream blockers, cross-team links, and downstream release impact',
  },
  'action-center': {
    title: 'Action Center',
    subtitle: 'Review recommended follow-up tasks before enabling live Jira creation',
  },
};

interface HeaderProps {
  activeSection: NavSection;
  onOpenMobile: () => void;
  projects: ProjectSummary[];
  selectedProjectKey: string | null;
  onSelectProject: (key: string) => void;
  versions: NormalizedVersion[];
  selectedVersionId: string | null;
  onSelectVersion: (versionId: string | null) => void;
  loadingVersions: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function Header({
  activeSection,
  onOpenMobile,
  projects,
  selectedProjectKey,
  onSelectProject,
  versions,
  selectedVersionId,
  onSelectVersion,
  loadingVersions,
  isRefreshing,
  onRefresh,
}: HeaderProps) {
  const meta = SECTION_META[activeSection];

  return (
    <header className="sticky top-0 z-20 flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-ds-border bg-ds-surface px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="rounded-md border border-ds-border bg-ds-surface p-1.5 text-ds-text-subtle hover:bg-ds-neutral lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-ds-text">
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs text-ds-text-subtlest sm:block">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Live Project Selector */}
        <label className="inline-flex items-center gap-1.5 rounded-[3px] border border-ds-border bg-ds-surface-input px-2.5 py-1.5 text-xs text-ds-text hover:bg-ds-surface-hovered">
          <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-ds-text-brand" aria-hidden="true" />
          <span className="sr-only">Select Jira project</span>
          <select
            value={selectedProjectKey ?? ''}
            onChange={(event) => {
              if (event.target.value) onSelectProject(event.target.value);
            }}
            disabled={projects.length === 0}
            className="max-w-44 bg-transparent text-xs font-medium text-ds-text focus:outline-none disabled:text-ds-text-subtlest"
          >
            {projects.length === 0 ? (
              <option value="" className="bg-ds-surface text-ds-text-subtle">
                No Jira projects
              </option>
            ) : (
              projects.map((p) => (
                <option key={p.key} value={p.key} className="bg-ds-surface text-ds-text">
                  {p.name} ({p.key})
                </option>
              ))
            )}
          </select>
        </label>

        {/* Live Version Selector */}
        <label className="inline-flex items-center gap-1.5 rounded-[3px] border border-ds-border bg-ds-surface-input px-2.5 py-1.5 text-xs text-ds-text hover:bg-ds-surface-hovered">
          <Tag className="h-3.5 w-3.5 shrink-0 text-ds-success-text" aria-hidden="true" />
          <span className="sr-only">Select Jira release version</span>
          <select
            value={selectedVersionId ?? '__all__'}
            onChange={(event) => {
              const value = event.target.value;
              onSelectVersion(value === '__all__' ? null : value);
            }}
            disabled={!selectedProjectKey || loadingVersions}
            className="max-w-48 bg-transparent text-xs font-medium text-ds-text focus:outline-none disabled:text-ds-text-subtlest"
          >
            <option value="__all__" className="bg-ds-surface text-ds-text">
              All project issues
            </option>
            <option value="unversioned" className="bg-ds-surface text-ds-text">
              Unversioned (no fixVersion)
            </option>
            {versions.map((v) => (
              <option key={v.id} value={v.id} className="bg-ds-surface text-ds-text">
                {v.name}
                {v.released ? ' (Released)' : v.archived ? ' (Archived)' : ''}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh live Jira data"
          className="inline-flex items-center gap-1.5 rounded-[3px] border border-ds-border bg-ds-neutral px-3 py-1.5 text-xs font-medium text-ds-text transition-colors hover:bg-ds-neutral-hovered disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>
    </header>
  );
}

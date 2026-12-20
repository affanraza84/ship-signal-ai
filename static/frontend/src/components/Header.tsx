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
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-navy-800 bg-navy-950/90 px-4 py-3 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="rounded-lg border border-navy-700 bg-navy-900 p-2 text-slate-300 hover:bg-navy-800 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs text-slate-400 sm:block">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Live Project Selector */}
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs text-slate-300">
          <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-signal-blue" aria-hidden="true" />
          <span className="sr-only">Select Jira project</span>
          <select
            value={selectedProjectKey ?? ''}
            onChange={(event) => {
              if (event.target.value) onSelectProject(event.target.value);
            }}
            disabled={projects.length === 0}
            className="max-w-44 bg-transparent text-xs font-medium text-slate-100 focus:outline-none disabled:text-slate-500"
          >
            {projects.length === 0 ? (
              <option value="" className="bg-navy-900 text-slate-400">
                No Jira projects
              </option>
            ) : (
              projects.map((p) => (
                <option key={p.key} value={p.key} className="bg-navy-900 text-slate-100">
                  {p.name} ({p.key})
                </option>
              ))
            )}
          </select>
        </label>

        {/* Live Version / Release Selector */}
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs text-slate-300">
          <Tag className="h-3.5 w-3.5 shrink-0 text-signal-teal" aria-hidden="true" />
          <span className="sr-only">Select Jira release version</span>
          <select
            value={selectedVersionId ?? '__all__'}
            onChange={(event) => {
              const value = event.target.value;
              onSelectVersion(value === '__all__' ? null : value);
            }}
            disabled={!selectedProjectKey || loadingVersions}
            className="max-w-48 bg-transparent text-xs font-medium text-slate-100 focus:outline-none disabled:text-slate-500"
          >
            <option value="__all__" className="bg-navy-900 text-slate-100">
              All project issues
            </option>
            <option value="unversioned" className="bg-navy-900 text-slate-100">
              Unversioned (no fixVersion)
            </option>
            {versions.map((v) => (
              <option key={v.id} value={v.id} className="bg-navy-900 text-slate-100">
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-signal-blue/50 hover:bg-navy-850 disabled:cursor-not-allowed disabled:opacity-60"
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

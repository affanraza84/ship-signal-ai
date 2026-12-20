import { FolderGit2, Menu, RefreshCw, Tag } from 'lucide-react';
import type { NavSection, NormalizedVersion, ProjectSummary } from '../lib/types';
import { Select, type SelectOption } from './Select';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  'command-center': {
    title: 'Command Center',
    subtitle: 'Executive release readiness, risk signals, and evidence summary',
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
    subtitle: 'Schema-validated analysis strictly grounded in live Jira data',
  },
  'dependency-explorer': {
    title: 'Dependency Explorer',
    subtitle: 'Upstream blockers, cross-team links, and downstream release impact',
  },
  'action-center': {
    title: 'Action Center',
    subtitle: 'Review prioritized recommendations and create confirmed Jira tasks',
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

  const projectOptions: SelectOption[] = projects.map((p) => ({
    value: p.key,
    label: `${p.name} (${p.key})`,
    description: p.style ? `${p.projectTypeKey} · ${p.style}` : p.projectTypeKey,
  }));

  const versionOptions: SelectOption[] = [
    {
      value: '__all__',
      label: 'All project issues',
      description: 'Every issue in the selected project',
    },
    {
      value: 'unversioned',
      label: 'Unversioned',
      description: 'Issues with no fixVersion assigned',
    },
    ...versions.map((v) => ({
      value: v.id,
      label: v.name,
      badge: v.released
        ? 'Released'
        : v.overdue
          ? 'Overdue'
          : v.archived
            ? 'Archived'
            : undefined,
      description: v.releaseDate ? `Target ${v.releaseDate}` : undefined,
    })),
  ];

  return (
    <header className="sticky top-0 z-20 flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-ds-border bg-ds-surface px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          title="Open navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-ds-border bg-ds-surface text-ds-text-subtle transition-colors hover:bg-ds-neutral hover:text-ds-text lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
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
        <Select
          value={selectedProjectKey ?? ''}
          onChange={onSelectProject}
          options={projectOptions}
          placeholder="No Jira projects"
          ariaLabel="Select Jira project"
          size="sm"
          disabled={projects.length === 0}
          icon={<FolderGit2 className="h-3.5 w-3.5 text-ds-text-brand" aria-hidden="true" />}
        />

        <Select
          value={selectedVersionId ?? '__all__'}
          onChange={(val) => onSelectVersion(val === '__all__' ? null : val)}
          options={versionOptions}
          placeholder="All project issues"
          ariaLabel="Select Jira release version"
          size="sm"
          menuAlign="right"
          disabled={!selectedProjectKey || loadingVersions}
          icon={<Tag className="h-3.5 w-3.5 text-ds-success-text" aria-hidden="true" />}
        />

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh live Jira data"
          title="Refresh live Jira data"
          className="inline-flex h-8 items-center gap-1.5 rounded-[3px] border border-ds-border bg-ds-neutral px-3 text-xs font-medium text-ds-text transition-colors hover:bg-ds-neutral-hovered active:scale-[0.99] disabled:opacity-60"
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

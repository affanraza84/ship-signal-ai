import { FolderGit2, Menu, RefreshCw } from 'lucide-react';
import type { NavSection, ProjectSummary } from '../lib/types';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  'command-center': {
    title: 'Command Center',
    subtitle: 'Executive release readiness, risk trends, and key evidence signals',
  },
  'release-intelligence': {
    title: 'Release Intelligence',
    subtitle: 'Version overview and filterable release issue inventory',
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
  project: ProjectSummary | null;
  projectKeyFallback: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function Header({
  activeSection,
  onOpenMobile,
  project,
  projectKeyFallback,
  isRefreshing,
  onRefresh,
}: HeaderProps) {
  const meta = SECTION_META[activeSection];
  const projectLabel = project
    ? `${project.name} (${project.key})`
    : projectKeyFallback ?? 'No Jira context';

  return (
    <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-navy-800 bg-navy-950/90 px-4 py-3 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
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

      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-navy-700 bg-navy-900 px-2.5 py-1 text-xs text-slate-300">
          <FolderGit2 className="h-3.5 w-3.5 text-signal-blue" aria-hidden="true" />
          <span className="max-w-44 truncate">{projectLabel}</span>
        </span>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-signal-blue/50 hover:bg-navy-850 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Refresh Bridge</span>
        </button>
      </div>
    </header>
  );
}

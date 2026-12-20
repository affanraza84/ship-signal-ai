import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FolderGit2,
  GitBranch,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { fetchBootstrapStatus, getForgeContext } from './lib/bridge';
import type { BootstrapResponse, BridgeProjectContext } from './lib/types';
import { StatusCard } from './components/StatusCard';

interface AppState {
  status: 'loading' | 'ready' | 'error';
  bridgeContext: BridgeProjectContext | null;
  bootstrap: BootstrapResponse | null;
  errorMessage: string | null;
}

const PLANNED_MODULES = [
  {
    name: 'Command Center',
    phase: 'Phase 4',
    description: 'Executive readiness verdict, risk trend and distribution charts.',
    icon: Activity,
  },
  {
    name: 'Release Intelligence',
    phase: 'Phase 2',
    description: 'Live Jira project version selector and paginated issue explorer.',
    icon: Layers,
  },
  {
    name: 'Risk Engine',
    phase: 'Phase 3',
    description: 'Deterministic, explainable scoring backed by Jira issue evidence.',
    icon: ShieldCheck,
  },
  {
    name: 'Dependency Explorer',
    phase: 'Phase 3',
    description: 'Blocker chains, cross-project links and cycle detection.',
    icon: GitBranch,
  },
  {
    name: 'Action Center',
    phase: 'Phase 5',
    description: 'Create real Jira tasks from approved release recommendations.',
    icon: Wrench,
  },
  {
    name: 'AI Copilot',
    phase: 'Phase 6',
    description: 'Context-grounded release brief and Q&A citing verified issue keys.',
    icon: Sparkles,
  },
];

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function App() {
  const [state, setState] = useState<AppState>({
    status: 'loading',
    bridgeContext: null,
    bootstrap: null,
    errorMessage: null,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadBootstrap = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setIsRefreshing(true);
    } else {
      setState((prev) => ({ ...prev, status: 'loading', errorMessage: null }));
    }

    try {
      const [bridgeContext, bootstrap] = await Promise.all([
        getForgeContext(),
        fetchBootstrapStatus(),
      ]);

      setState({
        status: 'ready',
        bridgeContext,
        bootstrap,
        errorMessage: null,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to communicate with the Atlassian Forge bridge.';

      setState({
        status: 'error',
        bridgeContext: null,
        bootstrap: null,
        errorMessage: message,
      });
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap(false);
  }, [loadBootstrap]);

  const project = state.bootstrap?.project ?? null;
  const activeProjectKey =
    project?.key ??
    state.bootstrap?.context.projectKey ??
    state.bridgeContext?.projectKey ??
    null;

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-navy-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-signal-blue/30 bg-signal-blue/10 text-signal-blue">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-semibold tracking-tight text-white">
                  ShipSignal AI
                </h1>
                <span className="rounded-full border border-navy-700 bg-navy-900 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-300">
                  Phase 1 · Foundation
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-400">
                Enterprise release intelligence powered by Atlassian Forge
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadBootstrap(true)}
            disabled={state.status === 'loading' || isRefreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-navy-700 bg-navy-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-signal-blue/50 hover:bg-navy-850 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${state.status === 'loading' || isRefreshing ? 'animate-spin' : ''}`}
            />
            Verify Connection
          </button>
        </header>

        {/* Loading State */}
        {state.status === 'loading' && (
          <section className="mt-6 space-y-5" aria-busy="true" aria-label="Loading Forge context">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-xl border border-navy-800 bg-navy-900/70"
                />
              ))}
            </div>
            <div className="h-36 animate-pulse rounded-xl border border-navy-800 bg-navy-900/70" />
          </section>
        )}

        {/* Error State (Forge Bridge unavailable or threw) */}
        {state.status === 'error' && (
          <section
            role="alert"
            className="mt-6 rounded-xl border border-signal-rose/35 bg-signal-rose/10 p-5"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-signal-rose" />
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-white">
                  Forge Runtime Context Unavailable
                </h2>
                <p className="mt-1 text-sm text-slate-300">{state.errorMessage}</p>
                <p className="mt-2.5 text-xs text-slate-400">
                  ShipSignal AI is a genuine Atlassian Forge Custom UI app and must run inside Jira
                  Cloud (via <code className="rounded bg-navy-900 px-1.5 py-0.5 font-mono">forge deploy</code> and{' '}
                  <code className="rounded bg-navy-900 px-1.5 py-0.5 font-mono">forge install</code>) so{' '}
                  <code className="rounded bg-navy-900 px-1.5 py-0.5 font-mono">@forge/bridge</code> can
                  connect to the backend resolver.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Connected State */}
        {state.status === 'ready' && state.bootstrap && (
          <main className="mt-6 space-y-6">
            {/* Upstream Jira API Error Banner */}
            {state.bootstrap.error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-signal-amber/35 bg-signal-amber/10 p-4"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-signal-amber" />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Jira API Response Notice ({state.bootstrap.error.code})
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    {state.bootstrap.error.message}
                  </p>
                </div>
              </div>
            )}

            {/* Live Diagnostics Cards */}
            <section aria-label="Forge connection status">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatusCard
                  label="Forge Resolver"
                  value={state.bootstrap.ok ? 'Connected' : 'Degraded'}
                  detail={`Runtime: ${state.bootstrap.runtime} · Checked ${formatTimestamp(state.bootstrap.checkedAt)}`}
                  icon={
                    state.bootstrap.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-signal-teal" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-signal-amber" />
                    )
                  }
                  tone={state.bootstrap.ok ? 'success' : 'warning'}
                />

                <StatusCard
                  label="Jira Project Context"
                  value={project ? `${project.name} (${project.key})` : activeProjectKey ?? 'No Project'}
                  detail={
                    project
                      ? `Type: ${project.projectTypeKey}${project.style ? ` · Style: ${project.style}` : ''}`
                      : 'Open ShipSignal AI inside a Jira project page to bind project context.'
                  }
                  icon={<FolderGit2 className="h-4 w-4 text-signal-blue" />}
                  tone={project ? 'default' : 'warning'}
                />

                <StatusCard
                  label="Manifest Scope"
                  value="read:jira-work"
                  detail={`Module: ${state.bootstrap.context.moduleKey ?? state.bridgeContext?.moduleKey ?? 'shipsignal-project-page'} · v${state.bootstrap.appVersion}`}
                  icon={<ShieldCheck className="h-4 w-4 text-signal-teal" />}
                />
              </div>
            </section>

            {/* Empty Project Context Notice */}
            {!project && !state.bootstrap.error && (
              <section className="rounded-xl border border-navy-800 bg-navy-900/70 p-5">
                <h2 className="text-sm font-semibold text-white">Waiting for Project Scope</h2>
                <p className="mt-1 text-sm text-slate-400">
                  The Forge resolver responded successfully, but no Jira project key was supplied
                  in the current extension context. Launch ShipSignal AI from a Jira project
                  sidebar to load live project metadata.
                </p>
              </section>
            )}

            {/* Module Architecture Overview */}
            <section className="rounded-xl border border-navy-800 bg-navy-900/60 p-5 sm:p-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Platform Modules
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Phase 1 establishes the authenticated Forge Custom UI shell and live Jira
                    project verification. No synthetic release metrics are shown here.
                  </p>
                </div>
                <span className="mt-2 font-mono text-xs text-slate-500 sm:mt-0">
                  Zero mock data policy
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {PLANNED_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <div
                      key={mod.name}
                      className="rounded-lg border border-navy-800 bg-navy-950/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-slate-200">
                          <Icon className="h-4 w-4 text-signal-blue" />
                          <span className="text-sm font-medium">{mod.name}</span>
                        </div>
                        <span className="rounded border border-navy-700 bg-navy-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          {mod.phase}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">
                        {mod.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}

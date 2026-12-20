import { useCallback, useEffect, useState } from 'react';
import {
  fetchBootstrapStatus,
  getProjectVersions,
  getReleaseIssues,
  listProjects,
} from './lib/bridge';
import type {
  ApiErrorPayload,
  BootstrapResponse,
  NavSection,
  NormalizedVersion,
  ProjectSummary,
  ReleaseIssuesPayload,
} from './lib/types';
import { SAMPLE_ACTIONS } from './data/sampleData';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import {
  DashboardSkeleton,
  ErrorBanner,
  SampleDataBanner,
} from './components/StateViews';
import { CommandCenter } from './views/CommandCenter';
import { ReleaseIntelligence } from './views/ReleaseIntelligence';
import { RiskIntelligence } from './views/RiskIntelligence';
import { AiCopilot } from './views/AiCopilot';
import { DependencyExplorer } from './views/DependencyExplorer';
import { ActionCenter } from './views/ActionCenter';

const LIVE_SECTIONS = new Set<NavSection>(['release-intelligence']);

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('release-intelligence');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [bootstrapping, setBootstrapping] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [bridgeError, setBridgeError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsError, setProjectsError] = useState<ApiErrorPayload | null>(null);
  const [selectedProjectKey, setSelectedProjectKey] = useState<string | null>(null);

  const [versions, setVersions] = useState<NormalizedVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [versionsError, setVersionsError] = useState<ApiErrorPayload | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);

  const [issuesPayload, setIssuesPayload] = useState<ReleaseIssuesPayload | null>(null);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [issuesError, setIssuesError] = useState<ApiErrorPayload | null>(null);
  const [issuesFetchedAt, setIssuesFetchedAt] = useState<string | null>(null);

  const loadIssues = useCallback(
    async (projectKey: string, versionId: string | null, appendToken?: string) => {
      if (appendToken) {
        setLoadingMore(true);
      } else {
        setLoadingIssues(true);
        setIssuesError(null);
      }

      try {
        const res = await getReleaseIssues({
          projectKey,
          versionId,
          maxIssues: 50,
          nextPageToken: appendToken,
        });

        if (res.ok && res.data) {
          setIssuesFetchedAt(res.fetchedAt);
          if (appendToken) {
            const nextData = res.data;
            setIssuesPayload((prev) =>
              prev
                ? {
                    ...nextData,
                    issues: [...prev.issues, ...nextData.issues],
                    totalFetched: prev.issues.length + nextData.issues.length,
                  }
                : nextData,
            );
          } else {
            setIssuesPayload(res.data);
          }
        } else {
          setIssuesError(
            res.error ?? {
              code: 'UPSTREAM_ERROR',
              message: 'Failed to load Jira issues.',
            },
          );
          if (!appendToken) setIssuesPayload(null);
        }
      } catch (err) {
        setIssuesError({
          code: 'UPSTREAM_ERROR',
          message:
            err instanceof Error
              ? err.message
              : 'Unable to invoke getReleaseIssues resolver.',
        });
        if (!appendToken) setIssuesPayload(null);
      } finally {
        setLoadingIssues(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  const loadVersions = useCallback(async (projectKey: string) => {
    setLoadingVersions(true);
    setVersionsError(null);
    try {
      const res = await getProjectVersions(projectKey);
      if (res.ok && res.data) {
        setVersions(res.data);
      } else {
        setVersions([]);
        setVersionsError(
          res.error ?? {
            code: 'UPSTREAM_ERROR',
            message: 'Failed to load Jira project versions.',
          },
        );
      }
    } catch (err) {
      setVersions([]);
      setVersionsError({
        code: 'UPSTREAM_ERROR',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to invoke getProjectVersions resolver.',
      });
    } finally {
      setLoadingVersions(false);
    }
  }, []);

  const loadProjectsAndContext = useCallback(async (manual = false) => {
    if (manual) {
      setIsRefreshing(true);
    } else {
      setBootstrapping(true);
    }
    setBridgeError(null);
    setProjectsError(null);

    try {
      const [boot, projRes] = await Promise.all([
        fetchBootstrapStatus(),
        listProjects(),
      ]);
      setBootstrap(boot);

      if (projRes.ok && projRes.data) {
        setProjects(projRes.data);
        const contextKey = boot.project?.key ?? boot.context.projectKey ?? null;
        setSelectedProjectKey((prev) => {
          if (prev && projRes.data!.some((p) => p.key === prev)) return prev;
          if (contextKey && projRes.data!.some((p) => p.key === contextKey)) {
            return contextKey;
          }
          return projRes.data![0]?.key ?? contextKey ?? null;
        });
      } else {
        setProjects([]);
        setProjectsError(
          projRes.error ?? {
            code: 'UPSTREAM_ERROR',
            message: 'Unable to retrieve accessible Jira projects.',
          },
        );
        const fallbackKey = boot.project?.key ?? boot.context.projectKey ?? null;
        if (fallbackKey) setSelectedProjectKey(fallbackKey);
      }
    } catch (err) {
      setBridgeError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the Atlassian Forge bridge.',
      );
    } finally {
      setBootstrapping(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadProjectsAndContext(false);
  }, [loadProjectsAndContext]);

  useEffect(() => {
    if (!selectedProjectKey) {
      setVersions([]);
      setIssuesPayload(null);
      return;
    }
    void loadVersions(selectedProjectKey);
    void loadIssues(selectedProjectKey, selectedVersionId);
  }, [selectedProjectKey, selectedVersionId, loadVersions, loadIssues]);

  const handleSelectProject = (key: string) => {
    if (key === selectedProjectKey) return;
    setSelectedProjectKey(key);
    setSelectedVersionId(null);
  };

  const handleRefresh = () => {
    void loadProjectsAndContext(true);
    if (selectedProjectKey) {
      void loadVersions(selectedProjectKey);
      void loadIssues(selectedProjectKey, selectedVersionId);
    }
  };

  const handleLoadMore = () => {
    if (!selectedProjectKey || !issuesPayload?.nextPageToken) return;
    void loadIssues(
      selectedProjectKey,
      selectedVersionId,
      issuesPayload.nextPageToken,
    );
  };

  const forgeConnected = Boolean(bootstrap?.ok && !bridgeError);
  const showSampleBanner = !LIVE_SECTIONS.has(activeSection);

  const renderSection = () => {
    switch (activeSection) {
      case 'command-center':
        return <CommandCenter onNavigate={setActiveSection} />;
      case 'release-intelligence':
        return (
          <ReleaseIntelligence
            projectKey={selectedProjectKey}
            versions={versions}
            selectedVersionId={selectedVersionId}
            onSelectVersion={setSelectedVersionId}
            issuesPayload={issuesPayload}
            loadingVersions={loadingVersions}
            loadingIssues={loadingIssues}
            loadingMore={loadingMore}
            onLoadMore={handleLoadMore}
            versionsError={versionsError}
            issuesError={issuesError}
            fetchedAt={issuesFetchedAt}
          />
        );
      case 'risk-intelligence':
        return <RiskIntelligence />;
      case 'ai-copilot':
        return <AiCopilot />;
      case 'dependency-explorer':
        return <DependencyExplorer />;
      case 'action-center':
        return <ActionCenter />;
    }
  };

  return (
    <div className="flex min-h-screen bg-ds-surface-sunken text-ds-text">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        forgeConnected={forgeConnected}
        actionCount={SAMPLE_ACTIONS.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeSection={activeSection}
          onOpenMobile={() => setMobileOpen(true)}
          projects={projects}
          selectedProjectKey={selectedProjectKey}
          onSelectProject={handleSelectProject}
          versions={versions}
          selectedVersionId={selectedVersionId}
          onSelectVersion={setSelectedVersionId}
          loadingVersions={loadingVersions}
          isRefreshing={isRefreshing}
          onRefresh={handleRefresh}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
          {showSampleBanner && <SampleDataBanner />}

          {bridgeError && (
            <ErrorBanner
              title="Forge Runtime Bridge Unavailable"
              message={bridgeError}
              hint="Deploy and open ShipSignal AI inside a Jira Cloud project page to connect @forge/bridge to live Jira Cloud APIs."
            />
          )}

          {projectsError && (
            <ErrorBanner
              title={`Failed to Load Jira Projects (${projectsError.code})`}
              message={projectsError.message}
            />
          )}

          {bootstrap?.error && (
            <ErrorBanner
              title={`Jira API Notice (${bootstrap.error.code})`}
              message={bootstrap.error.message}
            />
          )}

          {bootstrapping ? <DashboardSkeleton /> : renderSection()}
        </main>
      </div>
    </div>
  );
}

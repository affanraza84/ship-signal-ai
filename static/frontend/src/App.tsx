import { useCallback, useEffect, useState } from 'react';
import { fetchBootstrapStatus, getForgeContext } from './lib/bridge';
import type {
  BootstrapResponse,
  BridgeProjectContext,
  NavSection,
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

interface BridgeState {
  loading: boolean;
  bridgeContext: BridgeProjectContext | null;
  bootstrap: BootstrapResponse | null;
  bridgeError: string | null;
}

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('command-center');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bridgeState, setBridgeState] = useState<BridgeState>({
    loading: true,
    bridgeContext: null,
    bootstrap: null,
    bridgeError: null,
  });

  const loadBridge = useCallback(async (manual = false) => {
    if (manual) {
      setIsRefreshing(true);
    }

    try {
      const [bridgeContext, bootstrap] = await Promise.all([
        getForgeContext(),
        fetchBootstrapStatus(),
      ]);
      setBridgeState({
        loading: false,
        bridgeContext,
        bootstrap,
        bridgeError: null,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach the Atlassian Forge bridge.';
      setBridgeState({
        loading: false,
        bridgeContext: null,
        bootstrap: null,
        bridgeError: message,
      });
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadBridge(false);
  }, [loadBridge]);

  const project = bridgeState.bootstrap?.project ?? null;
  const projectKeyFallback =
    bridgeState.bootstrap?.context.projectKey ??
    bridgeState.bridgeContext?.projectKey ??
    null;
  const forgeConnected = Boolean(bridgeState.bootstrap?.ok && !bridgeState.bridgeError);

  const renderSection = () => {
    switch (activeSection) {
      case 'command-center':
        return <CommandCenter onNavigate={setActiveSection} />;
      case 'release-intelligence':
        return <ReleaseIntelligence />;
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
    <div className="flex min-h-screen bg-navy-950 text-slate-100">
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
          project={project}
          projectKeyFallback={projectKeyFallback}
          isRefreshing={isRefreshing}
          onRefresh={() => void loadBridge(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
          <SampleDataBanner />

          {bridgeState.bridgeError && (
            <ErrorBanner
              title="Forge Runtime Bridge Unavailable"
              message={bridgeState.bridgeError}
              hint="Deploy and open ShipSignal AI inside a Jira Cloud project page to connect @forge/bridge to the live resolver."
            />
          )}

          {bridgeState.bootstrap?.error && (
            <ErrorBanner
              title={`Jira API Notice (${bridgeState.bootstrap.error.code})`}
              message={bridgeState.bootstrap.error.message}
            />
          )}

          {bridgeState.loading ? <DashboardSkeleton /> : renderSection()}
        </main>
      </div>
    </div>
  );
}

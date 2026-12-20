import { useState } from 'react';
import { AlertTriangle, ArrowRight, ExternalLink, GitBranch } from 'lucide-react';
import type { DependencyNode, ReleaseAnalysisPayload } from '../lib/types';
import { EvidenceChip, PriorityText } from '../components/Badges';
import { EmptyState } from '../components/StateViews';

interface DependencyExplorerProps {
  data: ReleaseAnalysisPayload | null;
}

export function DependencyExplorer({ data }: DependencyExplorerProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  if (!data) {
    return (
      <EmptyState
        title="No Dependency Graph Loaded"
        description="Select a Jira project and version to inspect real blocker links, cross-project dependencies, and cycles."
      />
    );
  }

  const { dependencies } = data;

  if (dependencies.nodes.length === 0) {
    return (
      <EmptyState
        title="No Blocker Dependencies Detected"
        description="None of the loaded Jira issues have 'blocks' or 'is blocked by' issue links recorded in Jira Cloud."
      />
    );
  }

  const selectedNode: DependencyNode =
    dependencies.nodes.find((node) => node.key === selectedKey) ?? dependencies.nodes[0]!;

  const upstream = dependencies.nodes.filter((node) => node.blockedBy.length === 0);
  const blockedMid = dependencies.nodes.filter(
    (node) => node.blockedBy.length > 0 && node.blocks.length > 0,
  );
  const downstream = dependencies.nodes.filter(
    (node) => node.blockedBy.length > 0 && node.blocks.length === 0,
  );

  const renderLane = (title: string, description: string, nodes: DependencyNode[]) => (
    <div className="rounded-lg border border-ds-border bg-ds-surface-sunken p-4">
      <div className="mb-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
          {title} ({nodes.length})
        </h3>
        <p className="mt-0.5 text-[11px] text-ds-text-subtlest">{description}</p>
      </div>
      {nodes.length === 0 ? (
        <p className="text-xs text-ds-text-subtlest">None in this tier.</p>
      ) : (
        <div className="space-y-2.5">
          {nodes.map((node) => {
            const isSelected = node.key === selectedNode.key;
            return (
              <button
                key={node.key}
                type="button"
                onClick={() => setSelectedKey(node.key)}
                aria-pressed={isSelected}
                className={`w-full rounded-md border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-ds-border-selected bg-ds-selected/60 shadow-ds-raised'
                    : 'border-ds-border bg-ds-surface-raised hover:bg-ds-surface-hovered'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <EvidenceChip issueKey={node.key} />
                  {node.isExternal && (
                    <span className="inline-flex items-center gap-1 rounded-[3px] border border-ds-warning-border bg-ds-warning-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ds-warning-text">
                      <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      External
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-medium text-ds-text">
                  {node.summary}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-ds-text-subtlest">
                  <span className="truncate">{node.projectKey}</span>
                  <span>{node.status}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {dependencies.cycles.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-ds-danger-border bg-ds-danger-bg p-3.5 text-xs text-ds-danger-text"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {dependencies.cycles.length} Circular Dependency Cycle
              {dependencies.cycles.length === 1 ? '' : 's'} Detected
            </p>
            <ul className="mt-1 space-y-0.5 font-mono text-[11px]">
              {dependencies.cycles.map((cycle) => (
                <li key={cycle.join('->')}>{cycle.join(' → ')}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ds-border pb-4">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-ds-text-brand" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ds-text">Live Blocker Chain Map</h2>
          </div>
          <span className="text-xs text-ds-text-subtlest">
            {dependencies.nodes.length} linked issues · {dependencies.externalBlockers.length}{' '}
            external blocker{dependencies.externalBlockers.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {renderLane('1. Upstream Roots', 'No unresolved blockers inside scope', upstream)}
          {renderLane('2. Intermediate Blockers', 'Propagating delays downstream', blockedMid)}
          {renderLane('3. Downstream Impact', 'Blocked leaf tasks waiting', downstream)}
        </div>
      </section>

      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceChip issueKey={selectedNode.key} />
          <span className="rounded-[3px] border border-ds-border bg-ds-neutral px-2 py-0.5 text-[11px] font-medium text-ds-text">
            {selectedNode.status}
          </span>
          <PriorityText priority={selectedNode.priority} />
        </div>
        <h3 className="mt-2.5 text-sm font-semibold text-ds-text">{selectedNode.summary}</h3>
        <p className="mt-1 text-xs text-ds-text-subtle">
          Project: {selectedNode.projectKey}
          {selectedNode.isExternal ? ' (outside selected release scope)' : ''}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-ds-border pt-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
              Blocked By ({selectedNode.blockedBy.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedNode.blockedBy.length > 0 ? (
                selectedNode.blockedBy.map((key) => <EvidenceChip key={key} issueKey={key} />)
              ) : (
                <span className="text-xs text-ds-text-subtlest">None</span>
              )}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
              Blocks ({selectedNode.blocks.length})
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {selectedNode.blocks.length > 0 ? (
                selectedNode.blocks.map((key) => (
                  <span key={key} className="inline-flex items-center gap-1">
                    <ArrowRight className="h-3 w-3 text-ds-text-subtlest" aria-hidden="true" />
                    <EvidenceChip issueKey={key} />
                  </span>
                ))
              ) : (
                <span className="text-xs text-ds-text-subtlest">None</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

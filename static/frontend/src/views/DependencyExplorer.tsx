import { useState } from 'react';
import { ArrowRight, ExternalLink, GitBranch } from 'lucide-react';
import { SAMPLE_DEPENDENCIES } from '../data/sampleData';
import type { DependencyNode } from '../lib/types';
import { EvidenceChip, IssueStatusBadge, PriorityLabel } from '../components/Badges';

export function DependencyExplorer() {
  const [selectedKey, setSelectedKey] = useState<string>(SAMPLE_DEPENDENCIES[1]!.key);

  const selectedNode: DependencyNode =
    SAMPLE_DEPENDENCIES.find((node) => node.key === selectedKey) ?? SAMPLE_DEPENDENCIES[0]!;

  const upstream = SAMPLE_DEPENDENCIES.filter((node) => node.blockedBy.length === 0);
  const blockedMid = SAMPLE_DEPENDENCIES.filter(
    (node) => node.blockedBy.length > 0 && node.blocks.length > 0,
  );
  const downstream = SAMPLE_DEPENDENCIES.filter(
    (node) => node.blockedBy.length > 0 && node.blocks.length === 0,
  );

  const renderLane = (title: string, description: string, nodes: DependencyNode[]) => (
    <div className="rounded-lg border border-ds-border bg-ds-surface-sunken p-4">
      <div className="mb-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtle">
          {title}
        </h3>
        <p className="mt-0.5 text-[11px] text-ds-text-subtlest">{description}</p>
      </div>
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
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-[10px] text-ds-text-subtlest">{node.team}</span>
                <IssueStatusBadge status={node.status} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ds-border pb-4">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-ds-text-brand" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ds-text">Blocker Chain Map</h2>
          </div>
          <span className="text-xs text-ds-text-subtlest">
            Select any node to inspect upstream and downstream links
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {renderLane('1. Upstream Roots', 'Issues with no unresolved blockers', upstream)}
          {renderLane('2. Intermediate Blockers', 'Blocked items propagating delay', blockedMid)}
          {renderLane('3. Downstream Impact', 'QA & observability tasks waiting', downstream)}
        </div>
      </section>

      {/* Selected Node Detail */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceChip issueKey={selectedNode.key} />
              <IssueStatusBadge status={selectedNode.status} />
              <PriorityLabel priority={selectedNode.priority} />
            </div>
            <h3 className="mt-2.5 text-sm font-semibold text-ds-text">
              {selectedNode.summary}
            </h3>
            <p className="mt-1 text-xs text-ds-text-subtle">Owning team: {selectedNode.team}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-ds-border pt-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
              Blocked By ({selectedNode.blockedBy.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedNode.blockedBy.length > 0 ? (
                selectedNode.blockedBy.map((key) => <EvidenceChip key={key} issueKey={key} />)
              ) : (
                <span className="text-xs text-ds-text-subtlest">None — root node</span>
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
                    <EvidenceChip key={key} issueKey={key} />
                  </span>
                ))
              ) : (
                <span className="text-xs text-ds-text-subtlest">No downstream items linked</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

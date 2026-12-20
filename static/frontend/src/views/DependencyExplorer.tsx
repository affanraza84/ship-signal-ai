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
    <div className="rounded-xl border border-navy-800 bg-navy-950/60 p-4">
      <div className="mb-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          {title}
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-500">{description}</p>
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
              className={`w-full rounded-lg border p-3 text-left transition-colors ${
                isSelected
                  ? 'border-signal-blue/50 bg-navy-850'
                  : 'border-navy-800 bg-navy-900/90 hover:border-navy-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <EvidenceChip issueKey={node.key} />
                {node.isExternal && (
                  <span className="inline-flex items-center gap-1 rounded border border-signal-amber/30 bg-signal-amber/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                    External
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-2 text-xs font-medium text-slate-100">
                {node.summary}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-[10px] text-slate-500">{node.team}</span>
                <IssueStatusBadge status={node.status} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-navy-800 bg-navy-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-navy-800">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-signal-blue" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Blocker Chain Map</h2>
          </div>
          <span className="text-xs text-slate-400">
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
      <section className="rounded-xl border border-navy-800 bg-navy-900/80 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceChip issueKey={selectedNode.key} />
              <IssueStatusBadge status={selectedNode.status} />
              <PriorityLabel priority={selectedNode.priority} />
            </div>
            <h3 className="mt-2.5 text-sm font-semibold text-white">
              {selectedNode.summary}
            </h3>
            <p className="mt-1 text-xs text-slate-400">Owning team: {selectedNode.team}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-navy-800 pt-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Blocked By ({selectedNode.blockedBy.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedNode.blockedBy.length > 0 ? (
                selectedNode.blockedBy.map((key) => <EvidenceChip key={key} issueKey={key} />)
              ) : (
                <span className="text-xs text-slate-500">None — root node</span>
              )}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Blocks ({selectedNode.blocks.length})
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {selectedNode.blocks.length > 0 ? (
                selectedNode.blocks.map((key) => (
                  <span key={key} className="inline-flex items-center gap-1">
                    <ArrowRight className="h-3 w-3 text-slate-600" aria-hidden="true" />
                    <EvidenceChip issueKey={key} />
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">No downstream items linked</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

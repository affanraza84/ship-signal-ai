import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, ExternalLink, GitBranch } from 'lucide-react';
import type { DependencyNode, ReleaseAnalysisPayload } from '../lib/types';
import { EvidenceChip, PriorityText } from '../components/Badges';
import { EmptyState } from '../components/StateViews';

interface DependencyExplorerProps {
  data: ReleaseAnalysisPayload | null;
}

const NODE_W = 168;
const NODE_H = 54;
const COL_GAP = 104;
const ROW_GAP = 22;
const PAD_X = 24;
const PAD_Y = 24;

export function DependencyExplorer({ data }: DependencyExplorerProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const dependencies = data?.dependencies ?? null;

  const { upstream, blockedMid, downstream, positions, svgWidth, svgHeight } = useMemo(() => {
    const nodes = dependencies?.nodes ?? [];
    const up = nodes.filter((node) => node.blockedBy.length === 0);
    const mid = nodes.filter((node) => node.blockedBy.length > 0 && node.blocks.length > 0);
    const down = nodes.filter((node) => node.blockedBy.length > 0 && node.blocks.length === 0);

    const cols = [up, mid, down];
    const maxRows = Math.max(1, ...cols.map((c) => c.length));
    const width = PAD_X * 2 + 3 * NODE_W + 2 * COL_GAP;
    const height = PAD_Y * 2 + maxRows * NODE_H + (maxRows - 1) * ROW_GAP;

    const pos = new Map<string, { x: number; y: number }>();
    cols.forEach((colNodes, colIdx) => {
      const colHeight = colNodes.length * NODE_H + Math.max(0, colNodes.length - 1) * ROW_GAP;
      const startY = PAD_Y + Math.max(0, (height - PAD_Y * 2 - colHeight) / 2);
      const x = PAD_X + colIdx * (NODE_W + COL_GAP);
      colNodes.forEach((n, rowIdx) => {
        pos.set(n.key, { x, y: startY + rowIdx * (NODE_H + ROW_GAP) });
      });
    });

    return {
      upstream: up,
      blockedMid: mid,
      downstream: down,
      positions: pos,
      svgWidth: width,
      svgHeight: height,
    };
  }, [dependencies]);

  if (!data || !dependencies) {
    return (
      <EmptyState
        title="No Dependency Graph Loaded"
        description="Select a Jira project and version to inspect real blocker links, cross-project dependencies, and cycles."
      />
    );
  }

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

      {/* Interactive SVG Graph */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ds-border pb-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-ds-text-brand" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ds-text">
              Live Jira Issue Dependency Graph
            </h2>
          </div>
          <span className="text-xs text-ds-text-subtlest">
            {dependencies.nodes.length} nodes · {dependencies.edges.length} blocker edges ·{' '}
            {dependencies.externalBlockers.length} external
          </span>
        </div>

        <p className="mt-2 text-[11px] text-ds-text-subtlest sm:hidden">
          Scroll horizontally to view all dependency tiers.
        </p>
        <div className="mt-2 overflow-x-auto rounded-md border border-ds-border bg-ds-surface-sunken sm:mt-4">
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-label="Jira blocker dependency graph"
            className="block min-w-full"
          >
            <defs>
              <marker
                id="dep-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--ds-border-bold, #758195)" />
              </marker>
              <marker
                id="dep-arrow-active"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path
                  d="M 0 0 L 10 5 L 0 10 z"
                  fill="var(--ds-background-brand-bold, #0c66e4)"
                />
              </marker>
            </defs>

            {/* Column labels */}
            <text
              x={PAD_X + NODE_W / 2}
              y={14}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--ds-text-subtlest, #626f86)"
            >
              UPSTREAM ROOTS ({upstream.length})
            </text>
            <text
              x={PAD_X + NODE_W + COL_GAP + NODE_W / 2}
              y={14}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--ds-text-subtlest, #626f86)"
            >
              INTERMEDIATE ({blockedMid.length})
            </text>
            <text
              x={PAD_X + 2 * (NODE_W + COL_GAP) + NODE_W / 2}
              y={14}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--ds-text-subtlest, #626f86)"
            >
              DOWNSTREAM ({downstream.length})
            </text>

            {/* Directed edges */}
            {dependencies.edges.map((edge) => {
              const fromPos = positions.get(edge.from);
              const toPos = positions.get(edge.to);
              if (!fromPos || !toPos) return null;

              const isHighlighted =
                edge.from === selectedNode.key || edge.to === selectedNode.key;
              const x1 = fromPos.x + NODE_W;
              const y1 = fromPos.y + NODE_H / 2;
              const x2 = toPos.x;
              const y2 = toPos.y + NODE_H / 2;
              const midX = (x1 + x2) / 2;

              return (
                <path
                  key={`${edge.from}->${edge.to}`}
                  d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={
                    isHighlighted
                      ? 'var(--ds-background-brand-bold, #0c66e4)'
                      : 'var(--ds-border-bold, #758195)'
                  }
                  strokeWidth={isHighlighted ? 2.2 : 1.4}
                  strokeOpacity={isHighlighted ? 0.95 : 0.55}
                  markerEnd={isHighlighted ? 'url(#dep-arrow-active)' : 'url(#dep-arrow)'}
                />
              );
            })}

            {/* Nodes */}
            {dependencies.nodes.map((node) => {
              const pos = positions.get(node.key);
              if (!pos) return null;
              const isSelected = node.key === selectedNode.key;

              return (
                <g
                  key={node.key}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => setSelectedKey(node.key)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.key}: ${node.summary}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedKey(node.key);
                    }
                  }}
                  className="focus-visible:outline-none"
                >
                  <rect
                    width={NODE_W}
                    height={NODE_H}
                    rx={6}
                    fill={
                      isSelected
                        ? 'var(--ds-background-selected, #e9f2ff)'
                        : 'var(--ds-surface-raised, #ffffff)'
                    }
                    stroke={
                      isSelected
                        ? 'var(--ds-border-selected, #0c66e4)'
                        : node.isExternal
                          ? 'var(--ds-border-warning, #f5cd47)'
                          : 'var(--ds-border, rgba(9, 30, 66, 0.14))'
                    }
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <text
                    x={10}
                    y={20}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                    fill="var(--ds-text-brand, #0c66e4)"
                  >
                    {node.key}
                  </text>
                  {node.isExternal && (
                    <text
                      x={NODE_W - 10}
                      y={20}
                      textAnchor="end"
                      fontSize="9"
                      fontWeight="600"
                      fill="var(--ds-text-warning, #7f5f01)"
                    >
                      EXT
                    </text>
                  )}
                  <text
                    x={10}
                    y={38}
                    fontSize="10"
                    fill="var(--ds-text-subtle, #44546f)"
                  >
                    {node.summary.length > 24
                      ? `${node.summary.slice(0, 23)}…`
                      : node.summary}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Selected Node Detail */}
      <section className="rounded-lg border border-ds-border bg-ds-surface-raised p-5 shadow-ds-raised">
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceChip issueKey={selectedNode.key} />
          <span className="rounded-[3px] border border-ds-border bg-ds-neutral px-2 py-0.5 text-[11px] font-medium text-ds-text">
            {selectedNode.status}
          </span>
          <PriorityText priority={selectedNode.priority} />
          {selectedNode.isExternal && (
            <span className="inline-flex items-center gap-1 rounded-[3px] border border-ds-warning-border bg-ds-warning-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ds-warning-text">
              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
              External
            </span>
          )}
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

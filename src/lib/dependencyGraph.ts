import type {
  DependencyGraph,
  DependencyNode,
  NormalizedIssue,
} from '../types/contracts';

function isLinkDone(statusCategory: string | null): boolean {
  const lower = (statusCategory ?? '').toLowerCase();
  return lower === 'done' || lower === 'complete';
}

function getOrCreateNode(
  nodeMap: Map<string, DependencyNode>,
  key: string,
  defaults: Omit<DependencyNode, 'key' | 'blockedBy' | 'blocks'>,
): DependencyNode {
  const existing = nodeMap.get(key);
  if (existing) return existing;

  const created: DependencyNode = {
    key,
    summary: defaults.summary,
    projectKey: defaults.projectKey,
    status: defaults.status,
    statusCategory: defaults.statusCategory,
    priority: defaults.priority,
    isExternal: defaults.isExternal,
    blockedBy: [],
    blocks: [],
  };
  nodeMap.set(key, created);
  return created;
}

function pushUnique(list: string[], value: string): void {
  if (!list.includes(value)) list.push(value);
}

function detectCycles(nodeMap: Map<string, DependencyNode>): string[][] {
  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];
  const cycles: string[][] = [];
  const seenSignatures = new Set<string>();

  const dfs = (key: string) => {
    visited.add(key);
    stack.add(key);
    path.push(key);

    const node = nodeMap.get(key);
    if (node) {
      for (const nextKey of node.blocks) {
        if (!visited.has(nextKey)) {
          dfs(nextKey);
        } else if (stack.has(nextKey)) {
          const startIdx = path.indexOf(nextKey);
          if (startIdx >= 0) {
            const cycleNodes = path.slice(startIdx);
            const signature = [...cycleNodes].sort().join('->');
            if (!seenSignatures.has(signature)) {
              seenSignatures.add(signature);
              cycles.push([...cycleNodes, nextKey]);
            }
          }
        }
      }
    }

    path.pop();
    stack.delete(key);
  };

  for (const key of nodeMap.keys()) {
    if (!visited.has(key)) dfs(key);
  }

  return cycles;
}

export function buildDependencyGraph(issues: NormalizedIssue[]): DependencyGraph {
  const inScopeKeys = new Set(issues.map((i) => i.key));
  const nodeMap = new Map<string, DependencyNode>();
  const edges: DependencyGraph['edges'] = [];
  const edgeKeys = new Set<string>();
  const externalBlockersSet = new Set<string>();
  const unresolvedBlockedSet = new Set<string>();

  const addEdge = (from: string, to: string, relation: string, isBlocker: boolean) => {
    const sig = `${from}=>${to}:${relation}`;
    if (edgeKeys.has(sig)) return;
    edgeKeys.add(sig);
    edges.push({ from, to, relation, isBlocker });
  };

  // Only populate nodes participating in at least one link so the graph stays focused.
  for (const issue of issues) {
    if (issue.links.length === 0) continue;

    const currentNode = getOrCreateNode(nodeMap, issue.key, {
      summary: issue.summary,
      projectKey: issue.projectKey,
      status: issue.status,
      statusCategory: issue.statusCategory,
      priority: issue.priority,
      isExternal: false,
    });

    for (const link of issue.links) {
      if (!link.isBlockerRelation) continue;

      const linkedIsExternal = !inScopeKeys.has(link.linkedIssueKey);
      const linkedProjectKey = link.linkedIssueKey.split('-')[0] ?? 'EXTERNAL';
      const linkedNode = getOrCreateNode(nodeMap, link.linkedIssueKey, {
        summary: link.linkedIssueSummary,
        projectKey: linkedProjectKey,
        status: link.linkedIssueStatus ?? 'Unknown',
        statusCategory: link.linkedIssueStatusCategory ?? 'Unknown',
        priority: link.linkedIssuePriority ?? 'Unspecified',
        isExternal: linkedIsExternal,
      });

      const relLower = link.relation.toLowerCase();
      const currentIsBlockedByLinked =
        relLower.includes('blocked by') || (link.direction === 'inward' && !relLower.includes('blocks'));

      if (currentIsBlockedByLinked) {
        pushUnique(currentNode.blockedBy, linkedNode.key);
        pushUnique(linkedNode.blocks, currentNode.key);
        addEdge(linkedNode.key, currentNode.key, 'blocks', true);

        const linkedDone = isLinkDone(linkedNode.statusCategory);
        const currentDone = issue.statusCategory === 'Done';
        if (!linkedDone && !currentDone) {
          unresolvedBlockedSet.add(currentNode.key);
          if (linkedNode.isExternal) {
            externalBlockersSet.add(linkedNode.key);
          }
        }
      } else {
        pushUnique(currentNode.blocks, linkedNode.key);
        pushUnique(linkedNode.blockedBy, currentNode.key);
        addEdge(currentNode.key, linkedNode.key, 'blocks', true);

        const linkedDone = isLinkDone(linkedNode.statusCategory);
        const currentDone = issue.statusCategory === 'Done';
        if (!currentDone && !linkedDone && !linkedNode.isExternal) {
          unresolvedBlockedSet.add(linkedNode.key);
        }
      }
    }
  }

  // Prune any node that ended up with no blocker edges (e.g., only "relates to" links).
  for (const [key, node] of nodeMap.entries()) {
    if (node.blockedBy.length === 0 && node.blocks.length === 0) {
      nodeMap.delete(key);
    }
  }

  const cycles = detectCycles(nodeMap);

  return {
    nodes: Array.from(nodeMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    edges,
    cycles,
    externalBlockers: Array.from(externalBlockersSet).sort(),
    unresolvedBlockedKeys: Array.from(unresolvedBlockedSet).sort(),
  };
}

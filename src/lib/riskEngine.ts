import type {
  ActionRecommendation,
  DependencyGraph,
  NormalizedIssue,
  ReadinessTier,
  RiskAssessment,
  RiskFactorResult,
  RiskFinding,
  RiskSeverity,
  RiskWeights,
} from '../types/contracts';

export const DEFAULT_RISK_WEIGHTS: RiskWeights = {
  criticalBugs: 30,
  blockedDependencies: 25,
  highPriorityOpen: 20,
  incompleteRequirements: 15,
  ownershipAndStaleness: 10,
};

export const READINESS_THRESHOLDS = {
  GO: 80,
  CAUTION: 55,
} as const;

const STALE_DAYS_THRESHOLD = 5;
const CRITICAL_PRIORITIES = new Set(['highest', 'critical', 'blocker']);
const HIGH_PRIORITIES = new Set(['highest', 'high', 'critical', 'blocker']);
const REQUIREMENT_TYPES = new Set(['story', 'task', 'requirement', 'epic', 'feature']);

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function normalizeWeights(custom?: Partial<RiskWeights>): RiskWeights {
  const merged: RiskWeights = {
    criticalBugs: custom?.criticalBugs ?? DEFAULT_RISK_WEIGHTS.criticalBugs,
    blockedDependencies: custom?.blockedDependencies ?? DEFAULT_RISK_WEIGHTS.blockedDependencies,
    highPriorityOpen: custom?.highPriorityOpen ?? DEFAULT_RISK_WEIGHTS.highPriorityOpen,
    incompleteRequirements:
      custom?.incompleteRequirements ?? DEFAULT_RISK_WEIGHTS.incompleteRequirements,
    ownershipAndStaleness:
      custom?.ownershipAndStaleness ?? DEFAULT_RISK_WEIGHTS.ownershipAndStaleness,
  };

  const total =
    merged.criticalBugs +
    merged.blockedDependencies +
    merged.highPriorityOpen +
    merged.incompleteRequirements +
    merged.ownershipAndStaleness;

  if (total <= 0) return { ...DEFAULT_RISK_WEIGHTS };
  if (Math.abs(total - 100) < 0.01) return merged;

  const scale = 100 / total;
  return {
    criticalBugs: round1(merged.criticalBugs * scale),
    blockedDependencies: round1(merged.blockedDependencies * scale),
    highPriorityOpen: round1(merged.highPriorityOpen * scale),
    incompleteRequirements: round1(merged.incompleteRequirements * scale),
    ownershipAndStaleness: round1(merged.ownershipAndStaleness * scale),
  };
}

function severityFromRatio(ratio: number, count: number): RiskSeverity {
  if (count === 0) return 'low';
  if (ratio >= 0.65) return 'critical';
  if (ratio >= 0.4) return 'high';
  if (ratio >= 0.15) return 'medium';
  return 'low';
}

function daysSince(iso: string, nowMs: number): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, (nowMs - parsed) / (1000 * 60 * 60 * 24));
}

function determineTier(score: number): ReadinessTier {
  if (score >= READINESS_THRESHOLDS.GO) return 'GO';
  if (score >= READINESS_THRESHOLDS.CAUTION) return 'CAUTION';
  return 'HOLD';
}

function computeConfidence(issues: NormalizedIssue[], truncated: boolean): number {
  if (issues.length === 0) return 20;
  let score = 90;
  const missingDescription = issues.filter((i) => !i.descriptionText).length;
  const missingAssignee = issues.filter((i) => !i.assignee && i.statusCategory !== 'Done').length;

  if (truncated) score -= 20;
  if (missingDescription / issues.length > 0.5) score -= 12;
  if (missingAssignee / issues.length > 0.3) score -= 8;
  if (issues.length < 3) score -= 10;

  return Math.max(25, Math.min(95, score));
}

export function evaluateReleaseRisk(params: {
  issues: NormalizedIssue[];
  dependencies: DependencyGraph;
  weights?: Partial<RiskWeights>;
  truncated?: boolean;
  now?: Date;
}): RiskAssessment {
  const { issues, dependencies } = params;
  const weights = normalizeWeights(params.weights);
  const nowMs = (params.now ?? new Date()).getTime();
  const truncated = params.truncated ?? false;

  const openIssues = issues.filter((i) => i.statusCategory !== 'Done');
  const completedIssues = issues.filter((i) => i.statusCategory === 'Done');
  const inProgressIssues = issues.filter((i) => i.statusCategory === 'In Progress');
  const toDoIssues = issues.filter((i) => i.statusCategory === 'To Do');

  // 1. Unresolved critical bugs
  const criticalBugs = openIssues.filter(
    (i) =>
      i.issueType.toLowerCase() === 'bug' &&
      CRITICAL_PRIORITIES.has(i.priority.toLowerCase()),
  );
  const criticalBugRatio = clamp01(criticalBugs.length / 2);

  // 2. Blocked dependencies (plus cycle penalty)
  const blockedKeys = dependencies.unresolvedBlockedKeys;
  const externalKeys = dependencies.externalBlockers;
  const cyclePenalty = dependencies.cycles.length > 0 ? 0.3 : 0;
  const depRatio = clamp01(
    blockedKeys.length * 0.25 + externalKeys.length * 0.2 + cyclePenalty,
  );

  // 3. High-priority open issues
  const highPriorityOpen = openIssues.filter((i) =>
    HIGH_PRIORITIES.has(i.priority.toLowerCase()),
  );
  const highPrioRatio = clamp01(highPriorityOpen.length / 5);

  // 4. Incomplete requirements
  const requirements = issues.filter((i) =>
    REQUIREMENT_TYPES.has(i.issueType.toLowerCase()),
  );
  const incompleteRequirements = requirements.filter((i) => i.statusCategory !== 'Done');
  const reqRatio =
    requirements.length > 0
      ? clamp01(incompleteRequirements.length / requirements.length)
      : 0;

  // 5. Ownership & staleness
  const unassignedOpen = openIssues.filter((i) => !i.assignee);
  const staleOpen = openIssues.filter((i) => {
    const age = daysSince(i.updated, nowMs);
    return age !== null && age >= STALE_DAYS_THRESHOLD;
  });
  const ownershipRatio = clamp01(
    openIssues.length > 0
      ? (unassignedOpen.length * 0.6 + staleOpen.length * 0.4) / openIssues.length
      : 0,
  );

  const factors: RiskFactorResult[] = [
    {
      id: 'criticalBugs',
      name: 'Unresolved Critical Bugs',
      category: 'Critical Bugs',
      severity: severityFromRatio(criticalBugRatio, criticalBugs.length),
      weight: weights.criticalBugs,
      normalizedPenalty: round1(criticalBugRatio * 100) / 100,
      score: round1(criticalBugRatio * weights.criticalBugs),
      maxScore: weights.criticalBugs,
      rawCount: criticalBugs.length,
      summary:
        criticalBugs.length === 0
          ? 'No unresolved critical/highest-priority bugs detected.'
          : `${criticalBugs.length} unresolved critical bug${criticalBugs.length === 1 ? '' : 's'} remain open.`,
      formula: 'min(1, criticalBugs / 2) × weight',
      evidenceKeys: criticalBugs.map((i) => i.key),
    },
    {
      id: 'blockedDependencies',
      name: 'Blocked Dependencies & Cycles',
      category: 'Dependencies',
      severity: severityFromRatio(depRatio, blockedKeys.length + dependencies.cycles.length),
      weight: weights.blockedDependencies,
      normalizedPenalty: round1(depRatio * 100) / 100,
      score: round1(depRatio * weights.blockedDependencies),
      maxScore: weights.blockedDependencies,
      rawCount: blockedKeys.length + externalKeys.length + dependencies.cycles.length,
      summary:
        blockedKeys.length === 0 && dependencies.cycles.length === 0
          ? 'No active blocker chains or dependency cycles detected.'
          : `${blockedKeys.length} blocked issue${blockedKeys.length === 1 ? '' : 's'}, ${externalKeys.length} external blocker${externalKeys.length === 1 ? '' : 's'}, and ${dependencies.cycles.length} cycle${dependencies.cycles.length === 1 ? '' : 's'}.`,
      formula: 'min(1, blocked×0.25 + external×0.20 + cycle×0.30) × weight',
      evidenceKeys: Array.from(
        new Set([...blockedKeys, ...externalKeys, ...dependencies.cycles.flat()]),
      ),
    },
    {
      id: 'highPriorityOpen',
      name: 'High-Priority Open Issues',
      category: 'High Priority',
      severity: severityFromRatio(highPrioRatio, highPriorityOpen.length),
      weight: weights.highPriorityOpen,
      normalizedPenalty: round1(highPrioRatio * 100) / 100,
      score: round1(highPrioRatio * weights.highPriorityOpen),
      maxScore: weights.highPriorityOpen,
      rawCount: highPriorityOpen.length,
      summary:
        highPriorityOpen.length === 0
          ? 'All High/Highest priority issues are completed.'
          : `${highPriorityOpen.length} High/Highest priority issue${highPriorityOpen.length === 1 ? '' : 's'} remain open.`,
      formula: 'min(1, highPriorityOpen / 5) × weight',
      evidenceKeys: highPriorityOpen.map((i) => i.key),
    },
    {
      id: 'incompleteRequirements',
      name: 'Incomplete Requirements',
      category: 'Requirements',
      severity: severityFromRatio(reqRatio, incompleteRequirements.length),
      weight: weights.incompleteRequirements,
      normalizedPenalty: round1(reqRatio * 100) / 100,
      score: round1(reqRatio * weights.incompleteRequirements),
      maxScore: weights.incompleteRequirements,
      rawCount: incompleteRequirements.length,
      summary:
        requirements.length === 0
          ? 'No requirement-type issues (Story/Task/Epic) found in scope.'
          : `${incompleteRequirements.length} of ${requirements.length} requirement issue${requirements.length === 1 ? '' : 's'} are not yet Done.`,
      formula: '(incompleteRequirements / totalRequirements) × weight',
      evidenceKeys: incompleteRequirements.map((i) => i.key),
    },
    {
      id: 'ownershipAndStaleness',
      name: 'Ownership & Staleness Gaps',
      category: 'Ownership',
      severity: severityFromRatio(ownershipRatio, unassignedOpen.length + staleOpen.length),
      weight: weights.ownershipAndStaleness,
      normalizedPenalty: round1(ownershipRatio * 100) / 100,
      score: round1(ownershipRatio * weights.ownershipAndStaleness),
      maxScore: weights.ownershipAndStaleness,
      rawCount: unassignedOpen.length + staleOpen.length,
      summary:
        unassignedOpen.length === 0 && staleOpen.length === 0
          ? 'All open issues are assigned and actively updated.'
          : `${unassignedOpen.length} unassigned and ${staleOpen.length} stale (≥${STALE_DAYS_THRESHOLD}d) open issue${unassignedOpen.length + staleOpen.length === 1 ? '' : 's'}.`,
      formula: '((unassigned×0.6 + stale×0.4) / openIssues) × weight',
      evidenceKeys: Array.from(
        new Set([...unassignedOpen.map((i) => i.key), ...staleOpen.map((i) => i.key)]),
      ),
    },
  ];

  const totalRiskPenalty = round1(factors.reduce((sum, f) => sum + f.score, 0));
  const readinessScore = Math.max(0, Math.min(100, Math.round(100 - totalRiskPenalty)));
  const tier = determineTier(readinessScore);

  const findings: RiskFinding[] = [];
  for (const bug of criticalBugs) {
    findings.push({
      id: `finding-bug-${bug.key}`,
      category: 'Critical Bugs',
      severity: 'critical',
      title: `Critical bug ${bug.key} is unresolved`,
      detail: `${bug.summary} (Status: ${bug.status}, Priority: ${bug.priority}).`,
      evidenceKeys: [bug.key],
    });
  }
  for (const key of blockedKeys) {
    findings.push({
      id: `finding-blocked-${key}`,
      category: 'Dependencies',
      severity: 'high',
      title: `Issue ${key} is blocked by unresolved dependencies`,
      detail: `Blocked by an open upstream issue; verify blocker resolution before release.`,
      evidenceKeys: [key, ...externalKeys].slice(0, 5),
    });
  }
  for (const cycle of dependencies.cycles) {
    findings.push({
      id: `finding-cycle-${cycle.join('-')}`,
      category: 'Dependencies',
      severity: 'critical',
      title: `Dependency cycle detected (${cycle.join(' → ')})`,
      detail: `Circular blocker relationships prevent clean sequential resolution.`,
      evidenceKeys: Array.from(new Set(cycle)),
    });
  }
  if (unassignedOpen.length > 0) {
    findings.push({
      id: 'finding-unassigned',
      category: 'Ownership',
      severity: unassignedOpen.length >= 3 ? 'high' : 'medium',
      title: `${unassignedOpen.length} open issue${unassignedOpen.length === 1 ? '' : 's'} lack an assignee`,
      detail: `Unassigned scope increases triage and handoff risk ahead of release.`,
      evidenceKeys: unassignedOpen.map((i) => i.key),
    });
  }

  // Prioritized recommendations (strictly derived from real findings)
  const recommendations: ActionRecommendation[] = [];
  if (criticalBugs.length > 0) {
    recommendations.push({
      id: 'rec-critical-bugs',
      title: `Resolve ${criticalBugs.length} critical bug${criticalBugs.length === 1 ? '' : 's'} before shipping`,
      rationale:
        'Unresolved Highest/Critical bugs carry the highest production incident probability and directly trigger HOLD/CAUTION gating.',
      severity: 'critical',
      suggestedType: 'Bug',
      suggestedPriority: 'Highest',
      linkedFactorId: 'criticalBugs',
      evidenceKeys: criticalBugs.map((i) => i.key),
    });
  }
  if (externalKeys.length > 0 || blockedKeys.length > 0) {
    recommendations.push({
      id: 'rec-dependencies',
      title:
        externalKeys.length > 0
          ? `Escalate ${externalKeys.length} external blocker${externalKeys.length === 1 ? '' : 's'} to owning teams`
          : `Clear ${blockedKeys.length} internal blocker link${blockedKeys.length === 1 ? '' : 's'}`,
      rationale:
        'Blocked dependency chains stall downstream QA verification and delay release freeze readiness.',
      severity: externalKeys.length > 0 ? 'critical' : 'high',
      suggestedType: 'Task',
      suggestedPriority: 'Highest',
      linkedFactorId: 'blockedDependencies',
      evidenceKeys: Array.from(new Set([...externalKeys, ...blockedKeys])),
    });
  }
  if (dependencies.cycles.length > 0) {
    recommendations.push({
      id: 'rec-cycles',
      title: `Break ${dependencies.cycles.length} circular blocker dependency chain${dependencies.cycles.length === 1 ? '' : 's'}`,
      rationale: 'Circular links obscure delivery order and must be untangled before release tracking is trustworthy.',
      severity: 'critical',
      suggestedType: 'Task',
      suggestedPriority: 'High',
      linkedFactorId: 'blockedDependencies',
      evidenceKeys: Array.from(new Set(dependencies.cycles.flat())),
    });
  }
  if (unassignedOpen.length > 0) {
    recommendations.push({
      id: 'rec-ownership',
      title: `Assign owners to ${unassignedOpen.length} unassigned open issue${unassignedOpen.length === 1 ? '' : 's'}`,
      rationale: 'Explicit ownership shortens resolution lead time and prevents late-stage surprises.',
      severity: unassignedOpen.length >= 3 ? 'high' : 'medium',
      suggestedType: 'Task',
      suggestedPriority: 'High',
      linkedFactorId: 'ownershipAndStaleness',
      evidenceKeys: unassignedOpen.map((i) => i.key),
    });
  }
  if (incompleteRequirements.length > 0 && completedIssues.length < issues.length) {
    recommendations.push({
      id: 'rec-scope',
      title: `Triage ${incompleteRequirements.length} incomplete requirement${incompleteRequirements.length === 1 ? '' : 's'} (ship or defer)`,
      rationale: 'Decide which open stories/tasks must complete in this version versus defer to the next release.',
      severity: reqRatio >= 0.5 ? 'high' : 'medium',
      suggestedType: 'Task',
      suggestedPriority: 'Medium',
      linkedFactorId: 'incompleteRequirements',
      evidenceKeys: incompleteRequirements.map((i) => i.key),
    });
  }

  const severityOrder: Record<RiskSeverity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  recommendations.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const statusCountsMap = new Map<string, number>();
  for (const issue of issues) {
    statusCountsMap.set(issue.status, (statusCountsMap.get(issue.status) ?? 0) + 1);
  }
  const statusBreakdown = Array.from(statusCountsMap.entries())
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count);

  const completionPct =
    issues.length > 0 ? Math.round((completedIssues.length / issues.length) * 100) : 0;

  return {
    readinessScore,
    totalRiskPenalty,
    tier,
    confidence: computeConfidence(issues, truncated),
    weights,
    metrics: {
      totalIssues: issues.length,
      completedIssues: completedIssues.length,
      inProgressIssues: inProgressIssues.length,
      toDoIssues: toDoIssues.length,
      completionPct,
      unresolvedCriticalBugs: criticalBugs.length,
      blockedIssues: blockedKeys.length,
      externalBlockers: externalKeys.length,
      highPriorityOpen: highPriorityOpen.length,
      incompleteRequirements: incompleteRequirements.length,
      unassignedOpen: unassignedOpen.length,
      staleOpen: staleOpen.length,
    },
    factors,
    findings,
    recommendations,
    statusBreakdown,
    evaluatedAt: new Date(nowMs).toISOString(),
  };
}

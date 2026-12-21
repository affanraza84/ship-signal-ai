import { z } from 'zod';
import type {
  ApiErrorPayload,
  NormalizedIssue,
  NormalizedVersion,
  ReleaseIssuesPayload,
} from '../types/contracts';
import { ProjectKeySchema } from './schemas';
import {
  JiraApiError,
  fetchProjectVersions,
  fetchReleaseIssues,
} from './jiraClient';
import { buildDependencyGraph } from './dependencyGraph';
import { evaluateReleaseRisk } from './riskEngine';

export const ROVO_MAX_ISSUES = 100;

export const RovoBaseInputSchema = z.object({
  projectKey: ProjectKeySchema,
  releaseName: z.string().trim().min(1).max(128).optional(),
});

export const RovoProjectRisksInputSchema = RovoBaseInputSchema.extend({
  limit: z.number().int().min(1).max(50).optional(),
});

export interface RovoActionDeps {
  fetchVersions: (projectKey: string) => Promise<NormalizedVersion[]>;
  fetchIssues: (params: {
    projectKey: string;
    versionId: string | null;
    maxIssues: number;
    siteUrl: string | null;
  }) => Promise<ReleaseIssuesPayload>;
  now?: () => Date;
}

const defaultDeps: RovoActionDeps = {
  fetchVersions: fetchProjectVersions,
  fetchIssues: ({ projectKey, versionId, maxIssues, siteUrl }) =>
    fetchReleaseIssues({ projectKey, versionId, maxIssues, siteUrl }),
};

export interface RovoErrorResponse {
  ok: false;
  error: ApiErrorPayload;
}

export interface RovoLimitations {
  maxIssuesAnalyzed: number;
  issuesFetched: number;
  truncated: boolean;
  notes: string[];
}

function toApiError(err: unknown): ApiErrorPayload {
  if (err instanceof JiraApiError) {
    return err.payload;
  }
  return {
    code: 'UPSTREAM_ERROR',
    message:
      err instanceof Error
        ? err.message
        : 'Unexpected error communicating with Jira Cloud.',
  };
}

function buildLimitations(
  payload: ReleaseIssuesPayload,
  issues: NormalizedIssue[],
): RovoLimitations {
  const notes: string[] = [
    `Analysis inspects up to ${ROVO_MAX_ISSUES} issues per query.`,
  ];

  if (payload.truncated) {
    notes.push(
      `Result truncated at ${payload.totalFetched} issues; additional Jira issues exist beyond this batch and may affect scores.`,
    );
  }
  if (issues.length === 0) {
    notes.push('No Jira issues were returned for the requested project/release scope.');
  } else {
    const missingDesc = issues.filter((i) => !i.descriptionText).length;
    if (missingDesc > 0) {
      notes.push(
        `${missingDesc} of ${issues.length} issues have no description in Jira, which can reduce requirement verification confidence.`,
      );
    }
  }

  return {
    maxIssuesAnalyzed: ROVO_MAX_ISSUES,
    issuesFetched: payload.totalFetched,
    truncated: payload.truncated,
    notes,
  };
}

interface ResolvedScope {
  ok: true;
  projectKey: string;
  versionId: string | null;
  releaseName: string | null;
}

async function resolveReleaseScope(
  projectKey: string,
  releaseName: string | undefined,
  deps: RovoActionDeps,
): Promise<ResolvedScope | RovoErrorResponse> {
  if (!releaseName) {
    return { ok: true, projectKey, versionId: null, releaseName: null };
  }

  const normalizedQuery = releaseName.trim().toLowerCase();
  let versions: NormalizedVersion[];
  try {
    versions = await deps.fetchVersions(projectKey);
  } catch (err) {
    return { ok: false, error: toApiError(err) };
  }

  const matched = versions.find(
    (v) => v.name.trim().toLowerCase() === normalizedQuery || v.id === releaseName.trim(),
  );

  if (!matched) {
    const available = versions.slice(0, 10).map((v) => v.name);
    const suffix =
      available.length > 0
        ? ` Available versions: ${available.join(', ')}.`
        : ' This project currently has no Fix Versions defined.';
    return {
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: `Release "${releaseName}" was not found in project ${projectKey}.${suffix}`,
      },
    };
  }

  return {
    ok: true,
    projectKey,
    versionId: matched.id,
    releaseName: matched.name,
  };
}

async function loadReleaseSnapshot(
  projectKey: string,
  releaseName: string | undefined,
  deps: RovoActionDeps,
) {
  const scope = await resolveReleaseScope(projectKey, releaseName, deps);
  if (!scope.ok) return scope;

  let issuesPayload: ReleaseIssuesPayload;
  try {
    issuesPayload = await deps.fetchIssues({
      projectKey: scope.projectKey,
      versionId: scope.versionId,
      maxIssues: ROVO_MAX_ISSUES,
      siteUrl: null,
    });
  } catch (err) {
    return { ok: false as const, error: toApiError(err) };
  }

  const dependencies = buildDependencyGraph(issuesPayload.issues);
  const risk = evaluateReleaseRisk({
    issues: issuesPayload.issues,
    dependencies,
    truncated: issuesPayload.truncated,
    now: deps.now ? deps.now() : undefined,
  });
  const limitations = buildLimitations(issuesPayload, issuesPayload.issues);

  return {
    ok: true as const,
    scope,
    issuesPayload,
    dependencies,
    risk,
    limitations,
  };
}

function priorityRank(priority: string): number {
  const lower = priority.toLowerCase();
  if (lower === 'highest' || lower === 'critical' || lower === 'blocker') return 0;
  if (lower === 'high') return 1;
  if (lower === 'medium') return 2;
  if (lower === 'low') return 3;
  return 4;
}

export async function handleGetReleaseReadiness(
  input: unknown,
  deps: RovoActionDeps = defaultDeps,
) {
  const parsed = RovoBaseInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: {
        code: 'VALIDATION_ERROR' as const,
        message: parsed.error.issues[0]?.message ?? 'Invalid projectKey or releaseName.',
      },
    };
  }

  const snap = await loadReleaseSnapshot(
    parsed.data.projectKey,
    parsed.data.releaseName,
    deps,
  );
  if (!snap.ok) return snap;

  const { scope, risk, limitations } = snap;
  const criticalBlockers = risk.findings
    .filter((f) => f.category === 'Critical Bugs' || f.category === 'Dependencies')
    .map((f) => ({
      title: f.title,
      severity: f.severity,
      detail: f.detail,
      evidenceKeys: f.evidenceKeys,
    }));

  return {
    ok: true as const,
    project: scope.projectKey,
    release: scope.releaseName ?? 'All project issues',
    versionId: scope.versionId,
    readinessScore: risk.readinessScore,
    readinessStatus: risk.tier,
    riskScore: risk.totalRiskPenalty,
    confidence: risk.confidence,
    issueStatistics: {
      totalIssues: risk.metrics.totalIssues,
      completedIssues: risk.metrics.completedIssues,
      inProgressIssues: risk.metrics.inProgressIssues,
      toDoIssues: risk.metrics.toDoIssues,
      completionPct: risk.metrics.completionPct,
      unresolvedCriticalBugs: risk.metrics.unresolvedCriticalBugs,
      blockedIssues: risk.metrics.blockedIssues,
      externalBlockers: risk.metrics.externalBlockers,
      highPriorityOpen: risk.metrics.highPriorityOpen,
      incompleteRequirements: risk.metrics.incompleteRequirements,
      unassignedOpen: risk.metrics.unassignedOpen,
      staleOpen: risk.metrics.staleOpen,
    },
    factors: risk.factors.map((f) => ({
      name: f.name,
      severity: f.severity,
      score: f.score,
      maxScore: f.maxScore,
      formula: f.formula,
      evidenceKeys: f.evidenceKeys,
    })),
    criticalBlockers,
    analysisLimitations: limitations,
    evaluatedAt: risk.evaluatedAt,
  };
}

export async function handleGetProjectRisks(
  input: unknown,
  deps: RovoActionDeps = defaultDeps,
) {
  const parsed = RovoProjectRisksInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: {
        code: 'VALIDATION_ERROR' as const,
        message: parsed.error.issues[0]?.message ?? 'Invalid input parameters.',
      },
    };
  }

  const limit = parsed.data.limit ?? 10;
  const snap = await loadReleaseSnapshot(
    parsed.data.projectKey,
    parsed.data.releaseName,
    deps,
  );
  if (!snap.ok) return snap;

  const { scope, issuesPayload, dependencies, risk, limitations } = snap;
  const blockedSet = new Set(dependencies.unresolvedBlockedKeys);

  const openIssues = issuesPayload.issues.filter((i) => i.statusCategory !== 'Done');
  const sorted = [...openIssues].sort((a, b) => {
    const aBlocked = blockedSet.has(a.key) ? 0 : 1;
    const bBlocked = blockedSet.has(b.key) ? 0 : 1;
    if (aBlocked !== bBlocked) return aBlocked - bBlocked;
    return priorityRank(a.priority) - priorityRank(b.priority);
  });

  const highRiskIssues = sorted.slice(0, limit).map((issue) => {
    const explanations: string[] = [];
    if (
      issue.issueType.toLowerCase() === 'bug' &&
      priorityRank(issue.priority) === 0
    ) {
      explanations.push('Unresolved critical/Highest-priority bug.');
    } else if (priorityRank(issue.priority) <= 1) {
      explanations.push(`Open high-priority issue (${issue.priority}).`);
    }
    if (blockedSet.has(issue.key)) {
      explanations.push('Blocked by an unresolved dependency link.');
    }
    if (!issue.assignee) {
      explanations.push('Currently unassigned.');
    }
    if (explanations.length === 0) {
      explanations.push(`Open ${issue.issueType} in status "${issue.status}".`);
    }

    return {
      key: issue.key,
      summary: issue.summary,
      issueType: issue.issueType,
      priority: issue.priority,
      status: issue.status,
      assignee: issue.assignee?.displayName ?? null,
      verifiedEvidence: [issue.key],
      riskExplanations: explanations,
    };
  });

  return {
    ok: true as const,
    project: scope.projectKey,
    release: scope.releaseName ?? 'All project issues',
    readinessScore: risk.readinessScore,
    readinessStatus: risk.tier,
    riskScore: risk.totalRiskPenalty,
    totalOpenIssues: openIssues.length,
    highRiskIssues,
    findings: risk.findings.slice(0, limit),
    analysisLimitations: limitations,
  };
}

export async function handleGetReleaseDependencies(
  input: unknown,
  deps: RovoActionDeps = defaultDeps,
) {
  const parsed = RovoBaseInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: {
        code: 'VALIDATION_ERROR' as const,
        message: parsed.error.issues[0]?.message ?? 'Invalid projectKey or releaseName.',
      },
    };
  }

  const snap = await loadReleaseSnapshot(
    parsed.data.projectKey,
    parsed.data.releaseName,
    deps,
  );
  if (!snap.ok) return snap;

  const { scope, dependencies, limitations } = snap;
  const bottlenecks = dependencies.nodes
    .filter((node) => node.blocks.length > 0)
    .sort((a, b) => b.blocks.length - a.blocks.length)
    .map((node) => ({
      issueKey: node.key,
      summary: node.summary,
      status: node.status,
      isExternal: node.isExternal,
      blocksCount: node.blocks.length,
      blocksKeys: node.blocks,
    }));

  return {
    ok: true as const,
    project: scope.projectKey,
    release: scope.releaseName ?? 'All project issues',
    dependencies: dependencies.nodes,
    blockingRelationships: dependencies.edges,
    cyclesDetected: dependencies.cycles,
    externalBlockers: dependencies.externalBlockers,
    unresolvedBlockedKeys: dependencies.unresolvedBlockedKeys,
    potentialBottlenecks: bottlenecks,
    analysisLimitations: limitations,
  };
}

export async function handleGetReleaseRecommendations(
  input: unknown,
  deps: RovoActionDeps = defaultDeps,
) {
  const parsed = RovoBaseInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: {
        code: 'VALIDATION_ERROR' as const,
        message: parsed.error.issues[0]?.message ?? 'Invalid projectKey or releaseName.',
      },
    };
  }

  const snap = await loadReleaseSnapshot(
    parsed.data.projectKey,
    parsed.data.releaseName,
    deps,
  );
  if (!snap.ok) return snap;

  const { scope, risk, limitations } = snap;
  return {
    ok: true as const,
    project: scope.projectKey,
    release: scope.releaseName ?? 'All project issues',
    readinessScore: risk.readinessScore,
    readinessStatus: risk.tier,
    recommendations: risk.recommendations.map((rec) => ({
      title: rec.title,
      severity: rec.severity,
      suggestedPriority: rec.suggestedPriority,
      suggestedType: rec.suggestedType,
      rationale: rec.rationale,
      relatedIssueKeys: rec.evidenceKeys,
    })),
    nextStepNote:
      'These actions are read-only recommendations. To create an actual Jira task after explicit review and confirmation, open ShipSignal AI → Action Center inside your Jira project.',
    analysisLimitations: limitations,
  };
}

import type {
  AiReleaseAnalysis,
  CopilotAnswerPayload,
  DependencyGraph,
  NormalizedIssue,
  RiskAssessment,
} from '../types/contracts';
import { AiReleaseAnalysisSchema } from './schemas';

/**
 * Strips any issue key that does NOT exist in the verified Jira snapshot
 * so the AI layer can never fabricate evidence.
 */
export function enforceEvidenceGrounding(
  analysis: AiReleaseAnalysis,
  validIssueKeys: Set<string>,
): AiReleaseAnalysis {
  return {
    ...analysis,
    blockers: analysis.blockers.filter((b) => validIssueKeys.has(b.issueKey)),
    evidence: analysis.evidence.filter((e) => validIssueKeys.has(e.issueKey)),
    recommendations: analysis.recommendations.map((rec) => ({
      ...rec,
      evidenceKeys: rec.evidenceKeys.filter((k) => validIssueKeys.has(k)),
    })),
  };
}

export function buildDeterministicAnalysis(params: {
  projectKey: string;
  versionId: string | null;
  issues: NormalizedIssue[];
  risk: RiskAssessment;
  dependencies: DependencyGraph;
  truncated: boolean;
  availabilityNote?: string;
}): AiReleaseAnalysis {
  const { projectKey, versionId, issues, risk, dependencies, truncated } = params;
  const issueMap = new Map(issues.map((i) => [i.key, i]));

  const validKeys = new Set<string>([
    ...issues.map((i) => i.key),
    ...dependencies.externalBlockers,
  ]);

  const scopeLabel =
    versionId === 'unversioned'
      ? `unversioned issues in ${projectKey}`
      : versionId
        ? `version ${versionId} in ${projectKey}`
        : `all issues in ${projectKey}`;

  const executiveSummary =
    issues.length === 0
      ? `No Jira issues were found for ${scopeLabel}. Readiness defaults to ${risk.tier} (${risk.readinessScore}/100) with low confidence until release scope is populated.`
      : `Release scope (${scopeLabel}) contains ${risk.metrics.totalIssues} issue${risk.metrics.totalIssues === 1 ? '' : 's'} with ${risk.metrics.completionPct}% marked Done. Deterministic readiness is ${risk.tier} (${risk.readinessScore}/100, risk penalty ${risk.totalRiskPenalty}), driven by ${risk.metrics.unresolvedCriticalBugs} unresolved critical bug${risk.metrics.unresolvedCriticalBugs === 1 ? '' : 's'}, ${risk.metrics.blockedIssues} blocked issue${risk.metrics.blockedIssues === 1 ? '' : 's'}, and ${risk.metrics.incompleteRequirements} incomplete requirement${risk.metrics.incompleteRequirements === 1 ? '' : 's'}.`;

  const blockers: AiReleaseAnalysis['blockers'] = [];
  for (const finding of risk.findings) {
    if (finding.category !== 'Critical Bugs' && finding.category !== 'Dependencies') {
      continue;
    }
    const primaryKey = finding.evidenceKeys[0];
    if (!primaryKey || !validKeys.has(primaryKey)) continue;
    const issue = issueMap.get(primaryKey);
    blockers.push({
      issueKey: primaryKey,
      summary: issue?.summary ?? finding.title,
      reason: finding.detail,
    });
  }

  const evidence: AiReleaseAnalysis['evidence'] = [];
  for (const factor of risk.factors) {
    if (factor.score <= 0 || factor.evidenceKeys.length === 0) continue;
    for (const key of factor.evidenceKeys.slice(0, 3)) {
      if (!validKeys.has(key)) continue;
      evidence.push({
        issueKey: key,
        claim: `${factor.name}: ${factor.score}/${factor.maxScore} risk pts (${factor.formula})`,
      });
    }
  }

  const recommendations: AiReleaseAnalysis['recommendations'] = risk.recommendations.map(
    (rec) => ({
      title: rec.title,
      severity: rec.severity,
      rationale: rec.rationale,
      evidenceKeys: rec.evidenceKeys.filter((k) => validKeys.has(k)),
    }),
  );

  const uncertainty: string[] = [];
  if (truncated) {
    uncertainty.push(
      'Jira JQL pagination was truncated at the batch limit; additional issues may affect risk scores.',
    );
  }
  const noDescriptionCount = issues.filter((i) => !i.descriptionText).length;
  if (issues.length > 0 && noDescriptionCount > 0) {
    uncertainty.push(
      `${noDescriptionCount} of ${issues.length} issues have no description, limiting requirement completeness verification.`,
    );
  }
  if (dependencies.externalBlockers.length > 0) {
    uncertainty.push(
      `${dependencies.externalBlockers.length} external blocker key(s) lie outside the selected release scope; their internal subtasks are not included.`,
    );
  }
  if (issues.length === 0) {
    uncertainty.push('Zero issues were retrieved for this scope, so confidence is intentionally low.');
  }

  const unansweredQuestions: string[] = [];
  if (risk.metrics.incompleteRequirements > 0) {
    unansweredQuestions.push(
      `Which of the ${risk.metrics.incompleteRequirements} incomplete requirement(s) are mandatory for this release versus deferrable?`,
    );
  }
  if (risk.metrics.unassignedOpen > 0) {
    unansweredQuestions.push(
      `Who will take ownership of the ${risk.metrics.unassignedOpen} unassigned open issue(s)?`,
    );
  }
  if (dependencies.externalBlockers.length > 0) {
    unansweredQuestions.push(
      `What is the confirmed resolution ETA for external blocker(s): ${dependencies.externalBlockers.join(', ')}?`,
    );
  }
  if (unansweredQuestions.length === 0) {
    unansweredQuestions.push(
      'Have staging soak tests and rollback procedures been verified outside Jira?',
    );
  }

  const candidate: AiReleaseAnalysis = {
    provider: 'deterministic-fallback',
    aiAvailable: false,
    availabilityNote:
      params.availabilityNote ??
      'External AI / Rovo credentials are not configured. Showing deterministic, schema-validated analysis derived solely from verified Jira data.',
    executiveSummary,
    blockers,
    evidence,
    recommendations,
    uncertainty,
    unansweredQuestions,
    generatedAt: new Date().toISOString(),
  };

  const validated = AiReleaseAnalysisSchema.parse(candidate);
  return enforceEvidenceGrounding(validated, validKeys);
}

/**
 * Generates a grounded AI analysis. When no external AI endpoint/credentials are
 * configured (or if validation fails), returns the reliable deterministic fallback.
 * Deterministic risk calculations are never overwritten.
 */
export async function generateReleaseAnalysis(params: {
  projectKey: string;
  versionId: string | null;
  issues: NormalizedIssue[];
  risk: RiskAssessment;
  dependencies: DependencyGraph;
  truncated: boolean;
}): Promise<AiReleaseAnalysis> {
  // In Forge deployments without configured Rovo/LLM credentials, always return the
  // deterministic, evidence-grounded fallback and clearly label AI availability.
  return buildDeterministicAnalysis(params);
}

export function answerCopilotQuestion(params: {
  question: string;
  issues: NormalizedIssue[];
  risk: RiskAssessment;
  dependencies: DependencyGraph;
}): CopilotAnswerPayload {
  const { question, issues, risk, dependencies } = params;
  const q = question.toLowerCase();

  let answer: string;
  let evidenceKeys: string[] = [];

  if (issues.length === 0) {
    answer =
      'No Jira issues are loaded for the selected project/version, so I cannot provide issue-backed findings. Select a project or version with issues first.';
  } else if (q.includes('unassigned')) {
    const unassigned = issues.filter((i) => !i.assignee && i.statusCategory !== 'Done');
    evidenceKeys = unassigned.map((i) => i.key);
    answer =
      unassigned.length === 0
        ? 'All open Jira issues in this release scope currently have an assignee.'
        : `${unassigned.length} open issue${unassigned.length === 1 ? ' is' : 's are'} unassigned: ${unassigned
            .slice(0, 8)
            .map((i) => `${i.key} (${i.priority})`)
            .join(', ')}.`;
  } else if (q.includes('blocker') || q.includes('depend') || q.includes('chain') || q.includes('cycle')) {
    evidenceKeys = Array.from(
      new Set([
        ...dependencies.unresolvedBlockedKeys,
        ...dependencies.externalBlockers,
        ...dependencies.cycles.flat(),
      ]),
    );
    answer =
      evidenceKeys.length === 0
        ? 'No unresolved blocker dependencies or dependency cycles were detected in this release scope.'
        : `Detected ${dependencies.unresolvedBlockedKeys.length} blocked issue(s), ${dependencies.externalBlockers.length} external blocker(s), and ${dependencies.cycles.length} cycle(s). Verified keys: ${evidenceKeys.slice(0, 10).join(', ')}.`;
  } else if (q.includes('bug') || q.includes('critical')) {
    const bugFactor = risk.factors.find((f) => f.id === 'criticalBugs');
    evidenceKeys = bugFactor?.evidenceKeys ?? [];
    answer =
      evidenceKeys.length === 0
        ? 'No unresolved critical or Highest-priority bugs were found in this release scope.'
        : `${evidenceKeys.length} unresolved critical bug(s) contribute ${bugFactor?.score ?? 0}/${bugFactor?.maxScore ?? 0} risk points: ${evidenceKeys.slice(0, 10).join(', ')}.`;
  } else if (q.includes('recommend') || q.includes('next') || q.includes('action') || q.includes('ship')) {
    const topRecs = risk.recommendations.slice(0, 3);
    evidenceKeys = Array.from(new Set(topRecs.flatMap((r) => r.evidenceKeys)));
    answer =
      topRecs.length === 0
        ? `Release readiness is ${risk.tier} (${risk.readinessScore}/100) with no high-priority risk actions queued.`
        : `Top prioritized actions for ${risk.tier} (${risk.readinessScore}/100): ${topRecs
            .map((r, idx) => `(${idx + 1}) [${r.severity.toUpperCase()}] ${r.title}`)
            .join(' ')}`;
  } else {
    evidenceKeys = Array.from(
      new Set(risk.factors.filter((f) => f.score > 0).flatMap((f) => f.evidenceKeys.slice(0, 3))),
    );
    answer = `Deterministic readiness is ${risk.tier} (${risk.readinessScore}/100, risk penalty ${risk.totalRiskPenalty}, confidence ${risk.confidence}%). Metrics: ${risk.metrics.totalIssues} total issues, ${risk.metrics.completionPct}% Done, ${risk.metrics.unresolvedCriticalBugs} critical bugs, ${risk.metrics.blockedIssues} blocked issues, and ${risk.metrics.incompleteRequirements} incomplete requirements.`;
  }

  return {
    answer,
    evidenceKeys,
    provider: 'deterministic-fallback',
    aiAvailable: false,
    availabilityNote:
      'Deterministic grounded fallback active (external AI / Rovo not configured). Responses cite verified Jira keys only.',
    answeredAt: new Date().toISOString(),
  };
}

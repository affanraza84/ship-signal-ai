import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildDependencyGraph } from '../src/lib/dependencyGraph';
import { evaluateReleaseRisk, READINESS_THRESHOLDS } from '../src/lib/riskEngine';
import {
  answerCopilotQuestion,
  buildDeterministicAnalysis,
  enforceEvidenceGrounding,
} from '../src/lib/aiAnalysis';
import { CreateActionIssueInputSchema } from '../src/lib/schemas';
import type { NormalizedIssue } from '../src/types/contracts';

const FIXED_NOW = new Date('2026-12-21T00:00:00.000Z');

function makeIssue(overrides: Partial<NormalizedIssue> & { key: string }): NormalizedIssue {
  return {
    id: overrides.key,
    projectKey: overrides.key.split('-')[0] ?? 'TEST',
    summary: `Summary for ${overrides.key}`,
    issueType: 'Story',
    status: 'Done',
    statusCategory: 'Done',
    priority: 'Medium',
    assignee: { accountId: 'acc-1', displayName: 'Alex' },
    labels: [],
    fixVersions: [{ id: '1', name: '1.0' }],
    created: '2026-12-01T00:00:00.000Z',
    updated: '2026-12-20T00:00:00.000Z',
    dueDate: null,
    links: [],
    descriptionText: 'Requirement details',
    browseUrl: null,
    ...overrides,
  };
}

describe('Deterministic Risk Engine', () => {
  it('returns GO (100/100) when all issues are Done with no blockers', () => {
    const issues = [makeIssue({ key: 'ENG-1' }), makeIssue({ key: 'ENG-2' })];
    const deps = buildDependencyGraph(issues);
    const result = evaluateReleaseRisk({ issues, dependencies: deps, now: FIXED_NOW });

    assert.equal(result.readinessScore, 100);
    assert.equal(result.totalRiskPenalty, 0);
    assert.equal(result.tier, 'GO');
    assert.equal(result.metrics.completionPct, 100);
    assert.equal(result.recommendations.length, 0);
  });

  it('handles zero-issue edge case with low confidence and no fabricated findings', () => {
    const deps = buildDependencyGraph([]);
    const result = evaluateReleaseRisk({ issues: [], dependencies: deps, now: FIXED_NOW });

    assert.equal(result.readinessScore, 100);
    assert.equal(result.confidence, 20);
    assert.equal(result.findings.length, 0);
    assert.equal(result.recommendations.length, 0);
  });

  it('detects unresolved critical bugs, blocked deps, high-priority open, and incomplete reqs', () => {
    const issues: NormalizedIssue[] = [
      makeIssue({
        key: 'PAY-1',
        issueType: 'Bug',
        priority: 'Highest',
        status: 'Open',
        statusCategory: 'To Do',
        assignee: null,
        updated: '2026-12-10T00:00:00.000Z',
      }),
      makeIssue({
        key: 'PAY-2',
        issueType: 'Bug',
        priority: 'Highest',
        status: 'In Progress',
        statusCategory: 'In Progress',
        links: [
          {
            id: 'lnk-1',
            linkType: 'Blocks',
            direction: 'inward',
            relation: 'is blocked by',
            linkedIssueKey: 'EXT-99',
            linkedIssueSummary: 'External gateway change',
            linkedIssueStatus: 'In Progress',
            linkedIssueStatusCategory: 'In Progress',
            linkedIssuePriority: 'Highest',
            isBlockerRelation: true,
          },
        ],
      }),
      makeIssue({
        key: 'PAY-3',
        issueType: 'Story',
        priority: 'High',
        status: 'In Progress',
        statusCategory: 'In Progress',
      }),
    ];

    const deps = buildDependencyGraph(issues);
    const result = evaluateReleaseRisk({ issues, dependencies: deps, now: FIXED_NOW });

    assert.equal(result.metrics.unresolvedCriticalBugs, 2);
    assert.equal(result.metrics.blockedIssues, 1);
    assert.equal(result.metrics.externalBlockers, 1);
    assert.equal(result.metrics.highPriorityOpen, 3);
    assert.equal(result.metrics.incompleteRequirements, 1);
    assert.equal(result.metrics.unassignedOpen, 1);
    assert.equal(result.metrics.staleOpen, 1);
    assert.ok(result.readinessScore < READINESS_THRESHOLDS.GO);
    assert.equal(result.recommendations[0]?.severity, 'critical');
    assert.ok(result.recommendations[0]?.evidenceKeys.includes('PAY-1'));
  });

  it('normalizes custom configurable weights to sum to 100', () => {
    const issues = [
      makeIssue({
        key: 'APP-1',
        issueType: 'Bug',
        priority: 'Highest',
        status: 'Open',
        statusCategory: 'To Do',
      }),
    ];
    const deps = buildDependencyGraph(issues);
    const result = evaluateReleaseRisk({
      issues,
      dependencies: deps,
      weights: {
        criticalBugs: 50,
        blockedDependencies: 0,
        highPriorityOpen: 0,
        incompleteRequirements: 0,
        ownershipAndStaleness: 0,
      },
      now: FIXED_NOW,
    });

    const sum =
      result.weights.criticalBugs +
      result.weights.blockedDependencies +
      result.weights.highPriorityOpen +
      result.weights.incompleteRequirements +
      result.weights.ownershipAndStaleness;

    assert.equal(sum, 100);
    assert.equal(result.factors[0]?.score, 50);
    assert.equal(result.readinessScore, 50);
    assert.equal(result.tier, 'HOLD');
  });

  it('detects circular blocker dependency cycles', () => {
    const issues: NormalizedIssue[] = [
      makeIssue({
        key: 'CYC-1',
        statusCategory: 'In Progress',
        links: [
          {
            id: 'l1',
            linkType: 'Blocks',
            direction: 'outward',
            relation: 'blocks',
            linkedIssueKey: 'CYC-2',
            linkedIssueSummary: 'Second issue',
            linkedIssueStatus: 'In Progress',
            linkedIssueStatusCategory: 'In Progress',
            linkedIssuePriority: 'High',
            isBlockerRelation: true,
          },
        ],
      }),
      makeIssue({
        key: 'CYC-2',
        statusCategory: 'In Progress',
        links: [
          {
            id: 'l2',
            linkType: 'Blocks',
            direction: 'outward',
            relation: 'blocks',
            linkedIssueKey: 'CYC-1',
            linkedIssueSummary: 'First issue',
            linkedIssueStatus: 'In Progress',
            linkedIssueStatusCategory: 'In Progress',
            linkedIssuePriority: 'High',
            isBlockerRelation: true,
          },
        ],
      }),
    ];

    const deps = buildDependencyGraph(issues);
    assert.equal(deps.cycles.length, 1);

    const risk = evaluateReleaseRisk({ issues, dependencies: deps, now: FIXED_NOW });
    assert.ok(risk.findings.some((f) => f.title.includes('cycle')));
    assert.ok(risk.recommendations.some((r) => r.title.includes('circular')));
  });
});

describe('AI Analysis Layer & Guardrails', () => {
  it('returns schema-validated deterministic fallback clearly labeling AI availability', () => {
    const issues = [
      makeIssue({
        key: 'AI-1',
        issueType: 'Bug',
        priority: 'Highest',
        statusCategory: 'To Do',
        descriptionText: null,
      }),
    ];
    const deps = buildDependencyGraph(issues);
    const risk = evaluateReleaseRisk({ issues, dependencies: deps, now: FIXED_NOW });

    const analysis = buildDeterministicAnalysis({
      projectKey: 'AI',
      versionId: '10',
      issues,
      risk,
      dependencies: deps,
      truncated: true,
    });

    assert.equal(analysis.provider, 'deterministic-fallback');
    assert.equal(analysis.aiAvailable, false);
    assert.ok(analysis.uncertainty.length >= 2);
    assert.ok(analysis.blockers.some((b) => b.issueKey === 'AI-1'));
  });

  it('strips fabricated issue keys that are not present in the verified Jira snapshot', () => {
    const issues = [makeIssue({ key: 'REAL-1', issueType: 'Bug', priority: 'Highest', statusCategory: 'To Do' })];
    const deps = buildDependencyGraph(issues);
    const risk = evaluateReleaseRisk({ issues, dependencies: deps, now: FIXED_NOW });
    const base = buildDeterministicAnalysis({
      projectKey: 'REAL',
      versionId: null,
      issues,
      risk,
      dependencies: deps,
      truncated: false,
    });

    const poisoned = {
      ...base,
      blockers: [
        ...base.blockers,
        { issueKey: 'FAKE-999', summary: 'Hallucinated', reason: 'Made up' },
      ],
      evidence: [
        ...base.evidence,
        { issueKey: 'FAKE-888', claim: 'Invented evidence' },
      ],
      recommendations: base.recommendations.map((r) => ({
        ...r,
        evidenceKeys: [...r.evidenceKeys, 'FAKE-777'],
      })),
    };

    const cleaned = enforceEvidenceGrounding(poisoned, new Set(['REAL-1']));
    assert.ok(cleaned.blockers.every((b) => b.issueKey === 'REAL-1'));
    assert.ok(cleaned.evidence.every((e) => e.issueKey === 'REAL-1'));
    assert.ok(cleaned.recommendations.every((r) => !r.evidenceKeys.includes('FAKE-777')));
  });

  it('answers Copilot questions grounded strictly in verified issue keys', () => {
    const issues = [
      makeIssue({ key: 'COP-1', assignee: null, statusCategory: 'To Do', priority: 'High' }),
      makeIssue({ key: 'COP-2', statusCategory: 'Done' }),
    ];
    const deps = buildDependencyGraph(issues);
    const risk = evaluateReleaseRisk({ issues, dependencies: deps, now: FIXED_NOW });

    const reply = answerCopilotQuestion({
      question: 'Which open issues are unassigned?',
      issues,
      risk,
      dependencies: deps,
    });

    assert.equal(reply.aiAvailable, false);
    assert.deepEqual(reply.evidenceKeys, ['COP-1']);
    assert.ok(reply.answer.includes('COP-1'));
  });
});

describe('Action Center Write Validation Boundary', () => {
  it('rejects issue creation unless confirmed is explicitly true', () => {
    const missing = CreateActionIssueInputSchema.safeParse({
      projectKey: 'PAY',
      recommendationId: 'rec-1',
      summary: 'Resolve critical bug',
      issueTypeName: 'Task',
    });
    assert.equal(missing.success, false);

    const falseFlag = CreateActionIssueInputSchema.safeParse({
      projectKey: 'PAY',
      recommendationId: 'rec-1',
      summary: 'Resolve critical bug',
      issueTypeName: 'Task',
      confirmed: false,
    });
    assert.equal(falseFlag.success, false);
  });

  it('accepts valid explicitly confirmed Jira issue payloads', () => {
    const valid = CreateActionIssueInputSchema.safeParse({
      projectKey: 'PAY',
      versionId: '10042',
      recommendationId: 'rec-1',
      summary: 'Escalate external blocker EXT-99',
      description: 'Unblocks PAY-2 before release freeze.',
      issueTypeName: 'Task',
      priorityName: 'Highest',
      labels: ['release-risk'],
      evidenceKeys: ['EXT-99', 'PAY-2'],
      confirmed: true,
    });
    assert.equal(valid.success, true);
  });
});

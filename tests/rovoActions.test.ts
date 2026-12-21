import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  handleGetProjectRisks,
  handleGetReleaseDependencies,
  handleGetReleaseReadiness,
  handleGetReleaseRecommendations,
  ROVO_MAX_ISSUES,
  type RovoActionDeps,
} from '../src/lib/rovoActions';
import { JiraApiError } from '../src/lib/jiraClient';
import { buildDependencyGraph } from '../src/lib/dependencyGraph';
import { evaluateReleaseRisk } from '../src/lib/riskEngine';
import type { NormalizedIssue, NormalizedVersion } from '../src/types/contracts';

const FIXED_NOW = new Date('2026-12-21T00:00:00.000Z');

function makeIssue(overrides: Partial<NormalizedIssue> & { key: string }): NormalizedIssue {
  return {
    id: overrides.key,
    projectKey: overrides.key.split('-')[0] ?? 'PAY',
    summary: `Summary for ${overrides.key}`,
    issueType: 'Story',
    status: 'Done',
    statusCategory: 'Done',
    priority: 'Medium',
    assignee: { accountId: 'acc-1', displayName: 'Alex' },
    labels: [],
    fixVersions: [{ id: '100', name: 'v1.0' }],
    created: '2026-12-01T00:00:00.000Z',
    updated: '2026-12-20T00:00:00.000Z',
    dueDate: null,
    links: [],
    descriptionText: 'Detailed requirement',
    browseUrl: null,
    ...overrides,
  };
}

const SAMPLE_VERSIONS: NormalizedVersion[] = [
  {
    id: '100',
    name: 'v1.0',
    description: 'First release',
    released: false,
    archived: false,
    overdue: false,
    releaseDate: '2026-12-30',
    startDate: null,
    projectId: 1,
  },
];

const SAMPLE_ISSUES: NormalizedIssue[] = [
  makeIssue({
    key: 'PAY-1',
    issueType: 'Bug',
    priority: 'Highest',
    status: 'Open',
    statusCategory: 'To Do',
    assignee: null,
    descriptionText: null,
    links: [
      {
        id: 'lnk-1',
        linkType: 'Blocks',
        direction: 'inward',
        relation: 'is blocked by',
        linkedIssueKey: 'EXT-9',
        linkedIssueSummary: 'External auth fix',
        linkedIssueStatus: 'In Progress',
        linkedIssueStatusCategory: 'In Progress',
        linkedIssuePriority: 'Highest',
        isBlockerRelation: true,
      },
    ],
  }),
  makeIssue({
    key: 'PAY-2',
    issueType: 'Task',
    priority: 'High',
    status: 'In Progress',
    statusCategory: 'In Progress',
  }),
  makeIssue({
    key: 'PAY-3',
    issueType: 'Story',
    priority: 'Medium',
    status: 'Done',
    statusCategory: 'Done',
  }),
];

function createDeps(overrides?: Partial<RovoActionDeps>): RovoActionDeps {
  return {
    fetchVersions: async () => SAMPLE_VERSIONS,
    fetchIssues: async ({ projectKey, versionId }) => ({
      projectKey,
      versionId,
      jql: `project = "${projectKey}"`,
      issues: SAMPLE_ISSUES,
      nextPageToken: null,
      isLast: true,
      totalFetched: SAMPLE_ISSUES.length,
      truncated: false,
    }),
    now: () => FIXED_NOW,
    ...overrides,
  };
}

describe('Rovo Actions', () => {
  it('get-release-readiness preserves exact deterministic risk engine scores', async () => {
    const res = await handleGetReleaseReadiness(
      { projectKey: 'PAY', releaseName: 'v1.0' },
      createDeps(),
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const expectedDeps = buildDependencyGraph(SAMPLE_ISSUES);
    const expectedRisk = evaluateReleaseRisk({
      issues: SAMPLE_ISSUES,
      dependencies: expectedDeps,
      truncated: false,
      now: FIXED_NOW,
    });

    assert.equal(res.project, 'PAY');
    assert.equal(res.release, 'v1.0');
    assert.equal(res.readinessScore, expectedRisk.readinessScore);
    assert.equal(res.readinessStatus, expectedRisk.tier);
    assert.equal(res.riskScore, expectedRisk.totalRiskPenalty);
    assert.ok(res.criticalBlockers.some((b) => b.evidenceKeys.includes('PAY-1')));
    assert.equal(res.analysisLimitations.maxIssuesAnalyzed, ROVO_MAX_ISSUES);
  });

  it('rejects missing or invalid projectKey across actions', async () => {
    const r1 = await handleGetReleaseReadiness({}, createDeps());
    const r2 = await handleGetProjectRisks({ projectKey: 'bad key!!' }, createDeps());
    const r3 = await handleGetReleaseDependencies({ projectKey: '' }, createDeps());
    const r4 = await handleGetReleaseRecommendations({ projectKey: '123' }, createDeps());

    for (const res of [r1, r2, r3, r4]) {
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.error.code, 'VALIDATION_ERROR');
    }
  });

  it('returns NOT_FOUND with available versions when releaseName does not exist', async () => {
    const res = await handleGetReleaseReadiness(
      { projectKey: 'PAY', releaseName: 'v99-nonexistent' },
      createDeps(),
    );
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error.code, 'NOT_FOUND');
      assert.ok(res.error.message.includes('v1.0'));
    }
  });

  it('get-project-risks honors optional limit and returns verified issue evidence', async () => {
    const res = await handleGetProjectRisks(
      { projectKey: 'PAY', limit: 1 },
      createDeps(),
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.highRiskIssues.length, 1);
    assert.equal(res.highRiskIssues[0]?.key, 'PAY-1');
    assert.deepEqual(res.highRiskIssues[0]?.verifiedEvidence, ['PAY-1']);
    assert.ok(res.highRiskIssues[0]?.riskExplanations.length);
  });

  it('get-release-dependencies returns blocker links, external blockers, and bottlenecks', async () => {
    const res = await handleGetReleaseDependencies({ projectKey: 'PAY' }, createDeps());
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(res.externalBlockers.includes('EXT-9'));
    assert.ok(res.unresolvedBlockedKeys.includes('PAY-1'));
    assert.ok(res.potentialBottlenecks.some((b) => b.issueKey === 'EXT-9'));
  });

  it('get-release-recommendations returns read-only recs pointing to Action Center', async () => {
    const res = await handleGetReleaseRecommendations({ projectKey: 'PAY' }, createDeps());
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(res.recommendations.length > 0);
    assert.ok(res.nextStepNote.includes('Action Center'));
    const allKeys = new Set(['PAY-1', 'PAY-2', 'PAY-3', 'EXT-9']);
    for (const rec of res.recommendations) {
      assert.ok(rec.relatedIssueKeys.every((k) => allKeys.has(k)));
    }
  });

  it('handles empty project results honestly without fabricating findings', async () => {
    const deps = createDeps({
      fetchIssues: async ({ projectKey, versionId }) => ({
        projectKey,
        versionId,
        jql: `project = "${projectKey}"`,
        issues: [],
        nextPageToken: null,
        isLast: true,
        totalFetched: 0,
        truncated: false,
      }),
    });

    const res = await handleGetReleaseReadiness({ projectKey: 'EMPTY' }, deps);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.issueStatistics.totalIssues, 0);
    assert.equal(res.criticalBlockers.length, 0);
    assert.ok(res.analysisLimitations.notes.some((n) => n.includes('No Jira issues')));
  });

  it('exposes truncated issue metadata in analysisLimitations', async () => {
    const deps = createDeps({
      fetchIssues: async ({ projectKey, versionId }) => ({
        projectKey,
        versionId,
        jql: `project = "${projectKey}"`,
        issues: SAMPLE_ISSUES,
        nextPageToken: 'cursor-101',
        isLast: false,
        totalFetched: 100,
        truncated: true,
      }),
    });

    const res = await handleGetReleaseReadiness({ projectKey: 'PAY' }, deps);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.analysisLimitations.truncated, true);
    assert.equal(res.analysisLimitations.issuesFetched, 100);
    assert.ok(res.analysisLimitations.notes.some((n) => n.toLowerCase().includes('truncated')));
  });

  it('propagates Jira permission errors (403) and API failures cleanly', async () => {
    const forbiddenDeps = createDeps({
      fetchIssues: async () => {
        throw new JiraApiError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to access this Jira resource.',
          status: 403,
        });
      },
    });
    const rForbidden = await handleGetReleaseReadiness({ projectKey: 'SEC' }, forbiddenDeps);
    assert.equal(rForbidden.ok, false);
    if (!rForbidden.ok) {
      assert.equal(rForbidden.error.code, 'FORBIDDEN');
      assert.equal(rForbidden.error.status, 403);
    }

    const upstreamDeps = createDeps({
      fetchIssues: async () => {
        throw new Error('Network timeout');
      },
    });
    const rErr = await handleGetProjectRisks({ projectKey: 'PAY' }, upstreamDeps);
    assert.equal(rErr.ok, false);
    if (!rErr.ok) {
      assert.equal(rErr.error.code, 'UPSTREAM_ERROR');
      assert.ok(rErr.error.message.includes('Network timeout'));
    }
  });
});

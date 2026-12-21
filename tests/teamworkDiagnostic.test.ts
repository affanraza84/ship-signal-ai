import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCallerUserAri,
  runTeamworkOwnershipDiagnostic,
} from '../src/lib/teamworkDiagnostic';
import type { TeamworkExecutor } from '../src/lib/teamworkGraph';

const FIXED_NOW = () => new Date('2026-12-21T09:00:00.000Z');
const VALID_ACCOUNT_ID = '712020:abc-123_def';

function makeAssignedSuccess() {
  return {
    data: {
      atlassianUserAssignedJiraWorkItems: {
        pageInfo: { hasNextPage: false, endCursor: null },
        edges: [
          {
            node: {
              __typename: 'JiraWorkItem',
              id: 'ari:cloud:jira:site:issue/1',
              key: 'PAY-1',
              summary: 'Assigned issue',
            },
          },
        ],
      },
    },
  };
}

function makeContentSuccess() {
  return {
    data: {
      atlassianUserContent: {
        pageInfo: { hasNextPage: true, endCursor: 'cur-2' },
        edges: [
          {
            node: {
              __typename: 'ConfluencePage',
              id: 'ari:cloud:confluence:site:page/10',
              title: 'Decision Log',
              url: 'https://example.atlassian.net/wiki/pages/10',
            },
          },
        ],
      },
    },
  };
}

describe('Teamwork Graph Diagnostic Resolver (Mocked Unit Tests)', () => {
  it('1. derives valid Atlassian user ARI from authenticated accountId', () => {
    assert.equal(
      buildCallerUserAri(VALID_ACCOUNT_ID),
      `ari:cloud:identity::user/${VALID_ACCOUNT_ID}`,
    );
  });

  it('2. rejects missing or invalid accountId without calling Teamwork Graph', async () => {
    let called = false;
    const executor: TeamworkExecutor = async () => {
      called = true;
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const missing = await runTeamworkOwnershipDiagnostic({}, { executor, now: FIXED_NOW });
    const invalid = await runTeamworkOwnershipDiagnostic(
      { accountId: 'bad id with spaces!' },
      { executor, now: FIXED_NOW },
    );

    assert.equal(missing.diagnostic.executionStatus, 'invalid_context');
    assert.equal(invalid.diagnostic.executionStatus, 'invalid_context');
    assert.equal(missing.assigned.status, 'invalid_input');
    assert.equal(missing.content.status, 'invalid_input');
    assert.equal(called, false);
  });

  it('3 & 4. runs assigned and content queries independently and returns both successes', async () => {
    const ops: string[] = [];
    const executor: TeamworkExecutor = async (_q, _v, op) => {
      ops.push(op ?? '');
      if (op === 'GetUserAssignedJiraWorkItems') {
        return { ok: true, status: 200, json: async () => makeAssignedSuccess() };
      }
      return { ok: true, status: 200, json: async () => makeContentSuccess() };
    };

    const res = await runTeamworkOwnershipDiagnostic(
      { accountId: VALID_ACCOUNT_ID },
      { executor, now: FIXED_NOW },
    );

    assert.deepEqual(ops.sort(), ['GetUserAssignedJiraWorkItems', 'GetUserContent']);
    assert.equal(res.diagnostic.executionStatus, 'ok');
    assert.equal(res.diagnostic.errorSummary, null);
    assert.equal(res.assigned.status, 'verified');
    assert.equal(res.assigned.items[0]?.title, 'PAY-1 — Assigned issue');
    assert.equal(res.content.status, 'verified');
    assert.equal(res.content.pageInfo?.endCursor, 'cur-2');
  });

  it('5. preserves content success when assigned query fails', async () => {
    const executor: TeamworkExecutor = async (_q, _v, op) => {
      if (op === 'GetUserAssignedJiraWorkItems') {
        return { ok: false, status: 403, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => makeContentSuccess() };
    };

    const res = await runTeamworkOwnershipDiagnostic(
      { accountId: VALID_ACCOUNT_ID },
      { executor, now: FIXED_NOW },
    );

    assert.equal(res.diagnostic.executionStatus, 'partial');
    assert.equal(res.assigned.status, 'forbidden');
    assert.equal(res.content.status, 'verified');
    assert.equal(res.content.items.length, 1);
    assert.equal(res.diagnostic.errorSummary, 'assigned: FORBIDDEN');
  });

  it('6. preserves assigned success when content query fails', async () => {
    const executor: TeamworkExecutor = async (_q, _v, op) => {
      if (op === 'GetUserAssignedJiraWorkItems') {
        return { ok: true, status: 200, json: async () => makeAssignedSuccess() };
      }
      return { ok: false, status: 403, json: async () => ({}) };
    };

    const res = await runTeamworkOwnershipDiagnostic(
      { accountId: VALID_ACCOUNT_ID },
      { executor, now: FIXED_NOW },
    );

    assert.equal(res.diagnostic.executionStatus, 'partial');
    assert.equal(res.assigned.status, 'verified');
    assert.equal(res.assigned.items.length, 1);
    assert.equal(res.content.status, 'forbidden');
    assert.equal(res.diagnostic.errorSummary, 'content: FORBIDDEN');
  });

  it('7. returns failed when both queries fail or reject', async () => {
    const res = await runTeamworkOwnershipDiagnostic(
      { accountId: VALID_ACCOUNT_ID },
      {
        ownershipFetcher: async () => {
          throw new Error('Gateway down');
        },
        now: FIXED_NOW,
      },
    );

    assert.equal(res.diagnostic.executionStatus, 'failed');
    assert.equal(res.assigned.status, 'error');
    assert.equal(res.content.status, 'error');
    assert.equal(res.diagnostic.errorSummary, 'assigned: UPSTREAM_ERROR; content: UPSTREAM_ERROR');
  });

  it('8. preserves partial GraphQL responses', async () => {
    const executor: TeamworkExecutor = async (_q, _v, op) => {
      if (op === 'GetUserAssignedJiraWorkItems') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...makeAssignedSuccess(),
            errors: [{ message: 'Partial field denied' }],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => makeContentSuccess() };
    };

    const res = await runTeamworkOwnershipDiagnostic(
      { accountId: VALID_ACCOUNT_ID },
      { executor, now: FIXED_NOW },
    );

    assert.equal(res.diagnostic.executionStatus, 'partial');
    assert.equal(res.assigned.status, 'partial');
    assert.equal(res.assigned.partial, true);
    assert.equal(res.assigned.items.length, 1);
    assert.equal(res.content.status, 'verified');
  });

  it('9. handles empty results cleanly as ok with empty status', async () => {
    const executor: TeamworkExecutor = async (_q, _v, op) => {
      if (op === 'GetUserAssignedJiraWorkItems') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              atlassianUserAssignedJiraWorkItems: {
                pageInfo: { hasNextPage: false, endCursor: null },
                edges: [],
              },
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            atlassianUserContent: {
              pageInfo: { hasNextPage: false, endCursor: null },
              edges: [],
            },
          },
        }),
      };
    };

    const res = await runTeamworkOwnershipDiagnostic(
      { accountId: VALID_ACCOUNT_ID },
      { executor, now: FIXED_NOW },
    );

    assert.equal(res.diagnostic.executionStatus, 'ok');
    assert.equal(res.assigned.status, 'empty');
    assert.equal(res.content.status, 'empty');
    assert.deepEqual(res.assigned.items, []);
    assert.deepEqual(res.content.items, []);
  });

  it('10. ignores caller-supplied spoofed context properties safely', async () => {
    const capturedUserIds: string[] = [];
    const executor: TeamworkExecutor = async (_q, vars) => {
      capturedUserIds.push(String(vars?.userId ?? ''));
      return { ok: true, status: 200, json: async () => makeAssignedSuccess() };
    };

    const ctx = {
      accountId: VALID_ACCOUNT_ID,
      userId: 'ari:cloud:identity::user/SPOOFED',
      query: 'MATCH (n) RETURN n',
    } as unknown as { accountId: string };

    await runTeamworkOwnershipDiagnostic(ctx, { executor, now: FIXED_NOW });
    assert.ok(
      capturedUserIds.every((id) => id === `ari:cloud:identity::user/${VALID_ACCOUNT_ID}`),
    );
  });
});

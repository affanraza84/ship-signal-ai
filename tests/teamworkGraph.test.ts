import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  executePersistedTeamworkQuery,
  type TeamworkExecutor,
} from '../src/lib/teamworkGraph';
import {
  getIssueOwnershipContext,
  getRelatedDocumentation,
} from '../src/lib/teamworkContext';

function makeExecutor(status: number, body: unknown): TeamworkExecutor {
  return async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

describe('Teamwork Graph Client & Context Service', () => {
  it('returns not_configured when no persisted query key is provided (never invents keys)', async () => {
    delete process.env.TWG_RELATED_DOCS_QUERY_KEY;
    const res = await getRelatedDocumentation({
      issueId: 'ari:cloud:jira:site:issue/10001',
    });
    assert.equal(res.status, 'not_configured');
    assert.equal(res.evidenceSource, 'teamwork-graph');
    assert.deepEqual(res.items, []);
  });

  it('rejects invalid persisted query keys before making network calls', async () => {
    let called = false;
    const executor: TeamworkExecutor = async () => {
      called = true;
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const res = await executePersistedTeamworkQuery({
      queryKey: 'MATCH (n) RETURN n',
      executor,
    });
    assert.equal(res.status, 'invalid_input');
    assert.equal(called, false);
  });

  it('normalizes successful persisted documentation response with verified provenance and https URL', async () => {
    const executor = makeExecutor(200, {
      data: {
        customQuery: {
          edges: [
            {
              node: {
                columns: [
                  {
                    key: 'page',
                    value: {
                      id: 'ari:cloud:confluence:site:page/500',
                      data: {
                        __typename: 'ConfluencePage',
                        id: 'ari:cloud:confluence:site:page/500',
                        title: 'Release Runbook v2',
                        url: 'https://example.atlassian.net/wiki/spaces/ENG/pages/500',
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    });

    const res = await getRelatedDocumentation({
      issueId: 'ari:cloud:jira:site:issue/10001',
      queryKey: 'test-registered-key',
      executor,
    });

    assert.equal(res.status, 'verified');
    assert.equal(res.evidenceSource, 'teamwork-graph');
    assert.equal(res.partial, false);
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0]?.objectType, 'ConfluencePage');
    assert.equal(res.items[0]?.sourceProduct, 'confluence');
    assert.equal(res.items[0]?.relationshipType, 'content_entity_links_entity');
    assert.equal(
      res.items[0]?.sourceUrl,
      'https://example.atlassian.net/wiki/spaces/ENG/pages/500',
    );
  });

  it('deduplicates duplicate relationships and drops unsafe/missing URLs', async () => {
    const pageNode = {
      __typename: 'ConfluencePage',
      id: 'ari:cloud:confluence:site:page/777',
      title: 'Architecture Spec',
      url: 'javascript:alert(1)',
    };
    const executor = makeExecutor(200, {
      data: {
        customQuery: {
          edges: [
            { node: { columns: [{ key: 'page', value: { id: '1', data: pageNode } }] } },
            { node: { columns: [{ key: 'page', value: { id: '2', data: pageNode } }] } },
          ],
        },
      },
    });

    const res = await getRelatedDocumentation({
      issueId: 'ari:cloud:jira:site:issue/10002',
      queryKey: 'test-key-2',
      executor,
    });

    assert.equal(res.items.length, 1);
    assert.equal(res.items[0]?.sourceUrl, null);
  });

  it('handles empty graph results without treating empty as proof of non-existence', async () => {
    const executor = makeExecutor(200, { data: { customQuery: { edges: [] } } });
    const res = await getRelatedDocumentation({
      issueId: 'ari:cloud:jira:site:issue/10003',
      queryKey: 'test-key-empty',
      executor,
    });
    assert.equal(res.status, 'empty');
    assert.deepEqual(res.items, []);
    assert.ok(res.note.toLowerCase().includes('does not prove'));
  });

  it('handles GraphQL errors (full error vs partial result)', async () => {
    const fullErr = await getRelatedDocumentation({
      issueId: 'ari:cloud:jira:site:issue/1',
      queryKey: 'test-key',
      executor: makeExecutor(200, { errors: [{ message: 'Query not allowed' }] }),
    });
    assert.equal(fullErr.status, 'error');
    assert.equal(fullErr.errors[0]?.code, 'GRAPHQL_ERROR');

    const partial = await getRelatedDocumentation({
      issueId: 'ari:cloud:jira:site:issue/1',
      queryKey: 'test-key',
      executor: makeExecutor(200, {
        errors: [{ message: 'Partial node access denied' }],
        data: {
          customQuery: {
            edges: [
              {
                node: {
                  columns: [
                    {
                      key: 'page',
                      value: {
                        id: 'p1',
                        data: {
                          __typename: 'ConfluencePage',
                          id: 'ari:cloud:confluence:site:page/1',
                          title: 'Visible Page',
                        },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      }),
    });
    assert.equal(partial.status, 'partial');
    assert.equal(partial.partial, true);
    assert.equal(partial.items.length, 1);
    assert.equal(partial.items[0]?.sourceUrl, null);
  });

  it('maps HTTP 403 permission denial to status=forbidden', async () => {
    const res = await getIssueOwnershipContext({
      userId: 'ari:cloud:identity::user/123',
      executor: makeExecutor(403, {}),
    });
    assert.equal(res.status, 'forbidden');
    assert.equal(res.errors[0]?.code, 'FORBIDDEN');
    assert.deepEqual(res.items, []);
  });

  it('handles invalid JSON/payload shapes gracefully', async () => {
    const res = await executePersistedTeamworkQuery({
      queryKey: 'test-key',
      executor: makeExecutor(200, 'not-an-object'),
    });
    assert.equal(res.status, 'error');
    assert.equal(res.errors[0]?.code, 'UPSTREAM_ERROR');
  });

  it('normalizes missing optional fields in curated atlassianUserContent query', async () => {
    const executor = makeExecutor(200, {
      data: {
        atlassianUserContent: {
          edges: [
            {
              node: {
                __typename: 'JiraWorkItem',
                id: 'ari:cloud:jira:site:issue/200',
              },
            },
          ],
        },
      },
    });

    const res = await getIssueOwnershipContext({
      userId: 'ari:cloud:identity::user/123',
      mode: 'content',
      executor,
    });
    assert.equal(res.status, 'verified');
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0]?.title, 'ari:cloud:jira:site:issue/200');
    assert.equal(res.items[0]?.sourceUrl, null);
    assert.equal(res.items[0]?.evidenceSource, 'teamwork-graph');
  });

  it('executes curated queries directly (never wrapped in customQuery) with variables and pagination', async () => {
    const calls: Array<{ query: string; variables?: Record<string, unknown>; op?: string }> = [];
    const executor: TeamworkExecutor = async (query, variables, op) => {
      calls.push({ query, variables, op });
      if (op === 'GetUserAssignedJiraWorkItems') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              atlassianUserAssignedJiraWorkItems: {
                pageInfo: { hasNextPage: true, endCursor: 'cursor-abc' },
                edges: [
                  {
                    node: {
                      __typename: 'JiraWorkItem',
                      id: 'ari:cloud:jira:site:issue/1',
                      key: 'PAY-1',
                      summary: 'Assigned bug',
                    },
                  },
                ],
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
              edges: [
                {
                  node: {
                    __typename: 'ConfluencePage',
                    id: 'ari:cloud:confluence:site:page/10',
                    title: 'Release Checklist',
                    url: 'https://example.atlassian.net/wiki/pages/10',
                  },
                },
                {
                  node: {
                    __typename: 'UnverifiedObjectType',
                    id: 'invalid-1',
                  },
                },
              ],
            },
          },
        }),
      };
    };

    const res = await getIssueOwnershipContext({
      userId: 'ari:cloud:identity::user/712020:abc',
      mode: 'both',
      first: 15,
      after: 'cursor-start',
      executor,
    });

    assert.equal(calls.length, 2);
    assert.ok(!calls[0]!.query.includes('customQuery'));
    assert.ok(calls[0]!.query.includes('atlassianUserAssignedJiraWorkItems'));
    assert.equal(calls[0]!.variables?.first, 15);
    assert.equal(calls[0]!.variables?.after, 'cursor-start');
    assert.ok(!calls[1]!.query.includes('customQuery'));
    assert.ok(calls[1]!.query.includes('atlassianUserContent'));

    assert.equal(res.status, 'verified');
    assert.equal(res.items.length, 2);
    assert.equal(res.items[0]?.relationshipType, 'atlassian_user_assigned_jira_work_item');
    assert.equal(res.items[1]?.relationshipType, 'atlassian_user_content');
    assert.deepEqual(res.pageInfo, { hasNextPage: false, endCursor: null });
  });

  it('rejects invalid non-ARI userId before executing any GraphQL call', async () => {
    let called = false;
    const executor: TeamworkExecutor = async () => {
      called = true;
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const res = await getIssueOwnershipContext({
      userId: 'not-a-user-ari',
      executor,
    });
    assert.equal(res.status, 'invalid_input');
    assert.equal(called, false);
  });

  it('returns partial status when one curated query succeeds and another returns 403', async () => {
    const executor: TeamworkExecutor = async (_q, _v, op) => {
      if (op === 'GetUserAssignedJiraWorkItems') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              atlassianUserAssignedJiraWorkItems: {
                pageInfo: { hasNextPage: true, endCursor: 'cur-2' },
                edges: [
                  {
                    node: {
                      __typename: 'JiraWorkItem',
                      id: 'ari:cloud:jira:site:issue/55',
                      key: 'ENG-55',
                      summary: 'Assigned work item',
                    },
                  },
                ],
              },
            },
          }),
        };
      }
      return { ok: false, status: 403, json: async () => ({}) };
    };

    const res = await getIssueOwnershipContext({
      userId: 'ari:cloud:identity::user/123',
      mode: 'both',
      executor,
    });
    assert.equal(res.status, 'partial');
    assert.equal(res.partial, true);
    assert.equal(res.items.length, 1);
    assert.equal(res.errors[0]?.code, 'FORBIDDEN');
    assert.deepEqual(res.pageInfo, { hasNextPage: true, endCursor: 'cur-2' });
  });
});

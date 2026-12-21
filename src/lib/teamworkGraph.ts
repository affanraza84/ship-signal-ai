import api from '@forge/api';
import { z } from 'zod';

/**
 * Official persisted-query wrapper executed via api.asUser().requestTeamworkGraph(...).
 * Raw ad-hoc `cypherQuery` strings are intentionally disallowed.
 */
export const PERSISTED_CUSTOM_QUERY_GQL = `
  query ExecutePersistedTeamworkQuery($queryKey: String!, $params: CypherRequestParams) {
    customQuery(queryKey: $queryKey, params: $params) {
      edges {
        node {
          columns {
            key
            value {
              ... on CypherQueryResultNode {
                id
                data {
                  __typename
                  ... on ConfluencePage {
                    id
                    title
                    url
                  }
                  ... on JiraWorkItem {
                    id
                    key
                    summary
                  }
                  ... on AtlassianUser {
                    accountId
                    name
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`;

export const CURATED_ASSIGNED_JIRA_WORK_ITEMS_GQL = `
  query GetUserAssignedJiraWorkItems($userId: ID!, $first: Int, $after: String) {
    atlassianUserAssignedJiraWorkItems(userId: $userId, first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          __typename
          ... on JiraWorkItem {
            id
            key
            summary
          }
        }
      }
    }
  }
`;

export const CURATED_USER_CONTENT_GQL = `
  query GetUserContent($userId: ID!, $first: Int, $after: String) {
    atlassianUserContent(userId: $userId, first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          __typename
          ... on ConfluencePage {
            id
            title
            url
          }
          ... on JiraWorkItem {
            id
            key
            summary
          }
        }
      }
    }
  }
`;

export const QueryKeySchema = z
  .string()
  .trim()
  .min(1, 'Persisted query key is required')
  .max(256, 'Persisted query key is too long')
  .regex(/^[A-Za-z0-9._:-]+$/, 'Invalid persisted query key format');

export const GraphParamsSchema = z.record(
  z.string().min(1).max(64),
  z.union([z.string().max(512), z.number().finite(), z.boolean()]),
);

export type TeamworkStatus =
  | 'verified'
  | 'partial'
  | 'empty'
  | 'not_configured'
  | 'forbidden'
  | 'invalid_input'
  | 'error';

export interface TeamworkGraphError {
  code: 'INVALID_INPUT' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'RATE_LIMITED' | 'GRAPHQL_ERROR' | 'UPSTREAM_ERROR';
  message: string;
  status?: number;
}

export interface TeamworkResponseLike {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type TeamworkExecutor = (
  query: string,
  variables?: Record<string, unknown>,
  operationName?: string,
) => Promise<TeamworkResponseLike>;

export interface TeamworkGraphEnvelope<TData = unknown> {
  status: TeamworkStatus;
  data: TData | null;
  errors: TeamworkGraphError[];
  partial: boolean;
}

const defaultExecutor: TeamworkExecutor = (query, variables, operationName) =>
  api.asUser().requestTeamworkGraph(query, variables, operationName);

function mapHttpStatusToGraphError(status: number): TeamworkGraphError {
  if (status === 401) {
    return {
      code: 'UNAUTHORIZED',
      message: 'Authentication with Teamwork Graph failed.',
      status,
    };
  }
  if (status === 403) {
    return {
      code: 'FORBIDDEN',
      message:
        'Missing Teamwork Graph permission scope or user lacks access to requested graph entities.',
      status,
    };
  }
  if (status === 404) {
    return {
      code: 'NOT_FOUND',
      message: 'Teamwork Graph endpoint or persisted query was not found.',
      status,
    };
  }
  if (status === 429) {
    return {
      code: 'RATE_LIMITED',
      message: 'Teamwork Graph rate limit reached. Retry shortly.',
      status,
    };
  }
  return {
    code: 'UPSTREAM_ERROR',
    message: `Teamwork Graph request failed with HTTP ${status}.`,
    status,
  };
}

interface RawGraphqlPayload {
  data?: unknown;
  errors?: Array<{ message?: unknown }>;
}

export async function executeTeamworkGraphQuery<TData = unknown>(params: {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
  executor?: TeamworkExecutor;
}): Promise<TeamworkGraphEnvelope<TData>> {
  const executor = params.executor ?? defaultExecutor;

  let response: TeamworkResponseLike;
  try {
    response = await executor(params.query, params.variables, params.operationName);
  } catch (err) {
    return {
      status: 'error',
      data: null,
      errors: [
        {
          code: 'UPSTREAM_ERROR',
          message:
            err instanceof Error
              ? err.message
              : 'Unexpected error calling Teamwork Graph API.',
        },
      ],
      partial: false,
    };
  }

  if (!response.ok) {
    const httpErr = mapHttpStatusToGraphError(response.status);
    return {
      status: response.status === 403 ? 'forbidden' : 'error',
      data: null,
      errors: [httpErr],
      partial: false,
    };
  }

  let body: RawGraphqlPayload;
  try {
    const parsed = await response.json();
    if (!parsed || typeof parsed !== 'object') {
      return {
        status: 'error',
        data: null,
        errors: [
          {
            code: 'UPSTREAM_ERROR',
            message: 'Teamwork Graph returned an invalid response payload.',
          },
        ],
        partial: false,
      };
    }
    body = parsed as RawGraphqlPayload;
  } catch {
    return {
      status: 'error',
      data: null,
      errors: [
        {
          code: 'UPSTREAM_ERROR',
          message: 'Unable to parse Teamwork Graph JSON response.',
        },
      ],
      partial: false,
    };
  }

  const gqlErrors: TeamworkGraphError[] = Array.isArray(body.errors)
    ? body.errors.map((e) => ({
        code: 'GRAPHQL_ERROR',
        message:
          typeof e?.message === 'string' && e.message.trim().length > 0
            ? e.message.trim()
            : 'GraphQL query returned an error.',
      }))
    : [];

  const hasData = body.data !== undefined && body.data !== null;

  if (gqlErrors.length > 0 && !hasData) {
    return {
      status: 'error',
      data: null,
      errors: gqlErrors,
      partial: false,
    };
  }

  if (!hasData) {
    return {
      status: 'empty',
      data: null,
      errors: [],
      partial: false,
    };
  }

  return {
    status: gqlErrors.length > 0 ? 'partial' : 'verified',
    data: body.data as TData,
    errors: gqlErrors,
    partial: gqlErrors.length > 0,
  };
}

export async function executePersistedTeamworkQuery<TData = unknown>(params: {
  queryKey: string;
  variables?: Record<string, unknown>;
  executor?: TeamworkExecutor;
}): Promise<TeamworkGraphEnvelope<TData>> {
  const parsedKey = QueryKeySchema.safeParse(params.queryKey);
  if (!parsedKey.success) {
    return {
      status: 'invalid_input',
      data: null,
      errors: [
        {
          code: 'INVALID_INPUT',
          message: parsedKey.error.issues[0]?.message ?? 'Invalid persisted query key.',
        },
      ],
      partial: false,
    };
  }

  if (params.variables !== undefined) {
    const parsedVars = GraphParamsSchema.safeParse(params.variables);
    if (!parsedVars.success) {
      return {
        status: 'invalid_input',
        data: null,
        errors: [
          {
            code: 'INVALID_INPUT',
            message: parsedVars.error.issues[0]?.message ?? 'Invalid persisted query parameters.',
          },
        ],
        partial: false,
      };
    }
  }

  return executeTeamworkGraphQuery<TData>({
    query: PERSISTED_CUSTOM_QUERY_GQL,
    variables: {
      queryKey: parsedKey.data,
      params: params.variables ?? {},
    },
    operationName: 'ExecutePersistedTeamworkQuery',
    executor: params.executor,
  });
}

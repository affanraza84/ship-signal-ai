import { z } from 'zod';
import {
  CURATED_ASSIGNED_JIRA_WORK_ITEMS_GQL,
  CURATED_USER_CONTENT_GQL,
  executePersistedTeamworkQuery,
  executeTeamworkGraphQuery,
  type TeamworkExecutor,
  type TeamworkGraphError,
  type TeamworkStatus,
} from './teamworkGraph';

export type EvidenceSource = 'teamwork-graph';

export interface TeamworkPageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface TeamworkContextItem {
  objectType: 'ConfluencePage' | 'JiraWorkItem' | 'AtlassianUser';
  id: string;
  title: string;
  sourceProduct: 'confluence' | 'jira' | 'atlassian';
  relationshipType: string;
  sourceUrl: string | null;
  retrievalStatus: TeamworkStatus;
  evidenceSource: EvidenceSource;
}

export interface TeamworkContextResult {
  status: TeamworkStatus;
  evidenceSource: EvidenceSource;
  items: TeamworkContextItem[];
  pageInfo: TeamworkPageInfo | null;
  partial: boolean;
  errors: TeamworkGraphError[];
  note: string;
}

const AriOrIdSchema = z.string().trim().min(1, 'Identifier is required').max(512);

export const AtlassianUserAriSchema = z
  .string()
  .trim()
  .regex(
    /^ari:cloud:identity::user\/[A-Za-z0-9:_-]+$/,
    'userId must be a valid Atlassian user ARI (ari:cloud:identity::user/<accountId>).',
  );

const ALLOWED_TYPES = new Set<TeamworkContextItem['objectType']>([
  'ConfluencePage',
  'JiraWorkItem',
  'AtlassianUser',
]);

function normalizePageInfo(raw: unknown): TeamworkPageInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as { hasNextPage?: unknown; endCursor?: unknown };
  if (typeof record.hasNextPage !== 'boolean') return null;
  return {
    hasNextPage: record.hasNextPage,
    endCursor: typeof record.endCursor === 'string' && record.endCursor.length > 0
      ? record.endCursor
      : null,
  };
}

function sanitizeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sourceProductForType(
  typename: TeamworkContextItem['objectType'],
): TeamworkContextItem['sourceProduct'] {
  if (typename === 'ConfluencePage') return 'confluence';
  if (typename === 'JiraWorkItem') return 'jira';
  return 'atlassian';
}

function normalizeNodeRecord(
  raw: Record<string, unknown>,
  relationshipType: string,
  retrievalStatus: TeamworkStatus,
): TeamworkContextItem | null {
  const typename = typeof raw.__typename === 'string' ? raw.__typename : '';
  if (!ALLOWED_TYPES.has(typename as TeamworkContextItem['objectType'])) {
    // Reject invalid/unverified object types rather than emitting unverified records.
    return null;
  }
  const objectType = typename as TeamworkContextItem['objectType'];
  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim()
      : typeof raw.accountId === 'string' && raw.accountId.trim().length > 0
        ? raw.accountId.trim()
        : null;

  if (!id) return null;

  let title = id;
  if (objectType === 'ConfluencePage' && typeof raw.title === 'string' && raw.title.trim()) {
    title = raw.title.trim();
  } else if (objectType === 'JiraWorkItem') {
    const key = typeof raw.key === 'string' ? raw.key.trim() : '';
    const summary = typeof raw.summary === 'string' ? raw.summary.trim() : '';
    title = [key, summary].filter(Boolean).join(' — ') || id;
  } else if (objectType === 'AtlassianUser' && typeof raw.name === 'string' && raw.name.trim()) {
    title = raw.name.trim();
  }

  return {
    objectType,
    id,
    title,
    sourceProduct: sourceProductForType(objectType),
    relationshipType,
    sourceUrl: sanitizeHttpsUrl(raw.url),
    retrievalStatus,
    evidenceSource: 'teamwork-graph',
  };
}

function deduplicateItems(items: TeamworkContextItem[]): TeamworkContextItem[] {
  const seen = new Set<string>();
  const unique: TeamworkContextItem[] = [];
  for (const item of items) {
    const key = `${item.objectType}::${item.id}::${item.relationshipType}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

const EMPTY_RESULT_NOTE =
  'No Teamwork Graph records were returned. An empty result does not prove that no relationship exists (scopes, indexing, or user access may limit visibility).';

/**
 * Retrieves verified Confluence pages linked to a Jira work item via a registered
 * persisted Cypher query. Never invents a query key — returns `not_configured` if none
 * is provided via parameter or TWG_RELATED_DOCS_QUERY_KEY environment variable.
 */
export async function getRelatedDocumentation(params: {
  issueId: string;
  queryKey?: string;
  executor?: TeamworkExecutor;
}): Promise<TeamworkContextResult> {
  const parsedId = AriOrIdSchema.safeParse(params.issueId);
  if (!parsedId.success) {
    return {
      status: 'invalid_input',
      evidenceSource: 'teamwork-graph',
      items: [],
      pageInfo: null,
      partial: false,
      errors: [{ code: 'INVALID_INPUT', message: 'A valid Jira issue ID/ARI is required.' }],
      note: 'Invalid issue identifier supplied.',
    };
  }

  const configuredKey = (
    params.queryKey ??
    process.env.TWG_RELATED_DOCS_QUERY_KEY ??
    ''
  ).trim();

  if (!configuredKey) {
    return {
      status: 'not_configured',
      evidenceSource: 'teamwork-graph',
      items: [],
      pageInfo: null,
      partial: false,
      errors: [],
      note: 'No registered Teamwork Graph persisted query key is configured (set TWG_RELATED_DOCS_QUERY_KEY after registering your query against this Forge App ID).',
    };
  }

  const envelope = await executePersistedTeamworkQuery<{
    customQuery?: {
      pageInfo?: unknown;
      edges?: Array<{
        node?: {
          columns?: Array<{
            key?: string;
            value?: {
              id?: string;
              data?: Record<string, unknown>;
            };
          }>;
        };
      }>;
    };
  }>({
    queryKey: configuredKey,
    variables: { issueId: parsedId.data },
    executor: params.executor,
  });

  if (envelope.status === 'forbidden' || envelope.status === 'error' || envelope.status === 'invalid_input') {
    return {
      status: envelope.status,
      evidenceSource: 'teamwork-graph',
      items: [],
      pageInfo: null,
      partial: envelope.partial,
      errors: envelope.errors,
      note: envelope.errors[0]?.message ?? 'Teamwork Graph query failed.',
    };
  }

  const edges = envelope.data?.customQuery?.edges;
  const pageInfo = normalizePageInfo(envelope.data?.customQuery?.pageInfo);
  if (!Array.isArray(edges)) {
    return {
      status: 'empty',
      evidenceSource: 'teamwork-graph',
      items: [],
      pageInfo,
      partial: envelope.partial,
      errors: envelope.errors,
      note: EMPTY_RESULT_NOTE,
    };
  }

  const rawItems: TeamworkContextItem[] = [];
  for (const edge of edges) {
    const columns = edge?.node?.columns;
    if (!Array.isArray(columns)) continue;
    for (const col of columns) {
      const data = col?.value?.data;
      if (!data || typeof data !== 'object') continue;
      if (data.__typename !== 'ConfluencePage') continue;
      const normalized = normalizeNodeRecord(
        data,
        'content_entity_links_entity',
        envelope.status,
      );
      if (normalized) rawItems.push(normalized);
    }
  }

  const items = deduplicateItems(rawItems);
  const finalStatus: TeamworkStatus =
    items.length === 0 && !envelope.partial ? 'empty' : envelope.status;

  return {
    status: finalStatus,
    evidenceSource: 'teamwork-graph',
    items,
    pageInfo,
    partial: envelope.partial,
    errors: envelope.errors,
    note:
      items.length === 0
        ? EMPTY_RESULT_NOTE
        : envelope.partial
          ? 'Partial Teamwork Graph results returned; some linked items could not be retrieved.'
          : `Retrieved ${items.length} verified linked Confluence page(s) via Teamwork Graph.`,
  };
}

/**
 * Retrieves verified user ownership & assigned work context using curated GraphQL queries
 * directly via api.asUser().requestTeamworkGraph(...) (never wrapped in customQuery):
 * - atlassianUserAssignedJiraWorkItems (assigned Jira work items)
 * - atlassianUserContent (Confluence pages & Jira work items created/watched/mentioned)
 */
export async function getIssueOwnershipContext(params: {
  userId: string;
  mode?: 'assigned' | 'content' | 'both';
  first?: number;
  after?: string;
  executor?: TeamworkExecutor;
}): Promise<TeamworkContextResult> {
  const parsedUserId = AtlassianUserAriSchema.safeParse(params.userId);
  if (!parsedUserId.success) {
    return {
      status: 'invalid_input',
      evidenceSource: 'teamwork-graph',
      items: [],
      pageInfo: null,
      partial: false,
      errors: [
        {
          code: 'INVALID_INPUT',
          message:
            parsedUserId.error.issues[0]?.message ??
            'userId must be a valid Atlassian user ARI.',
        },
      ],
      note: 'Invalid Atlassian user ARI supplied.',
    };
  }

  const mode = params.mode ?? 'both';
  const variables: Record<string, unknown> = {
    userId: parsedUserId.data,
    first: Math.max(1, Math.min(50, params.first ?? 20)),
    ...(params.after ? { after: params.after } : {}),
  };

  const runAssigned = async () =>
    executeTeamworkGraphQuery<{
      atlassianUserAssignedJiraWorkItems?: {
        pageInfo?: unknown;
        edges?: Array<{ node?: Record<string, unknown> }>;
      };
    }>({
      query: CURATED_ASSIGNED_JIRA_WORK_ITEMS_GQL,
      variables,
      operationName: 'GetUserAssignedJiraWorkItems',
      executor: params.executor,
    });

  const runContent = async () =>
    executeTeamworkGraphQuery<{
      atlassianUserContent?: {
        pageInfo?: unknown;
        edges?: Array<{ node?: Record<string, unknown> }>;
      };
    }>({
      query: CURATED_USER_CONTENT_GQL,
      variables,
      operationName: 'GetUserContent',
      executor: params.executor,
    });

  const errors: TeamworkGraphError[] = [];
  const rawItems: TeamworkContextItem[] = [];
  let hasPartial = false;
  let hasForbidden = false;
  let hasError = false;
  let hasVerified = false;
  let pageInfo: TeamworkPageInfo | null = null;

  if (mode === 'assigned' || mode === 'both') {
    const env = await runAssigned();
    errors.push(...env.errors);
    if (env.partial) hasPartial = true;
    if (env.status === 'forbidden') hasForbidden = true;
    if (env.status === 'error') hasError = true;
    if (env.status === 'verified' || env.status === 'partial') hasVerified = true;
    pageInfo = normalizePageInfo(env.data?.atlassianUserAssignedJiraWorkItems?.pageInfo) ?? pageInfo;
    const edges = env.data?.atlassianUserAssignedJiraWorkItems?.edges;
    if (Array.isArray(edges)) {
      for (const edge of edges) {
        if (!edge?.node || typeof edge.node !== 'object') continue;
        const normalized = normalizeNodeRecord(
          edge.node,
          'atlassian_user_assigned_jira_work_item',
          env.status,
        );
        if (normalized) rawItems.push(normalized);
      }
    }
  }

  if (mode === 'content' || mode === 'both') {
    const env = await runContent();
    errors.push(...env.errors);
    if (env.partial) hasPartial = true;
    if (env.status === 'forbidden') hasForbidden = true;
    if (env.status === 'error') hasError = true;
    if (env.status === 'verified' || env.status === 'partial') hasVerified = true;
    pageInfo = normalizePageInfo(env.data?.atlassianUserContent?.pageInfo) ?? pageInfo;
    const edges = env.data?.atlassianUserContent?.edges;
    if (Array.isArray(edges)) {
      for (const edge of edges) {
        if (!edge?.node || typeof edge.node !== 'object') continue;
        const normalized = normalizeNodeRecord(
          edge.node,
          'atlassian_user_content',
          env.status,
        );
        if (normalized) rawItems.push(normalized);
      }
    }
  }

  const items = deduplicateItems(rawItems);

  if (items.length === 0 && !hasVerified) {
    const status: TeamworkStatus = hasForbidden
      ? 'forbidden'
      : hasError
        ? 'error'
        : 'empty';
    return {
      status,
      evidenceSource: 'teamwork-graph',
      items: [],
      pageInfo,
      partial: hasPartial,
      errors,
      note:
        status === 'empty'
          ? EMPTY_RESULT_NOTE
          : (errors[0]?.message ?? 'Teamwork Graph ownership query failed.'),
    };
  }

  const isPartial = hasPartial || hasForbidden || hasError;
  const finalStatus: TeamworkStatus =
    items.length === 0 && !isPartial
      ? 'empty'
      : isPartial
        ? 'partial'
        : 'verified';

  return {
    status: finalStatus,
    evidenceSource: 'teamwork-graph',
    items,
    pageInfo,
    partial: isPartial,
    errors,
    note:
      items.length === 0
        ? EMPTY_RESULT_NOTE
        : isPartial
          ? 'Partial ownership context returned; one or more curated queries failed or lacked scopes.'
          : `Retrieved ${items.length} verified ownership/content record(s) via Teamwork Graph.`,
  };
}

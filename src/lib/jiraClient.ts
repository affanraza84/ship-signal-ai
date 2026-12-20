import api, { route } from '@forge/api';
import type {
  ApiErrorPayload,
  CreatableIssueType,
  NormalizedIssue,
  NormalizedIssueLink,
  NormalizedVersion,
  ProjectSummary,
  ReleaseIssuesPayload,
} from '../types/contracts';

const DEFAULT_PAGE_SIZE = 50;
const MAX_PROJECTS = 200;
const MAX_VERSIONS = 200;
const DEFAULT_MAX_ISSUES = 100;

const ISSUE_SEARCH_FIELDS = [
  'summary',
  'status',
  'priority',
  'issuetype',
  'assignee',
  'labels',
  'fixVersions',
  'created',
  'updated',
  'duedate',
  'issuelinks',
  'project',
  'description',
];

interface RawJiraProject {
  id: string;
  key: string;
  name: string;
  projectTypeKey: string;
  style?: string;
}

interface RawPaginatedResponse<T> {
  startAt?: number;
  maxResults?: number;
  total?: number;
  isLast?: boolean;
  values?: T[];
}

interface RawJiraVersion {
  id: string;
  name: string;
  description?: string;
  released?: boolean;
  archived?: boolean;
  overdue?: boolean;
  releaseDate?: string;
  startDate?: string;
  projectId?: number;
}

interface RawJiraIssueRef {
  id?: string;
  key?: string;
  fields?: {
    summary?: string;
    status?: {
      name?: string;
      statusCategory?: {
        name?: string;
      };
    };
    priority?: {
      name?: string;
    };
  };
}

interface RawJiraIssueLink {
  id: string;
  type?: {
    name?: string;
    inward?: string;
    outward?: string;
  };
  inwardIssue?: RawJiraIssueRef;
  outwardIssue?: RawJiraIssueRef;
}

interface RawJiraIssue {
  id: string;
  key: string;
  fields?: {
    project?: { key?: string };
    summary?: string;
    issuetype?: { name?: string };
    status?: {
      name?: string;
      statusCategory?: { key?: string; name?: string };
    };
    priority?: { name?: string };
    assignee?: { accountId?: string; displayName?: string } | null;
    labels?: string[];
    fixVersions?: Array<{ id: string; name: string }>;
    created?: string;
    updated?: string;
    duedate?: string | null;
    issuelinks?: RawJiraIssueLink[];
    description?: unknown;
  };
}

interface RawJqlSearchResponse {
  issues?: RawJiraIssue[];
  nextPageToken?: string;
  isLast?: boolean;
}

export class JiraApiError extends Error {
  public readonly payload: ApiErrorPayload;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'JiraApiError';
    this.payload = payload;
  }
}

export function mapJiraStatusToError(
  status: number,
  fallbackMessage: string,
): ApiErrorPayload {
  if (status === 401) {
    return {
      code: 'UNAUTHORIZED',
      message:
        'Authentication with Jira Cloud failed. Reload the app or verify your Forge installation.',
      status,
    };
  }
  if (status === 403) {
    return {
      code: 'FORBIDDEN',
      message:
        'You do not have permission to access this Jira resource with your current account.',
      status,
    };
  }
  if (status === 404) {
    return {
      code: 'NOT_FOUND',
      message: 'The requested Jira project, version, or issue was not found.',
      status,
    };
  }
  if (status === 429) {
    return {
      code: 'RATE_LIMITED',
      message: 'Jira Cloud API rate limit reached. Please wait a moment and retry.',
      status,
    };
  }
  return {
    code: 'UPSTREAM_ERROR',
    message: fallbackMessage,
    status,
  };
}

async function parseErrorDetail(response: { text: () => Promise<string> }): Promise<string> {
  try {
    const raw = await response.text();
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { errorMessages?: string[]; message?: string };
    if (Array.isArray(parsed.errorMessages) && parsed.errorMessages.length > 0) {
      return parsed.errorMessages.join('; ');
    }
    if (typeof parsed.message === 'string' && parsed.message.trim().length > 0) {
      return parsed.message.trim();
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeStatusCategory(
  key?: string,
  name?: string,
): NormalizedIssue['statusCategory'] {
  const normalized = (key ?? name ?? '').toLowerCase();
  if (normalized === 'done' || normalized === 'complete') return 'Done';
  if (normalized === 'indeterminate' || normalized === 'in progress') return 'In Progress';
  if (normalized === 'new' || normalized === 'to do') return 'To Do';
  return 'Unknown';
}

function extractAdfPlainText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const record = node as { text?: unknown; content?: unknown[] };
  if (typeof record.text === 'string') return record.text;
  if (!Array.isArray(record.content)) return '';
  return record.content
    .map((child) => extractAdfPlainText(child))
    .filter((segment) => segment.length > 0)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDescription(raw: unknown): string | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  const text = extractAdfPlainText(raw);
  return text.length > 0 ? text : null;
}

function normalizeIssueLinks(rawLinks?: RawJiraIssueLink[]): NormalizedIssueLink[] {
  if (!Array.isArray(rawLinks)) return [];
  const results: NormalizedIssueLink[] = [];

  for (const link of rawLinks) {
    const linkType = link.type?.name ?? 'Relates';
    const typeLower = linkType.toLowerCase();

    if (link.inwardIssue?.key) {
      const relation = link.type?.inward ?? 'relates to';
      const relLower = relation.toLowerCase();
      results.push({
        id: link.id,
        linkType,
        direction: 'inward',
        relation,
        linkedIssueKey: link.inwardIssue.key,
        linkedIssueSummary: link.inwardIssue.fields?.summary ?? '(No summary available)',
        linkedIssueStatus: link.inwardIssue.fields?.status?.name ?? null,
        linkedIssueStatusCategory:
          link.inwardIssue.fields?.status?.statusCategory?.name ?? null,
        linkedIssuePriority: link.inwardIssue.fields?.priority?.name ?? null,
        isBlockerRelation: typeLower.includes('block') || relLower.includes('block'),
      });
    }

    if (link.outwardIssue?.key) {
      const relation = link.type?.outward ?? 'relates to';
      const relLower = relation.toLowerCase();
      results.push({
        id: link.id,
        linkType,
        direction: 'outward',
        relation,
        linkedIssueKey: link.outwardIssue.key,
        linkedIssueSummary: link.outwardIssue.fields?.summary ?? '(No summary available)',
        linkedIssueStatus: link.outwardIssue.fields?.status?.name ?? null,
        linkedIssueStatusCategory:
          link.outwardIssue.fields?.status?.statusCategory?.name ?? null,
        linkedIssuePriority: link.outwardIssue.fields?.priority?.name ?? null,
        isBlockerRelation: typeLower.includes('block') || relLower.includes('block'),
      });
    }
  }

  return results;
}

function buildBrowseUrl(siteUrl: string | null, issueKey: string): string | null {
  if (!siteUrl) return null;
  const cleanBase = siteUrl.replace(/\/+$/, '');
  return `${cleanBase}/browse/${encodeURIComponent(issueKey)}`;
}

function normalizeIssue(raw: RawJiraIssue, siteUrl: string | null): NormalizedIssue {
  const fields = raw.fields ?? {};
  const projectKey = fields.project?.key ?? raw.key.split('-')[0] ?? '';

  return {
    id: raw.id,
    key: raw.key,
    projectKey,
    summary: fields.summary ?? '(No summary)',
    issueType: fields.issuetype?.name ?? 'Issue',
    status: fields.status?.name ?? 'Unknown',
    statusCategory: normalizeStatusCategory(
      fields.status?.statusCategory?.key,
      fields.status?.statusCategory?.name,
    ),
    priority: fields.priority?.name ?? 'Unspecified',
    assignee: fields.assignee?.accountId
      ? {
          accountId: fields.assignee.accountId,
          displayName: fields.assignee.displayName ?? 'Unknown user',
        }
      : null,
    labels: Array.isArray(fields.labels) ? fields.labels : [],
    fixVersions: Array.isArray(fields.fixVersions)
      ? fields.fixVersions.map((v) => ({ id: v.id, name: v.name }))
      : [],
    created: fields.created ?? '',
    updated: fields.updated ?? '',
    dueDate: fields.duedate ?? null,
    links: normalizeIssueLinks(fields.issuelinks),
    descriptionText: normalizeDescription(fields.description),
    browseUrl: buildBrowseUrl(siteUrl, raw.key),
  };
}

export async function fetchProjectSummary(projectKey: string): Promise<ProjectSummary> {
  const response = await api.asUser().requestJira(route`/rest/api/3/project/${projectKey}`, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    const detail = await parseErrorDetail(response);
    throw new JiraApiError(
      mapJiraStatusToError(
        response.status,
        detail || `Jira REST API returned HTTP ${response.status} for project ${projectKey}.`,
      ),
    );
  }

  const data = (await response.json()) as RawJiraProject;
  return {
    id: data.id,
    key: data.key,
    name: data.name,
    projectTypeKey: data.projectTypeKey,
    style: data.style,
  };
}

export async function fetchAccessibleProjects(): Promise<ProjectSummary[]> {
  const collected: ProjectSummary[] = [];
  let startAt = 0;

  while (collected.length < MAX_PROJECTS) {
    const response = await api
      .asUser()
      .requestJira(
        route`/rest/api/3/project/search?startAt=${startAt}&maxResults=${DEFAULT_PAGE_SIZE}`,
        { headers: { Accept: 'application/json' } },
      );

    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new JiraApiError(
        mapJiraStatusToError(
          response.status,
          detail || `Failed to load Jira projects (HTTP ${response.status}).`,
        ),
      );
    }

    const page = (await response.json()) as RawPaginatedResponse<RawJiraProject>;
    const values = Array.isArray(page.values) ? page.values : [];

    for (const p of values) {
      collected.push({
        id: p.id,
        key: p.key,
        name: p.name,
        projectTypeKey: p.projectTypeKey,
        style: p.style,
      });
    }

    if (page.isLast === true || values.length === 0) break;
    startAt += values.length;
  }

  return collected.sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchProjectVersions(projectKey: string): Promise<NormalizedVersion[]> {
  const collected: NormalizedVersion[] = [];
  let startAt = 0;

  while (collected.length < MAX_VERSIONS) {
    const response = await api
      .asUser()
      .requestJira(
        route`/rest/api/3/project/${projectKey}/version?startAt=${startAt}&maxResults=${DEFAULT_PAGE_SIZE}`,
        { headers: { Accept: 'application/json' } },
      );

    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new JiraApiError(
        mapJiraStatusToError(
          response.status,
          detail || `Failed to load versions for project ${projectKey} (HTTP ${response.status}).`,
        ),
      );
    }

    const page = (await response.json()) as RawPaginatedResponse<RawJiraVersion>;
    const values = Array.isArray(page.values) ? page.values : [];

    for (const v of values) {
      collected.push({
        id: v.id,
        name: v.name,
        description: v.description?.trim() ? v.description.trim() : null,
        released: Boolean(v.released),
        archived: Boolean(v.archived),
        overdue: Boolean(v.overdue),
        releaseDate: v.releaseDate ?? null,
        startDate: v.startDate ?? null,
        projectId: typeof v.projectId === 'number' ? v.projectId : null,
      });
    }

    if (page.isLast === true || values.length === 0) break;
    startAt += values.length;
  }

  return collected;
}

export function buildReleaseJql(
  projectKey: string,
  versionId?: string | null,
): string {
  const base = `project = "${projectKey}"`;
  if (versionId === 'unversioned') {
    return `${base} AND fixVersion is EMPTY ORDER BY priority DESC, updated DESC`;
  }
  if (versionId) {
    return `${base} AND fixVersion = ${versionId} ORDER BY priority DESC, updated DESC`;
  }
  return `${base} ORDER BY priority DESC, updated DESC`;
}

export async function fetchReleaseIssues(params: {
  projectKey: string;
  versionId?: string | null;
  maxIssues?: number;
  nextPageToken?: string;
  siteUrl: string | null;
}): Promise<ReleaseIssuesPayload> {
  const maxIssues = params.maxIssues ?? DEFAULT_MAX_ISSUES;
  const jql = buildReleaseJql(params.projectKey, params.versionId);

  const collected: NormalizedIssue[] = [];
  let cursor = params.nextPageToken;
  let isLast = false;

  while (collected.length < maxIssues) {
    const remaining = maxIssues - collected.length;
    const pageSize = Math.min(DEFAULT_PAGE_SIZE, remaining);

    const requestBody: {
      jql: string;
      maxResults: number;
      fields: string[];
      nextPageToken?: string;
    } = {
      jql,
      maxResults: pageSize,
      fields: ISSUE_SEARCH_FIELDS,
    };

    if (cursor) {
      requestBody.nextPageToken = cursor;
    }

    const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new JiraApiError(
        mapJiraStatusToError(
          response.status,
          detail || `Jira JQL search failed (HTTP ${response.status}).`,
        ),
      );
    }

    const data = (await response.json()) as RawJqlSearchResponse;
    const batch = Array.isArray(data.issues) ? data.issues : [];

    for (const issue of batch) {
      collected.push(normalizeIssue(issue, params.siteUrl));
    }

    cursor = typeof data.nextPageToken === 'string' && data.nextPageToken.length > 0
      ? data.nextPageToken
      : undefined;
    isLast = data.isLast === true || !cursor || batch.length === 0;

    if (isLast) break;
  }

  return {
    projectKey: params.projectKey,
    versionId: params.versionId ?? null,
    jql,
    issues: collected,
    nextPageToken: isLast ? null : (cursor ?? null),
    isLast,
    totalFetched: collected.length,
    truncated: !isLast,
  };
}

export async function fetchIssueDetails(
  issueKey: string,
  siteUrl: string | null,
): Promise<NormalizedIssue> {
  const response = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,status,priority,issuetype,assignee,labels,fixVersions,created,updated,duedate,issuelinks,project,description`,
      {
        headers: { Accept: 'application/json' },
      },
    );

  if (!response.ok) {
    const detail = await parseErrorDetail(response);
    throw new JiraApiError(
      mapJiraStatusToError(
        response.status,
        detail || `Failed to load issue ${issueKey} (HTTP ${response.status}).`,
      ),
    );
  }

  const raw = (await response.json()) as RawJiraIssue;
  return normalizeIssue(raw, siteUrl);
}

interface RawCreateMetaIssueTypesResponse {
  issueTypes?: Array<{
    id: string;
    name: string;
    description?: string;
    subtask?: boolean;
  }>;
  values?: Array<{
    id: string;
    name: string;
    description?: string;
    subtask?: boolean;
  }>;
}

export async function fetchCreatableIssueTypes(
  projectKey: string,
): Promise<CreatableIssueType[]> {
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`, {
      headers: { Accept: 'application/json' },
    });

  if (!response.ok) {
    const detail = await parseErrorDetail(response);
    throw new JiraApiError(
      mapJiraStatusToError(
        response.status,
        detail || `Failed to load issue types for project ${projectKey} (HTTP ${response.status}).`,
      ),
    );
  }

  const data = (await response.json()) as RawCreateMetaIssueTypesResponse;
  const list = Array.isArray(data.issueTypes)
    ? data.issueTypes
    : Array.isArray(data.values)
      ? data.values
      : [];

  return list
    .filter((item) => !item.subtask)
    .map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description?.trim() ? item.description.trim() : null,
      subtask: Boolean(item.subtask),
    }));
}

function toAdfDocument(text: string): {
  type: 'doc';
  version: 1;
  content: Array<{
    type: 'paragraph';
    content: Array<{ type: 'text'; text: string }>;
  }>;
} {
  const paragraphs = text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (paragraphs.length === 0) {
    return {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Created from ShipSignal AI Action Center.' }],
        },
      ],
    };
  }

  return {
    type: 'doc',
    version: 1,
    content: paragraphs.map((line) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: line }],
    })),
  };
}

export async function createJiraIssue(params: {
  projectKey: string;
  versionId?: string | null;
  summary: string;
  description?: string;
  issueTypeName: string;
  priorityName?: string;
  labels?: string[];
  evidenceKeys?: string[];
  siteUrl: string | null;
}): Promise<{ id: string; key: string; browseUrl: string | null }> {
  const evidenceBlock =
    params.evidenceKeys && params.evidenceKeys.length > 0
      ? `\n\nEvidence Jira Issues: ${params.evidenceKeys.join(', ')}`
      : '';
  const fullDescription = `${(params.description ?? '').trim()}${evidenceBlock}`.trim();

  const fields: Record<string, unknown> = {
    project: { key: params.projectKey },
    summary: params.summary,
    issuetype: { name: params.issueTypeName },
    description: toAdfDocument(fullDescription),
  };

  if (params.priorityName) {
    fields.priority = { name: params.priorityName };
  }
  if (params.labels && params.labels.length > 0) {
    fields.labels = Array.from(new Set(['shipsignal-ai', ...params.labels]));
  } else {
    fields.labels = ['shipsignal-ai'];
  }
  if (params.versionId && /^\d+$/.test(params.versionId)) {
    fields.fixVersions = [{ id: params.versionId }];
  }

  const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (!response.ok) {
    const detail = await parseErrorDetail(response);
    throw new JiraApiError(
      mapJiraStatusToError(
        response.status,
        detail || `Jira rejected issue creation (HTTP ${response.status}).`,
      ),
    );
  }

  const created = (await response.json()) as { id: string; key: string };
  return {
    id: created.id,
    key: created.key,
    browseUrl: buildBrowseUrl(params.siteUrl, created.key),
  };
}

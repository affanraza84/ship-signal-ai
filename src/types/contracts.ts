export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR';

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  status?: number;
}

export interface ResultEnvelope<T> {
  ok: boolean;
  data: T | null;
  error?: ApiErrorPayload;
  fetchedAt: string;
}

export interface ProjectSummary {
  id: string;
  key: string;
  name: string;
  projectTypeKey: string;
  style?: string;
}

export interface NormalizedVersion {
  id: string;
  name: string;
  description: string | null;
  released: boolean;
  archived: boolean;
  overdue: boolean;
  releaseDate: string | null;
  startDate: string | null;
  projectId: number | null;
}

export interface NormalizedIssueLink {
  id: string;
  linkType: string;
  direction: 'inward' | 'outward';
  relation: string;
  linkedIssueKey: string;
  linkedIssueSummary: string;
  linkedIssueStatus: string | null;
  linkedIssueStatusCategory: string | null;
  linkedIssuePriority: string | null;
  isBlockerRelation: boolean;
}

export interface NormalizedIssue {
  id: string;
  key: string;
  projectKey: string;
  summary: string;
  issueType: string;
  status: string;
  statusCategory: 'To Do' | 'In Progress' | 'Done' | 'Unknown';
  priority: string;
  assignee: {
    accountId: string;
    displayName: string;
  } | null;
  labels: string[];
  fixVersions: Array<{ id: string; name: string }>;
  created: string;
  updated: string;
  dueDate: string | null;
  links: NormalizedIssueLink[];
  descriptionText: string | null;
  browseUrl: string | null;
}

export interface ReleaseIssuesPayload {
  projectKey: string;
  versionId: string | null;
  jql: string;
  issues: NormalizedIssue[];
  nextPageToken: string | null;
  isLast: boolean;
  totalFetched: number;
  truncated: boolean;
}

export interface BootstrapResponse {
  ok: boolean;
  checkedAt: string;
  runtime: 'forge-resolver';
  appVersion: string;
  project: ProjectSummary | null;
  context: {
    siteUrl: string | null;
    accountId: string | null;
    cloudId: string | null;
    projectKey: string | null;
    projectId: string | null;
    moduleKey: string | null;
  };
  error?: ApiErrorPayload;
}

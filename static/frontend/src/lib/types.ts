export type NavSection =
  | 'command-center'
  | 'release-intelligence'
  | 'risk-intelligence'
  | 'ai-copilot'
  | 'dependency-explorer'
  | 'action-center';

export type ReadinessTier = 'GO' | 'CAUTION' | 'HOLD';
export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low';
export type IssueStatusCategory = 'To Do' | 'In Progress' | 'In Review' | 'Blocked' | 'Done';
export type IssuePriority = 'Highest' | 'High' | 'Medium' | 'Low';
export type IssueType = 'Bug' | 'Story' | 'Task' | 'Epic';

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

export interface BridgeProjectContext {
  projectKey: string | null;
  projectId: string | null;
  siteUrl: string | null;
  moduleKey: string | null;
}

/* Sample preview types (used only by non-live views until subsequent phases) */
export interface ReleaseVersion {
  id: string;
  name: string;
  releaseDate: string;
  status: 'Unreleased' | 'Released' | 'Overdue';
  description: string;
  readinessScore: number;
  tier: ReadinessTier;
  totalIssues: number;
  completedIssues: number;
  openBlockers: number;
  highPriorityBugs: number;
  confidence: number;
}

export interface ReleaseIssue {
  key: string;
  summary: string;
  type: IssueType;
  status: IssueStatusCategory;
  priority: IssuePriority;
  assignee: string | null;
  updatedDaysAgo: number;
  isBlocker: boolean;
  storyPoints: number;
  labels: string[];
  blockedBy: string[];
  blocks: string[];
}

export interface RiskFactor {
  id: string;
  name: string;
  category: 'Blockers' | 'Quality' | 'Schedule' | 'Ownership' | 'Dependencies';
  severity: RiskSeverity;
  weight: number;
  score: number;
  maxScore: number;
  summary: string;
  formula: string;
  evidenceKeys: string[];
}

export interface RiskTrendPoint {
  date: string;
  riskScore: number;
  openBlockers: number;
  completionPct: number;
}

export interface DependencyNode {
  key: string;
  summary: string;
  team: string;
  status: IssueStatusCategory;
  priority: IssuePriority;
  isExternal: boolean;
  blockedBy: string[];
  blocks: string[];
}

export interface ActionRecommendation {
  id: string;
  title: string;
  rationale: string;
  severity: RiskSeverity;
  suggestedType: 'Task' | 'Bug';
  suggestedPriority: IssuePriority;
  suggestedAssignee: string;
  linkedRiskFactor: string;
  evidenceKeys: string[];
  effort: 'S' | 'M' | 'L';
  status: 'pending' | 'queued-preview' | 'dismissed';
}

export interface CopilotMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  evidenceKeys: string[];
  timestamp: string;
}

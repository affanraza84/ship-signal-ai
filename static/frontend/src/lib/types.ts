export type NavSection =
  | 'command-center'
  | 'release-intelligence'
  | 'risk-intelligence'
  | 'ai-copilot'
  | 'dependency-explorer'
  | 'action-center';

export type ReadinessTier = 'GO' | 'CAUTION' | 'HOLD';
export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low';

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

export interface RiskWeights {
  criticalBugs: number;
  blockedDependencies: number;
  highPriorityOpen: number;
  incompleteRequirements: number;
  ownershipAndStaleness: number;
}

export interface RiskFinding {
  id: string;
  category:
    | 'Critical Bugs'
    | 'Dependencies'
    | 'High Priority'
    | 'Requirements'
    | 'Ownership';
  severity: RiskSeverity;
  title: string;
  detail: string;
  evidenceKeys: string[];
}

export interface RiskFactorResult {
  id: keyof RiskWeights;
  name: string;
  category:
    | 'Critical Bugs'
    | 'Dependencies'
    | 'High Priority'
    | 'Requirements'
    | 'Ownership';
  severity: RiskSeverity;
  weight: number;
  normalizedPenalty: number;
  score: number;
  maxScore: number;
  rawCount: number;
  summary: string;
  formula: string;
  evidenceKeys: string[];
}

export interface ActionRecommendation {
  id: string;
  title: string;
  rationale: string;
  severity: RiskSeverity;
  suggestedType: 'Task' | 'Bug';
  suggestedPriority: 'Highest' | 'High' | 'Medium' | 'Low';
  linkedFactorId: keyof RiskWeights;
  evidenceKeys: string[];
}

export interface RiskMetricsSummary {
  totalIssues: number;
  completedIssues: number;
  inProgressIssues: number;
  toDoIssues: number;
  completionPct: number;
  unresolvedCriticalBugs: number;
  blockedIssues: number;
  externalBlockers: number;
  highPriorityOpen: number;
  incompleteRequirements: number;
  unassignedOpen: number;
  staleOpen: number;
}

export interface RiskAssessment {
  readinessScore: number;
  totalRiskPenalty: number;
  tier: ReadinessTier;
  confidence: number;
  weights: RiskWeights;
  metrics: RiskMetricsSummary;
  factors: RiskFactorResult[];
  findings: RiskFinding[];
  recommendations: ActionRecommendation[];
  statusBreakdown: Array<{ status: string; count: number }>;
  evaluatedAt: string;
}

export interface DependencyNode {
  key: string;
  summary: string;
  projectKey: string;
  status: string;
  statusCategory: string;
  priority: string;
  isExternal: boolean;
  blockedBy: string[];
  blocks: string[];
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: Array<{ from: string; to: string; relation: string; isBlocker: boolean }>;
  cycles: string[][];
  externalBlockers: string[];
  unresolvedBlockedKeys: string[];
}

export interface AiReleaseAnalysis {
  provider: 'deterministic-fallback' | 'external-llm';
  aiAvailable: boolean;
  availabilityNote: string;
  executiveSummary: string;
  blockers: Array<{ issueKey: string; summary: string; reason: string }>;
  evidence: Array<{ issueKey: string; claim: string }>;
  recommendations: Array<{
    title: string;
    severity: RiskSeverity;
    rationale: string;
    evidenceKeys: string[];
  }>;
  uncertainty: string[];
  unansweredQuestions: string[];
  generatedAt: string;
}

export interface ReleaseAnalysisPayload {
  projectKey: string;
  versionId: string | null;
  jql: string;
  issues: NormalizedIssue[];
  totalFetched: number;
  truncated: boolean;
  risk: RiskAssessment;
  dependencies: DependencyGraph;
  analysis: AiReleaseAnalysis;
}

export interface CopilotAnswerPayload {
  answer: string;
  evidenceKeys: string[];
  provider: 'deterministic-fallback' | 'external-llm';
  aiAvailable: boolean;
  availabilityNote: string;
  answeredAt: string;
}

export interface CreatableIssueType {
  id: string;
  name: string;
  description: string | null;
  subtask: boolean;
}

export interface CreatedActionRecord {
  id: string;
  projectKey: string;
  versionId: string | null;
  recommendationId: string;
  issueId: string;
  issueKey: string;
  summary: string;
  issueTypeName: string;
  priorityName: string;
  evidenceKeys: string[];
  browseUrl: string | null;
  createdByAccountId: string | null;
  createdAt: string;
}

export type TeamworkStatus =
  | 'verified'
  | 'partial'
  | 'empty'
  | 'not_configured'
  | 'forbidden'
  | 'invalid_input'
  | 'error';

export interface TeamworkDiagnosticError {
  code: string;
  message: string;
  status?: number;
}

export interface TeamworkDiagnosticItem {
  objectType: 'ConfluencePage' | 'JiraWorkItem' | 'AtlassianUser';
  id: string;
  title: string;
  sourceProduct: 'confluence' | 'jira' | 'atlassian';
  relationshipType: string;
  sourceUrl: string | null;
  retrievalStatus: TeamworkStatus;
  evidenceSource: 'teamwork-graph';
}

export interface TeamworkDiagnosticQueryResult {
  status: TeamworkStatus;
  items: TeamworkDiagnosticItem[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null } | null;
  partial: boolean;
  errors: TeamworkDiagnosticError[];
}

export interface TeamworkOwnershipDiagnosticResponse {
  assigned: TeamworkDiagnosticQueryResult;
  content: TeamworkDiagnosticQueryResult;
  diagnostic: {
    timestamp: string;
    executionStatus: 'ok' | 'partial' | 'failed' | 'invalid_context';
    errorSummary: string | null;
  };
}

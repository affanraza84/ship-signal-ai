import { invoke, router, view } from '@forge/bridge';
import type {
  BootstrapResponse,
  BridgeProjectContext,
  CopilotAnswerPayload,
  CreatableIssueType,
  CreatedActionRecord,
  NormalizedIssue,
  NormalizedVersion,
  ProjectSummary,
  ReleaseAnalysisPayload,
  ReleaseIssuesPayload,
  ResultEnvelope,
  RiskWeights,
  TeamworkOwnershipDiagnosticResponse,
} from './types';

interface RawForgeContext {
  siteUrl?: string;
  moduleKey?: string;
  extension?: {
    project?: {
      id?: string;
      key?: string;
    };
  };
}

export async function getForgeContext(): Promise<BridgeProjectContext> {
  const raw = (await view.getContext()) as RawForgeContext;
  return {
    projectKey: raw?.extension?.project?.key ?? null,
    projectId: raw?.extension?.project?.id ?? null,
    siteUrl: raw?.siteUrl ?? null,
    moduleKey: raw?.moduleKey ?? null,
  };
}

export async function fetchBootstrapStatus(): Promise<BootstrapResponse> {
  return invoke<BootstrapResponse>('getBootstrapStatus');
}

export async function listProjects(): Promise<ResultEnvelope<ProjectSummary[]>> {
  return invoke<ResultEnvelope<ProjectSummary[]>>('listProjects');
}

export async function getProjectVersions(
  projectKey: string,
): Promise<ResultEnvelope<NormalizedVersion[]>> {
  return invoke<ResultEnvelope<NormalizedVersion[]>>('getProjectVersions', {
    projectKey,
  });
}

export async function getReleaseIssues(params: {
  projectKey: string;
  versionId: string | null;
  maxIssues?: number;
  nextPageToken?: string;
}): Promise<ResultEnvelope<ReleaseIssuesPayload>> {
  return invoke<ResultEnvelope<ReleaseIssuesPayload>>('getReleaseIssues', params);
}

export async function getIssueDetails(
  issueKey: string,
): Promise<ResultEnvelope<NormalizedIssue>> {
  return invoke<ResultEnvelope<NormalizedIssue>>('getIssueDetails', {
    issueKey,
  });
}

export async function analyzeRelease(params: {
  projectKey: string;
  versionId: string | null;
  maxIssues?: number;
  weights?: RiskWeights;
}): Promise<ResultEnvelope<ReleaseAnalysisPayload>> {
  return invoke<ResultEnvelope<ReleaseAnalysisPayload>>('analyzeRelease', params);
}

export async function askCopilot(params: {
  projectKey: string;
  versionId: string | null;
  question: string;
}): Promise<ResultEnvelope<CopilotAnswerPayload>> {
  return invoke<ResultEnvelope<CopilotAnswerPayload>>('askCopilot', params);
}

export async function openExternalUrl(url: string): Promise<void> {
  await router.open(url);
}

export async function getCreateIssueMetadata(
  projectKey: string,
): Promise<ResultEnvelope<CreatableIssueType[]>> {
  return invoke<ResultEnvelope<CreatableIssueType[]>>('getCreateIssueMetadata', {
    projectKey,
  });
}

export async function createActionIssue(params: {
  projectKey: string;
  versionId: string | null;
  recommendationId: string;
  summary: string;
  description?: string;
  issueTypeName: string;
  priorityName?: 'Highest' | 'High' | 'Medium' | 'Low';
  labels?: string[];
  evidenceKeys?: string[];
  confirmed: true;
}): Promise<ResultEnvelope<CreatedActionRecord>> {
  return invoke<ResultEnvelope<CreatedActionRecord>>('createActionIssue', params);
}

export async function listCreatedActions(
  projectKey: string,
): Promise<ResultEnvelope<CreatedActionRecord[]>> {
  return invoke<ResultEnvelope<CreatedActionRecord[]>>('listCreatedActions', {
    projectKey,
  });
}

export async function getTeamworkOwnershipSample(): Promise<TeamworkOwnershipDiagnosticResponse> {
  return invoke<TeamworkOwnershipDiagnosticResponse>('getTeamworkOwnershipSample');
}

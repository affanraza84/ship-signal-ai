import Resolver from '@forge/resolver';
import type {
  ApiErrorPayload,
  BootstrapResponse,
  CopilotAnswerPayload,
  CreatableIssueType,
  CreatedActionRecord,
  NormalizedIssue,
  NormalizedVersion,
  ProjectSummary,
  ReleaseAnalysisPayload,
  ReleaseIssuesPayload,
  ResultEnvelope,
} from './types/contracts';
import {
  AnalyzeReleaseInputSchema,
  AskCopilotInputSchema,
  CreateActionIssueInputSchema,
  GetCreateIssueMetadataInputSchema,
  GetIssueDetailsInputSchema,
  GetProjectVersionsInputSchema,
  GetReleaseIssuesInputSchema,
  ListCreatedActionsInputSchema,
  ProjectKeySchema,
} from './lib/schemas';
import {
  JiraApiError,
  createJiraIssue,
  fetchAccessibleProjects,
  fetchCreatableIssueTypes,
  fetchIssueDetails,
  fetchProjectSummary,
  fetchProjectVersions,
  fetchReleaseIssues,
} from './lib/jiraClient';
import { buildDependencyGraph } from './lib/dependencyGraph';
import { evaluateReleaseRisk } from './lib/riskEngine';
import { answerCopilotQuestion, generateReleaseAnalysis } from './lib/aiAnalysis';
import { appendCreatedAction, getCreatedActionsForProject } from './lib/storage';
import {
  runTeamworkOwnershipDiagnostic,
  type TeamworkOwnershipDiagnosticResponse,
} from './lib/teamworkDiagnostic';

const APP_VERSION = '0.2.0';

interface ForgeContextExtension {
  project?: {
    id?: string;
    key?: string;
  };
}

interface ForgeResolverContext {
  accountId?: string;
  cloudId?: string;
  siteUrl?: string;
  moduleKey?: string;
  extension?: ForgeContextExtension;
}

function toErrorPayload(err: unknown): ApiErrorPayload {
  if (err instanceof JiraApiError) {
    return err.payload;
  }
  return {
    code: 'UPSTREAM_ERROR',
    message:
      err instanceof Error
        ? err.message
        : 'Unexpected error communicating with Jira Cloud.',
  };
}

function failEnvelope<T>(error: ApiErrorPayload): ResultEnvelope<T> {
  return {
    ok: false,
    data: null,
    error,
    fetchedAt: new Date().toISOString(),
  };
}

function okEnvelope<T>(data: T): ResultEnvelope<T> {
  return {
    ok: true,
    data,
    fetchedAt: new Date().toISOString(),
  };
}

const resolver = new Resolver();

resolver.define('getBootstrapStatus', async ({ context }): Promise<BootstrapResponse> => {
  const ctx = (context ?? {}) as ForgeResolverContext;
  const rawProjectKey = ctx.extension?.project?.key ?? null;
  const projectId = ctx.extension?.project?.id ?? null;

  const baseContext: BootstrapResponse['context'] = {
    siteUrl: ctx.siteUrl ?? null,
    accountId: ctx.accountId ?? null,
    cloudId: ctx.cloudId ?? null,
    projectKey: rawProjectKey,
    projectId,
    moduleKey: ctx.moduleKey ?? null,
  };

  const checkedAt = new Date().toISOString();

  if (!rawProjectKey) {
    return {
      ok: true,
      checkedAt,
      runtime: 'forge-resolver',
      appVersion: APP_VERSION,
      project: null,
      context: baseContext,
    };
  }

  const parsedKey = ProjectKeySchema.safeParse(rawProjectKey);
  if (!parsedKey.success) {
    return {
      ok: false,
      checkedAt,
      runtime: 'forge-resolver',
      appVersion: APP_VERSION,
      project: null,
      context: baseContext,
      error: {
        code: 'VALIDATION_ERROR',
        message:
          parsedKey.error.issues[0]?.message ??
          'Invalid Jira project key received from context.',
      },
    };
  }

  try {
    const project = await fetchProjectSummary(parsedKey.data);
    return {
      ok: true,
      checkedAt,
      runtime: 'forge-resolver',
      appVersion: APP_VERSION,
      project,
      context: baseContext,
    };
  } catch (err) {
    return {
      ok: false,
      checkedAt,
      runtime: 'forge-resolver',
      appVersion: APP_VERSION,
      project: null,
      context: baseContext,
      error: toErrorPayload(err),
    };
  }
});

resolver.define('listProjects', async (): Promise<ResultEnvelope<ProjectSummary[]>> => {
  try {
    const projects = await fetchAccessibleProjects();
    return okEnvelope(projects);
  } catch (err) {
    return failEnvelope(toErrorPayload(err));
  }
});

resolver.define(
  'getProjectVersions',
  async ({ payload }): Promise<ResultEnvelope<NormalizedVersion[]>> => {
    const parsed = GetProjectVersionsInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid projectKey input.',
      });
    }

    try {
      const versions = await fetchProjectVersions(parsed.data.projectKey);
      return okEnvelope(versions);
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'getReleaseIssues',
  async ({ payload, context }): Promise<ResultEnvelope<ReleaseIssuesPayload>> => {
    const parsed = GetReleaseIssuesInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid release issues query input.',
      });
    }

    const ctx = (context ?? {}) as ForgeResolverContext;
    try {
      const data = await fetchReleaseIssues({
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        maxIssues: parsed.data.maxIssues,
        nextPageToken: parsed.data.nextPageToken,
        siteUrl: ctx.siteUrl ?? null,
      });
      return okEnvelope(data);
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'getIssueDetails',
  async ({ payload, context }): Promise<ResultEnvelope<NormalizedIssue>> => {
    const parsed = GetIssueDetailsInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid issueKey input.',
      });
    }

    const ctx = (context ?? {}) as ForgeResolverContext;
    try {
      const issue = await fetchIssueDetails(parsed.data.issueKey, ctx.siteUrl ?? null);
      return okEnvelope(issue);
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'analyzeRelease',
  async ({ payload, context }): Promise<ResultEnvelope<ReleaseAnalysisPayload>> => {
    const parsed = AnalyzeReleaseInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid analyzeRelease input.',
      });
    }

    const ctx = (context ?? {}) as ForgeResolverContext;
    try {
      const issuesPayload = await fetchReleaseIssues({
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        maxIssues: parsed.data.maxIssues ?? 100,
        siteUrl: ctx.siteUrl ?? null,
      });

      const dependencies = buildDependencyGraph(issuesPayload.issues);
      const risk = evaluateReleaseRisk({
        issues: issuesPayload.issues,
        dependencies,
        weights: parsed.data.weights,
        truncated: issuesPayload.truncated,
      });
      const analysis = await generateReleaseAnalysis({
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        issues: issuesPayload.issues,
        risk,
        dependencies,
        truncated: issuesPayload.truncated,
      });

      return okEnvelope({
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        jql: issuesPayload.jql,
        issues: issuesPayload.issues,
        totalFetched: issuesPayload.totalFetched,
        truncated: issuesPayload.truncated,
        risk,
        dependencies,
        analysis,
      });
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'askCopilot',
  async ({ payload, context }): Promise<ResultEnvelope<CopilotAnswerPayload>> => {
    const parsed = AskCopilotInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid Copilot question input.',
      });
    }

    const ctx = (context ?? {}) as ForgeResolverContext;
    try {
      const issuesPayload = await fetchReleaseIssues({
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        maxIssues: 100,
        siteUrl: ctx.siteUrl ?? null,
      });

      const dependencies = buildDependencyGraph(issuesPayload.issues);
      const risk = evaluateReleaseRisk({
        issues: issuesPayload.issues,
        dependencies,
        truncated: issuesPayload.truncated,
      });
      const answer = answerCopilotQuestion({
        question: parsed.data.question,
        issues: issuesPayload.issues,
        risk,
        dependencies,
      });

      return okEnvelope(answer);
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'getCreateIssueMetadata',
  async ({ payload }): Promise<ResultEnvelope<CreatableIssueType[]>> => {
    const parsed = GetCreateIssueMetadataInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid projectKey input.',
      });
    }

    try {
      const issueTypes = await fetchCreatableIssueTypes(parsed.data.projectKey);
      return okEnvelope(issueTypes);
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'createActionIssue',
  async ({ payload, context }): Promise<ResultEnvelope<CreatedActionRecord>> => {
    const parsed = CreateActionIssueInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message:
          parsed.error.issues[0]?.message ?? 'Invalid issue creation payload.',
      });
    }

    const ctx = (context ?? {}) as ForgeResolverContext;
    try {
      const created = await createJiraIssue({
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        summary: parsed.data.summary,
        description: parsed.data.description,
        issueTypeName: parsed.data.issueTypeName,
        priorityName: parsed.data.priorityName,
        labels: parsed.data.labels,
        evidenceKeys: parsed.data.evidenceKeys,
        siteUrl: ctx.siteUrl ?? null,
      });

      const record: CreatedActionRecord = {
        id: `act-${Date.now()}-${created.key}`,
        projectKey: parsed.data.projectKey,
        versionId: parsed.data.versionId ?? null,
        recommendationId: parsed.data.recommendationId,
        issueId: created.id,
        issueKey: created.key,
        summary: parsed.data.summary,
        issueTypeName: parsed.data.issueTypeName,
        priorityName: parsed.data.priorityName ?? 'Medium',
        evidenceKeys: parsed.data.evidenceKeys ?? [],
        browseUrl: created.browseUrl,
        createdByAccountId: ctx.accountId ?? null,
        createdAt: new Date().toISOString(),
      };

      try {
        await appendCreatedAction(record);
      } catch (storageErr) {
        // Keep Jira task creation successful even if Forge KVS audit logging fails.
        console.warn(
          'Failed to persist action audit record in Forge KVS:',
          storageErr instanceof Error ? storageErr.message : storageErr,
        );
      }
      return okEnvelope(record);
    } catch (err) {
      return failEnvelope(toErrorPayload(err));
    }
  },
);

resolver.define(
  'listCreatedActions',
  async ({ payload }): Promise<ResultEnvelope<CreatedActionRecord[]>> => {
    const parsed = ListCreatedActionsInputSchema.safeParse(payload);
    if (!parsed.success) {
      return failEnvelope({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid projectKey input.',
      });
    }

    const result = await getCreatedActionsForProject(parsed.data.projectKey);
    if (!result.ok) {
      return failEnvelope({
        code: 'UPSTREAM_ERROR',
        message:
          result.errorMessage ??
          'Unable to retrieve previously created actions from Forge storage.',
      });
    }
    return okEnvelope(result.data);
  },
);

resolver.define(
  'getTeamworkOwnershipSample',
  async ({ context }): Promise<TeamworkOwnershipDiagnosticResponse> => {
    const ctx = (context ?? {}) as ForgeResolverContext;
    // Deliberately ignores frontend payload; derives user ARI solely from context.accountId.
    return runTeamworkOwnershipDiagnostic({ accountId: ctx.accountId });
  },
);

export const handler = resolver.getDefinitions();

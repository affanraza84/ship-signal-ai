import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { z } from 'zod';
import type { ApiErrorPayload, BootstrapResponse, ProjectSummary } from './types/contracts';

const APP_VERSION = '0.1.0';

const ProjectKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z][A-Za-z0-9_]*$/, 'Invalid Jira project key format');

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

interface JiraProjectApiResponse {
  id: string;
  key: string;
  name: string;
  projectTypeKey: string;
  style?: string;
}

function mapJiraStatusToError(status: number, fallbackMessage: string): ApiErrorPayload {
  if (status === 401) {
    return {
      code: 'UNAUTHORIZED',
      message: 'Authentication with Jira Cloud failed. Reload the app or verify installation.',
      status,
    };
  }
  if (status === 403) {
    return {
      code: 'FORBIDDEN',
      message: 'You do not have permission to view this Jira project.',
      status,
    };
  }
  if (status === 404) {
    return {
      code: 'NOT_FOUND',
      message: 'The requested Jira project could not be found.',
      status,
    };
  }
  if (status === 429) {
    return {
      code: 'RATE_LIMITED',
      message: 'Jira API rate limit reached. Please retry in a few moments.',
      status,
    };
  }
  return {
    code: 'UPSTREAM_ERROR',
    message: fallbackMessage,
    status,
  };
}

async function fetchProjectSummary(
  projectKey: string,
): Promise<{ project: ProjectSummary | null; error?: ApiErrorPayload }> {
  const response = await api.asUser().requestJira(route`/rest/api/3/project/${projectKey}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    return {
      project: null,
      error: mapJiraStatusToError(
        response.status,
        `Jira REST API returned HTTP ${response.status} while loading project ${projectKey}.`,
      ),
    };
  }

  const data = (await response.json()) as JiraProjectApiResponse;
  return {
    project: {
      id: data.id,
      key: data.key,
      name: data.name,
      projectTypeKey: data.projectTypeKey,
      style: data.style,
    },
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
        message: parsedKey.error.issues[0]?.message ?? 'Invalid Jira project key received from context.',
      },
    };
  }

  try {
    const result = await fetchProjectSummary(parsedKey.data);
    return {
      ok: !result.error,
      checkedAt,
      runtime: 'forge-resolver',
      appVersion: APP_VERSION,
      project: result.project,
      context: baseContext,
      error: result.error,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unexpected error communicating with Jira Cloud.';
    return {
      ok: false,
      checkedAt,
      runtime: 'forge-resolver',
      appVersion: APP_VERSION,
      project: null,
      context: baseContext,
      error: {
        code: 'UPSTREAM_ERROR',
        message,
      },
    };
  }
});

export const handler = resolver.getDefinitions();

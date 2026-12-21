import {
  AtlassianUserAriSchema,
  getIssueOwnershipContext,
  type TeamworkContextItem,
  type TeamworkPageInfo,
} from './teamworkContext';
import type { TeamworkExecutor, TeamworkGraphError, TeamworkStatus } from './teamworkGraph';

export interface TeamworkQueryDiagnosticResult {
  status: TeamworkStatus;
  items: TeamworkContextItem[];
  pageInfo: TeamworkPageInfo | null;
  partial: boolean;
  errors: TeamworkGraphError[];
}

export interface TeamworkOwnershipDiagnosticResponse {
  assigned: TeamworkQueryDiagnosticResult;
  content: TeamworkQueryDiagnosticResult;
  diagnostic: {
    timestamp: string;
    executionStatus: 'ok' | 'partial' | 'failed' | 'invalid_context';
    errorSummary: string | null;
  };
}

export interface TeamworkDiagnosticDeps {
  ownershipFetcher?: typeof getIssueOwnershipContext;
  executor?: TeamworkExecutor;
  now?: () => Date;
}

function emptyFailure(
  status: TeamworkStatus,
  code: TeamworkGraphError['code'],
  message: string,
): TeamworkQueryDiagnosticResult {
  return {
    status,
    items: [],
    pageInfo: null,
    partial: false,
    errors: [{ code, message }],
  };
}

function isQueryOk(res: TeamworkQueryDiagnosticResult): boolean {
  return res.status === 'verified' || res.status === 'empty' || res.status === 'partial';
}

function summarizeErrors(
  assigned: TeamworkQueryDiagnosticResult,
  content: TeamworkQueryDiagnosticResult,
): string | null {
  const parts: string[] = [];
  if (assigned.errors.length > 0) {
    parts.push(`assigned: ${assigned.errors[0]!.code}`);
  }
  if (content.errors.length > 0) {
    parts.push(`content: ${content.errors[0]!.code}`);
  }
  return parts.length > 0 ? parts.join('; ') : null;
}

export function buildCallerUserAri(accountId: unknown): string | null {
  if (typeof accountId !== 'string') return null;
  const trimmed = accountId.trim();
  if (!trimmed) return null;
  const candidate = `ari:cloud:identity::user/${trimmed}`;
  const parsed = AtlassianUserAriSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

/**
 * Minimal, read-only diagnostic runner that derives the caller's Atlassian user ARI
 * strictly from Forge's authenticated `context.accountId` and executes both curated
 * Teamwork Graph queries independently. Ignores any caller-supplied payload.
 */
export async function runTeamworkOwnershipDiagnostic(
  context: { accountId?: unknown } | undefined,
  deps: TeamworkDiagnosticDeps = {},
): Promise<TeamworkOwnershipDiagnosticResponse> {
  const timestamp = (deps.now ? deps.now() : new Date()).toISOString();
  const userAri = buildCallerUserAri(context?.accountId);

  if (!userAri) {
    const invalid = emptyFailure(
      'invalid_input',
      'INVALID_INPUT',
      'Authenticated Forge context did not provide a valid Atlassian accountId.',
    );
    return {
      assigned: invalid,
      content: invalid,
      diagnostic: {
        timestamp,
        executionStatus: 'invalid_context',
        errorSummary: 'Missing or invalid authenticated accountId.',
      },
    };
  }

  const fetcher = deps.ownershipFetcher ?? getIssueOwnershipContext;

  const [assignedSettled, contentSettled] = await Promise.allSettled([
    fetcher({
      userId: userAri,
      mode: 'assigned',
      first: 10,
      executor: deps.executor,
    }),
    fetcher({
      userId: userAri,
      mode: 'content',
      first: 10,
      executor: deps.executor,
    }),
  ]);

  const assigned: TeamworkQueryDiagnosticResult =
    assignedSettled.status === 'fulfilled'
      ? {
          status: assignedSettled.value.status,
          items: assignedSettled.value.items,
          pageInfo: assignedSettled.value.pageInfo,
          partial: assignedSettled.value.partial,
          errors: assignedSettled.value.errors,
        }
      : emptyFailure(
          'error',
          'UPSTREAM_ERROR',
          assignedSettled.reason instanceof Error
            ? assignedSettled.reason.message
            : 'Assigned work items diagnostic query threw an unexpected error.',
        );

  const content: TeamworkQueryDiagnosticResult =
    contentSettled.status === 'fulfilled'
      ? {
          status: contentSettled.value.status,
          items: contentSettled.value.items,
          pageInfo: contentSettled.value.pageInfo,
          partial: contentSettled.value.partial,
          errors: contentSettled.value.errors,
        }
      : emptyFailure(
          'error',
          'UPSTREAM_ERROR',
          contentSettled.reason instanceof Error
            ? contentSettled.reason.message
            : 'User content diagnostic query threw an unexpected error.',
        );

  const assignedOk = isQueryOk(assigned);
  const contentOk = isQueryOk(content);
  const hasPartial = assigned.partial || content.partial;

  const executionStatus: TeamworkOwnershipDiagnosticResponse['diagnostic']['executionStatus'] =
    assignedOk && contentOk && !hasPartial
      ? 'ok'
      : assignedOk || contentOk
        ? 'partial'
        : 'failed';

  return {
    assigned,
    content,
    diagnostic: {
      timestamp,
      executionStatus,
      errorSummary: summarizeErrors(assigned, content),
    },
  };
}

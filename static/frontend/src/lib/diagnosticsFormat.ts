import type {
  TeamworkDiagnosticQueryResult,
  TeamworkOwnershipDiagnosticResponse,
  TeamworkStatus,
} from './types';

export interface DiagnosticsEnv {
  VITE_ENABLE_TWG_DIAGNOSTICS?: string;
  VITE_DEPLOY_ENV?: string;
}

/**
 * Disabled by default. Hard-blocked when VITE_DEPLOY_ENV === 'production'.
 */
export function evaluateDiagnosticsFlag(env: DiagnosticsEnv): boolean {
  if (env.VITE_DEPLOY_ENV === 'production') {
    return false;
  }
  return env.VITE_ENABLE_TWG_DIAGNOSTICS === 'true';
}

export function getTeamworkStatusLabel(status: TeamworkStatus): string {
  switch (status) {
    case 'verified':
      return 'Successful response';
    case 'empty':
      return 'Empty response';
    case 'partial':
      return 'Partial response';
    case 'forbidden':
      return 'Forbidden response';
    case 'not_configured':
      return 'Unconfigured query';
    case 'invalid_input':
      return 'Invalid input';
    case 'error':
      return 'API failure';
  }
}

export function isValidDiagnosticResponse(
  value: unknown,
): value is TeamworkOwnershipDiagnosticResponse {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  const isValidResult = (part: unknown): boolean => {
    if (!part || typeof part !== 'object') return false;
    const p = part as Record<string, unknown>;
    return (
      typeof p.status === 'string' &&
      Array.isArray(p.items) &&
      typeof p.partial === 'boolean' &&
      Array.isArray(p.errors)
    );
  };
  return (
    isValidResult(record.assigned) &&
    isValidResult(record.content) &&
    typeof record.diagnostic === 'object' &&
    record.diagnostic !== null
  );
}

export function formatSafeErrorSummary(result: TeamworkDiagnosticQueryResult): string | null {
  if (result.errors.length === 0) return null;
  const first = result.errors[0];
  if (!first) return null;
  return `${first.code}: ${first.message}`;
}

export interface ApiErrorPayload {
  code: 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'RATE_LIMITED' | 'UPSTREAM_ERROR';
  message: string;
  status?: number;
}

export interface ProjectSummary {
  id: string;
  key: string;
  name: string;
  projectTypeKey: string;
  style?: string;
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

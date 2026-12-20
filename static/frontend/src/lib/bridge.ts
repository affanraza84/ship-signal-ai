import { invoke, view } from '@forge/bridge';
import type { BootstrapResponse, BridgeProjectContext } from './types';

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

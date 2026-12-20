import { kvs } from '@forge/kvs';
import type { CreatedActionRecord } from '../types/contracts';

const MAX_RECORDS_PER_PROJECT = 50;

function storageKeyForProject(projectKey: string): string {
  return `shipsignal:actions:${projectKey.toUpperCase()}`;
}

export async function getCreatedActionsForProject(
  projectKey: string,
): Promise<CreatedActionRecord[]> {
  try {
    const existing = await kvs.get<CreatedActionRecord[]>(storageKeyForProject(projectKey));
    return Array.isArray(existing) ? existing : [];
  } catch {
    return [];
  }
}

export async function appendCreatedAction(
  record: CreatedActionRecord,
): Promise<CreatedActionRecord[]> {
  const current = await getCreatedActionsForProject(record.projectKey);
  const next = [record, ...current].slice(0, MAX_RECORDS_PER_PROJECT);
  await kvs.set(storageKeyForProject(record.projectKey), next);
  return next;
}

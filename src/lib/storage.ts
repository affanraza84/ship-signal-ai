import { kvs } from '@forge/kvs';
import type { CreatedActionRecord } from '../types/contracts';

const MAX_RECORDS_PER_PROJECT = 50;

export interface ActionKvsClient {
  get: <T>(key: string) => Promise<T | undefined>;
  set: (key: string, value: unknown) => Promise<void>;
}

export interface StorageReadResult<T> {
  ok: boolean;
  data: T;
  errorMessage?: string;
}

function storageKeyForProject(projectKey: string): string {
  return `shipsignal:actions:${projectKey.toUpperCase()}`;
}

export async function getCreatedActionsForProject(
  projectKey: string,
  store: ActionKvsClient = kvs,
): Promise<StorageReadResult<CreatedActionRecord[]>> {
  try {
    const existing = await store.get<CreatedActionRecord[]>(
      storageKeyForProject(projectKey),
    );
    if (existing === undefined || existing === null) {
      return { ok: true, data: [] };
    }
    if (!Array.isArray(existing)) {
      return {
        ok: false,
        data: [],
        errorMessage: 'Stored audit history format is invalid and could not be read.',
      };
    }
    return { ok: true, data: existing };
  } catch (err) {
    return {
      ok: false,
      data: [],
      errorMessage:
        err instanceof Error && err.message.trim().length > 0
          ? `Unable to retrieve action audit history from Forge storage: ${err.message}`
          : 'Unable to retrieve action audit history from Forge storage.',
    };
  }
}

export async function appendCreatedAction(
  record: CreatedActionRecord,
  store: ActionKvsClient = kvs,
): Promise<CreatedActionRecord[]> {
  const existingResult = await getCreatedActionsForProject(record.projectKey, store);
  if (!existingResult.ok) {
    throw new Error(
      existingResult.errorMessage ??
        'Refusing to overwrite action audit history after storage read failure.',
    );
  }
  const next = [record, ...existingResult.data].slice(0, MAX_RECORDS_PER_PROJECT);
  await store.set(storageKeyForProject(record.projectKey), next);
  return next;
}

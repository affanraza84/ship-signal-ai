import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  appendCreatedAction,
  getCreatedActionsForProject,
  type ActionKvsClient,
} from '../src/lib/storage';
import type { CreatedActionRecord } from '../src/types/contracts';

function makeRecord(overrides?: Partial<CreatedActionRecord>): CreatedActionRecord {
  return {
    id: 'act-1',
    projectKey: 'PAY',
    versionId: '100',
    recommendationId: 'rec-1',
    issueId: '10001',
    issueKey: 'PAY-42',
    summary: 'Escalate blocker',
    issueTypeName: 'Task',
    priorityName: 'Highest',
    evidenceKeys: ['PAY-1'],
    browseUrl: 'https://example.atlassian.net/browse/PAY-42',
    createdByAccountId: 'acc-1',
    createdAt: '2026-12-21T00:00:00.000Z',
    ...overrides,
  };
}

describe('Forge KVS Action Audit Storage', () => {
  it('returns ok=true with persisted records on successful retrieval', async () => {
    const sample = [makeRecord()];
    const store: ActionKvsClient = {
      get: async <T>() => sample as unknown as T,
      set: async () => undefined,
    };

    const result = await getCreatedActionsForProject('PAY', store);
    assert.equal(result.ok, true);
    assert.equal(result.data.length, 1);
    assert.equal(result.data[0]?.issueKey, 'PAY-42');
    assert.equal(result.errorMessage, undefined);
  });

  it('distinguishes empty successful results (undefined and []) from failures', async () => {
    const undefinedStore: ActionKvsClient = {
      get: async () => undefined,
      set: async () => undefined,
    };
    const emptyArrStore: ActionKvsClient = {
      get: async <T>() => [] as unknown as T,
      set: async () => undefined,
    };

    const r1 = await getCreatedActionsForProject('EMPTY', undefinedStore);
    const r2 = await getCreatedActionsForProject('EMPTY', emptyArrStore);

    assert.equal(r1.ok, true);
    assert.deepEqual(r1.data, []);
    assert.equal(r2.ok, true);
    assert.deepEqual(r2.data, []);
  });

  it('returns ok=false with structured errorMessage when KVS retrieval throws', async () => {
    const failingStore: ActionKvsClient = {
      get: async () => {
        throw new Error('KVS timeout');
      },
      set: async () => undefined,
    };

    const result = await getCreatedActionsForProject('PAY', failingStore);
    assert.equal(result.ok, false);
    assert.deepEqual(result.data, []);
    assert.ok(result.errorMessage?.includes('KVS timeout'));
  });

  it('refuses to overwrite audit history when reading existing records fails', async () => {
    let setCalled = false;
    const failingReadStore: ActionKvsClient = {
      get: async () => {
        throw new Error('Transient read failure');
      },
      set: async () => {
        setCalled = true;
      },
    };

    await assert.rejects(
      () => appendCreatedAction(makeRecord(), failingReadStore),
      /Transient read failure/,
    );
    assert.equal(setCalled, false);
  });
});

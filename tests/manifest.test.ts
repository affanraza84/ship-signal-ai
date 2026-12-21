import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const yaml = require('js-yaml') as { load: (content: string) => Record<string, unknown> };

interface ManifestAction {
  key: string;
  name: string;
  description: string;
  actionVerb: string;
  function: string;
  inputs?: Record<string, unknown>;
}

interface ManifestFunction {
  key: string;
  handler: string;
}

interface ManifestRovoAgent {
  key: string;
  name: string;
  actions: string[];
}

interface ManifestRovoMcp {
  key: string;
  name: string;
  tools: string[];
}

interface ParsedManifest {
  modules: {
    'jira:projectPage'?: Array<{ key: string }>;
    'rovo:agent'?: ManifestRovoAgent[];
    'rovo:mcp'?: ManifestRovoMcp[];
    action?: ManifestAction[];
    function?: ManifestFunction[];
  };
  app: {
    id: string;
    runtime: { name: string };
    rovo?: {
      tag: string;
      description: string;
      keywords: string[];
    };
  };
  permissions: {
    scopes: string[];
  };
}

const EXPECTED_ACTION_KEYS = [
  'get-release-readiness',
  'get-project-risks',
  'get-release-dependencies',
  'get-release-recommendations',
];

function loadManifest(): ParsedManifest {
  const manifestPath = path.resolve(process.cwd(), 'manifest.yml');
  const raw = fs.readFileSync(manifestPath, 'utf8');
  return yaml.load(raw) as unknown as ParsedManifest;
}

describe('Forge Manifest — Rovo Agent & MCP Structure', () => {
  const manifest = loadManifest();

  it('preserves existing App ID, runtime, project page, and scopes', () => {
    assert.equal(
      manifest.app.id,
      'ari:cloud:ecosystem::app/6d7cc5cd-d83c-49e4-ac09-bc8c1f09c725',
    );
    assert.equal(manifest.app.runtime.name, 'nodejs24.x');
    assert.equal(manifest.modules['jira:projectPage']?.length, 1);
    assert.deepEqual(manifest.permissions.scopes, [
      'read:jira-work',
      'write:jira-work',
      'storage:app',
      'read:graph:user:atlassian',
      'read:graph:issue:jira',
    ]);
    assert.ok(
      !manifest.permissions.scopes.includes('read:graph:page:confluence'),
      'read:graph:page:confluence must not be added in this phase',
    );
  });

  it('defines exactly one rovo:mcp module within official limits', () => {
    const mcps = manifest.modules['rovo:mcp'] ?? [];
    assert.equal(mcps.length, 1);
    const mcp = mcps[0]!;
    assert.equal(mcp.key, 'shipsignal-mcp');
    assert.ok(mcp.name.length <= 30, `MCP name exceeds 30 chars: ${mcp.name.length}`);
    assert.ok(mcp.tools.length <= 50, `MCP tools exceed 50: ${mcp.tools.length}`);
    assert.deepEqual(mcp.tools, EXPECTED_ACTION_KEYS);
  });

  it('defines valid, unique action keys and function references', () => {
    const actions = manifest.modules.action ?? [];
    const functions = manifest.modules.function ?? [];

    const actionKeys = actions.map((a) => a.key);
    assert.equal(new Set(actionKeys).size, actionKeys.length, 'Duplicate action keys found');

    const fnKeys = functions.map((f) => f.key);
    assert.equal(new Set(fnKeys).size, fnKeys.length, 'Duplicate function keys found');

    for (const fnKey of fnKeys) {
      assert.ok(fnKey.length <= 23, `Function key exceeds 23 chars: ${fnKey}`);
    }

    const actionKeySet = new Set(actionKeys);
    const fnKeySet = new Set(fnKeys);

    const mcpTools = manifest.modules['rovo:mcp']?.[0]?.tools ?? [];
    for (const toolKey of mcpTools) {
      assert.ok(actionKeySet.has(toolKey), `MCP tool references missing action: ${toolKey}`);
    }

    for (const action of actions) {
      assert.ok(fnKeySet.has(action.function), `Action ${action.key} references missing function: ${action.function}`);
      assert.equal(action.actionVerb, 'GET', `Action ${action.key} must remain read-only (GET)`);
    }
  });

  it('keeps exactly one rovo:agent sharing the exact same four action keys', () => {
    const agents = manifest.modules['rovo:agent'] ?? [];
    assert.equal(agents.length, 1);
    assert.equal(agents[0]?.key, 'shipsignal-release-analyst');
    assert.deepEqual(agents[0]?.actions, EXPECTED_ACTION_KEYS);
  });

  it('meets official app.rovo discovery metadata limits', () => {
    const rovo = manifest.app.rovo;
    assert.ok(rovo, 'app.rovo metadata block is missing');
    assert.ok(rovo.tag.length > 0 && rovo.tag.length <= 8, `tag exceeds 8 chars: ${rovo.tag}`);
    assert.ok(
      rovo.description.length > 0 && rovo.description.length <= 100,
      `description exceeds 100 chars: ${rovo.description.length}`,
    );
    const combinedKeywordsLength = rovo.keywords.join('').length;
    assert.ok(
      combinedKeywordsLength <= 50,
      `Combined keywords length exceeds 50 chars: ${combinedKeywordsLength}`,
    );
  });
});

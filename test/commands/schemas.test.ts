import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { globalConfigDir } from '../helpers/global-folders.js';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { runCLI, type RunCLIResult } from '../helpers/run-cli.js';
import { createOpenSpecRoot } from '../helpers/openspec-fixtures.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';
import { getConfigFile, getProjectSchemasDir, getToolDir } from '../helpers/layout.js';

interface SchemaOutput {
  name: string;
  description: string;
  artifacts: string[];
  source: 'project' | 'user' | 'package';
}

interface FailureOutput {
  schemas: unknown[];
  root: null;
  status: Array<{ code: string; message: string; fix?: string }>;
}

const SCHEMAS_MATRIX_TIMEOUT_MS = 30_000;

describe('openspec schemas root selection', () => {
  let tempDir: string;
  let env: NodeJS.ProcessEnv;
  let localRoot: string;
  let scratch: string;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(
      fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-schemas-root-'))
    );
    env = isolatedEnv('selected');

    // A native path containing spaces catches shell-composition and separator assumptions.
    localRoot = path.join(tempDir, 'local project');
    createOpenSpecRoot(localRoot);
    writeProjectSchema(localRoot, 'local-only', 'Local-only workflow');

    scratch = path.join(tempDir, 'scratch');
    fs.mkdirSync(scratch, { recursive: true });
  });

  afterEach(() => {
    cleanupTempPath(tempDir);
  });

  function isolatedEnv(name: string): NodeJS.ProcessEnv {
    return {
      XDG_DATA_HOME: path.join(tempDir, `${name}-data`),
      XDG_CONFIG_HOME: path.join(tempDir, `${name}-config`),
      SPECAGILE_INTERACTIVE: '0',
      SPECAGILE_TELEMETRY: '0',
    };
  }

  function writeProjectSchema(root: string, name: string, description: string): void {
    const schemaDir = path.join(getProjectSchemasDir(root), name);
    fs.mkdirSync(schemaDir, { recursive: true });
    fs.writeFileSync(
      path.join(schemaDir, 'schema.yaml'),
      `name: ${name}\n` +
        'version: 1\n' +
        `description: ${description}\n` +
        'artifacts:\n' +
        '  - id: proposal\n' +
        '    generates: proposal.md\n' +
        '    description: Proposal\n' +
        '    template: proposal.md\n'
    );
    fs.writeFileSync(path.join(schemaDir, 'proposal.md'), '# Proposal\n');
  }

  function parseSchemas(result: RunCLIResult): SchemaOutput[] {
    const parsed: unknown = JSON.parse(result.stdout);
    expect(Array.isArray(parsed)).toBe(true);
    return parsed as SchemaOutput[];
  }

  function parseFailure(result: RunCLIResult): FailureOutput {
    const parsed = JSON.parse(result.stdout) as FailureOutput;
    expect(Object.keys(parsed).sort()).toEqual(['root', 'schemas', 'status']);
    expect(parsed.schemas).toEqual([]);
    expect(parsed.root).toBeNull();
    expect(parsed.status).toHaveLength(1);
    return parsed;
  }

  function schemaNames(schemas: SchemaOutput[]): string[] {
    return schemas.map((schema) => schema.name);
  }

  function setDefaultStore(id: string): void {
    const configDir = globalConfigDir(env.XDG_CONFIG_HOME as string);
    fs.mkdirSync(configDir, { recursive: true });
    fs.writeFileSync(
      path.join(configDir, 'config.json'),
      `${JSON.stringify({ defaultStore: id })}\n`
    );
  }

  it('lists the schemas of the project from a subfolder, in both output shapes', async () => {
    const nested = path.join(localRoot, 'services', 'api');
    fs.mkdirSync(nested, { recursive: true });

    const json = await runCLI(['schemas', '--json'], { cwd: nested, env });
    expect(json.exitCode).toBe(0);
    expect(json.stderr).toBe('');
    expect(parseSchemas(json)).toContainEqual({
      name: 'local-only',
      description: 'Local-only workflow',
      artifacts: ['proposal'],
      source: 'project',
    });

    const human = await runCLI(['schemas'], { cwd: nested, env });
    expect(human.exitCode).toBe(0);
    expect(human.stdout).toContain('Available schemas:');
    expect(human.stdout).toContain('local-only');
  }, SCHEMAS_MATRIX_TIMEOUT_MS);

  it.each([['--store', 'team-context'], ['--store-path', 'team-context']])(
    'rejects %s through the standard machine-readable diagnostic',
    async (...option) => {
      const result = await runCLI(['schemas', '--json', ...option], { cwd: localRoot, env });

      expect(result.exitCode).toBe(1);
      expect(parseFailure(result).status[0].code).toBe('stores_not_supported');
    }
  );

  it('fails without a root while defaultStore is saved, and ignores it with one', async () => {
    setDefaultStore('team-context');

    const rootless = await runCLI(['schemas', '--json'], { cwd: scratch, env });
    expect(rootless.exitCode).toBe(1);
    expect(parseFailure(rootless).status[0].fix).toContain('specagile config unset defaultStore');

    const nearest = await runCLI(['schemas', '--json'], { cwd: localRoot, env });
    expect(nearest.exitCode).toBe(0);
    expect(schemaNames(parseSchemas(nearest))).toContain('local-only');
  }, SCHEMAS_MATRIX_TIMEOUT_MS);

  it('keeps rootless schema listing compatible', async () => {
    const rootlessEnv = isolatedEnv('rootless');
    const rootlessDir = path.join(tempDir, 'rootless-project');
    fs.mkdirSync(rootlessDir, { recursive: true });

    const result = await runCLI(['schemas', '--json'], { cwd: rootlessDir, env: rootlessEnv });

    expect(result.exitCode).toBe(0);
    expect(schemaNames(parseSchemas(result))).toContain('spec-driven');
  });

});

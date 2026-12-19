import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { runCLI, type RunCLIResult } from '../helpers/run-cli.js';
import { createOpenSpecRoot } from '../helpers/openspec-fixtures.js';
import { snapshotDirectory as snapshot } from '../helpers/fs-snapshot.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';

// SpecAgile has no stores: context reports the one root the commands use
// (specs/fork-planning-root/spec.md).
describe('specagile context', () => {
  let tempDir: string;
  let env: NodeJS.ProcessEnv;
  let project: string;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'specagile-context-')));
    env = {
      XDG_DATA_HOME: path.join(tempDir, 'data'),
      XDG_CONFIG_HOME: path.join(tempDir, 'config'),
      SPECAGILE_INTERACTIVE: '0',
      SPECAGILE_TELEMETRY: '0',
    };
    project = path.join(tempDir, 'shop');
    createOpenSpecRoot(project);
  });

  afterEach(() => {
    cleanupTempPath(tempDir);
  });

  const parseJson = (result: RunCLIResult): any => JSON.parse(result.stdout);

  it('gives an agent the root, with its path, source and role, and nothing about stores', async () => {
    const result = await runCLI(['context', '--json'], { cwd: project, env });

    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stderr).toBe('');
    expect(parseJson(result)).toEqual({
      root: { path: project, source: 'nearest', role: 'openspec_root' },
      status: [],
    });
  });

  it('gives the same root from a subfolder', async () => {
    const nested = path.join(project, 'services', 'api');
    fs.mkdirSync(nested, { recursive: true });

    const result = await runCLI(['context', '--json'], { cwd: nested, env });

    expect(result.exitCode, result.stderr).toBe(0);
    expect(parseJson(result).root.path).toBe(project);
  });

  it('names the root for a person', async () => {
    const result = await runCLI(['context'], { cwd: project, env });

    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stdout).toContain('Working context for shop');
    expect(result.stdout).toContain(`  ${project}`);
    expect(result.stdout).not.toMatch(/\bstores?\b|references?/i);
  });

  it('reports initialization guidance without creating anything in a fresh directory (#1651)', async () => {
    const fresh = path.join(tempDir, 'fresh');
    fs.mkdirSync(fresh);

    const result = await runCLI(['context', '--json'], { cwd: fresh, env });

    expect(result.exitCode).toBe(1);
    const json = parseJson(result);
    expect(json.root).toBeNull();
    expect(json).not.toHaveProperty('members');
    expect(json.status).toHaveLength(1);
    expect(json.status[0]).toMatchObject({ code: 'no_openspec_root' });
    expect(json.status[0].fix).toContain('specagile init');
    expect(fs.readdirSync(fresh)).toEqual([]);
  });

  it('writes nothing', async () => {
    const before = snapshot(project);

    expect((await runCLI(['context', '--json'], { cwd: project, env })).exitCode).toBe(0);
    expect((await runCLI(['context'], { cwd: project, env })).exitCode).toBe(0);

    expect(snapshot(project)).toEqual(before);
    expect(fs.existsSync(path.join(tempDir, 'data'))).toBe(false);
  });

  it.each([['--code-workspace', 'shop.code-workspace'], ['--force']])(
    'no longer has %s: worksets open several folders together',
    async (...args) => {
      const result = await runCLI(['context', ...args], { cwd: project, env });

      expect(result.exitCode).not.toBe(0);
      expect(result.stderr).toContain(`unknown option '${args[0]}'`);
      expect(fs.existsSync(path.join(project, 'shop.code-workspace'))).toBe(false);
    }
  );
});

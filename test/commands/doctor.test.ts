import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { runCLI, type RunCLIResult } from '../helpers/run-cli.js';
import { createOpenSpecRoot } from '../helpers/openspec-fixtures.js';
import { snapshotDirectory as snapshot } from '../helpers/fs-snapshot.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';
import { getChangesDir, getConfigFile } from '../helpers/layout.js';

// SpecAgile has no stores: doctor reports the health of one root, and the keys
// of its config that no longer do anything (specs/fork-planning-root/spec.md).
describe('specagile doctor', () => {
  let tempDir: string;
  let env: NodeJS.ProcessEnv;
  let project: string;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'specagile-doctor-')));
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

  it('reports a healthy root, with nothing about stores or references', async () => {
    const result = await runCLI(['doctor', '--json'], { cwd: project, env });

    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stderr).toBe('');
    expect(parseJson(result)).toEqual({
      root: { path: project, source: 'nearest', healthy: true, status: [] },
      status: [],
    });

    const human = await runCLI(['doctor'], { cwd: project, env });
    expect(human.exitCode, human.stderr).toBe(0);
    expect(human.stdout).toContain(`  Location: ${project}`);
    expect(human.stdout).toContain('  OpenSpec root: ok');
    expect(human.stdout).not.toMatch(/\bstores?\b|references/i);
  });

  it('marks a root whose changes/ is a file as unhealthy, and names it', async () => {
    fs.rmSync(getChangesDir(project), { recursive: true });
    fs.writeFileSync(getChangesDir(project), 'not a folder\n');

    const human = await runCLI(['doctor'], { cwd: project, env });
    expect(human.stdout).toContain('  OpenSpec root: unhealthy');
    expect(human.stdout).toContain('changes/ exists but is not a directory.');
    expect(human.stdout).not.toMatch(/\bstores?\b|references/i);

    const json = parseJson(await runCLI(['doctor', '--json'], { cwd: project, env }));
    expect(json.root.healthy).toBe(false);
    expect(json.root.status).toHaveLength(1);
    expect(json.root.status[0].code).toBe('openspec_changes_not_directory');
  });

  it('reports each key stores left in the config, with its fix, and exits with zero', async () => {
    fs.writeFileSync(getConfigFile(project), 'schema: spec-driven\nstore: team\nreferences: [team]\n');

    const result = await runCLI(['doctor', '--json'], { cwd: project, env });

    expect(result.exitCode, result.stderr).toBe(0);
    const { root, status } = parseJson(result);
    expect(root.healthy).toBe(true);
    expect(status).toEqual([
      expect.objectContaining({
        severity: 'warning',
        code: 'config_store_ignored',
        fix: `Remove store: from ${getConfigFile(project)}.`,
      }),
      expect.objectContaining({
        severity: 'warning',
        code: 'config_references_ignored',
        fix: `Remove references: from ${getConfigFile(project)}.`,
      }),
    ]);

    const human = await runCLI(['doctor'], { cwd: project, env });
    expect(human.exitCode).toBe(0);
    expect(human.stdout).toContain(`Fix: Remove store: from ${getConfigFile(project)}.`);
    expect(human.stdout).toContain(`Fix: Remove references: from ${getConfigFile(project)}.`);
  });

  it('fails with the null-shape payload without a root', async () => {
    const fresh = path.join(tempDir, 'fresh');
    fs.mkdirSync(fresh);

    const result = await runCLI(['doctor', '--json'], { cwd: fresh, env });

    expect(result.exitCode).toBe(1);
    const json = parseJson(result);
    expect(Object.keys(json).sort()).toEqual(['root', 'status']);
    expect(json.root).toBeNull();
    expect(json.status[0].code).toBe('no_openspec_root');
  });

  it('prints errors in human mode instead of stack traces', async () => {
    const fresh = path.join(tempDir, 'fresh');
    fs.mkdirSync(fresh);

    const result = await runCLI(['doctor'], { cwd: fresh, env });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Error: No OpenSpec root found');
    expect(result.stderr).toContain('Fix: Run specagile init');
    expect(result.stderr).not.toContain('    at ');
  });

  it('is read-only', async () => {
    const before = snapshot(project);

    expect((await runCLI(['doctor', '--json'], { cwd: project, env })).exitCode).toBe(0);
    expect((await runCLI(['doctor'], { cwd: project, env })).exitCode).toBe(0);

    expect(snapshot(project)).toEqual(before);
    expect(fs.existsSync(path.join(tempDir, 'data'))).toBe(false);
  });
});

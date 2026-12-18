import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { runCLI } from '../helpers/run-cli.js';
import { snapshotDirectory } from '../helpers/fs-snapshot.js';
import { createFormerLayout } from '../helpers/layout.js';

/**
 * `update --dry-run --json` is read by agents and OpenSpec Desktop through a
 * pipe, so stdout must hold exactly one JSON document - on success and on
 * failure - and the exit code must say which.
 */
describe('specagile update --dry-run --json over a pipe', () => {
  let tempRoot: string;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'openspec-update-dry-run-e2e-'));
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('prints one parseable failure document and exits 1', async () => {
    const missing = path.join(tempRoot, 'not-a-project');
    await fs.mkdir(missing);

    const result = await runCLI(['update', missing, '--dry-run', '--json'], { cwd: tempRoot });

    expect(result.exitCode).toBe(1);
    const document = JSON.parse(result.stdout);
    expect(document).toMatchObject({ changes: [], notes: [], failures: [], asks: false });
    expect(document.status).toEqual([
      expect.objectContaining({ severity: 'error', code: 'update_error' }),
    ]);
  });

  it('prints one parseable plan and exits 0, writing nothing', async () => {
    const project = path.join(tempRoot, 'project');
    await fs.mkdir(project);
    const env = { HOME: tempRoot, USERPROFILE: tempRoot, XDG_CONFIG_HOME: path.join(tempRoot, 'xdg') };
    const init = await runCLI(['init', '--tools', 'claude'], { cwd: project, env });
    expect(init.exitCode).toBe(0);
    const skill = path.join(project, '.agents', 'skills', 'sa-propose', 'SKILL.md');
    await fs.writeFile(skill, 'hand-edited\n');

    const result = await runCLI(['update', '--dry-run', '--json'], { cwd: project, env });

    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout).changes).toContainEqual({
      path: '.agents/skills/sa-propose/SKILL.md',
      action: 'update',
      tool: 'openspec',
    });
    expect(await fs.readFile(skill, 'utf-8')).toBe('hand-edited\n');
  });

  it('reports asks: true when an interactive update would prompt, and false with --force', async () => {
    const project = path.join(tempRoot, 'project');
    await fs.mkdir(project);
    const env = { HOME: tempRoot, USERPROFILE: tempRoot, XDG_CONFIG_HOME: path.join(tempRoot, 'xdg') };
    // Skills in the project with no recorded choice: update prompts for where to keep them.
    const init = await runCLI(['init', '--tools', 'claude'], { cwd: project, env });
    expect(init.exitCode).toBe(0);

    const plain = await runCLI(['update', '--dry-run', '--json'], { cwd: project, env });
    const forced = await runCLI(['update', '--dry-run', '--json', '--force'], { cwd: project, env });

    expect(plain.exitCode).toBe(0);
    expect(JSON.parse(plain.stdout).asks).toBe(true);
    expect(forced.exitCode).toBe(0);
    expect(JSON.parse(forced.stdout).asks).toBe(false);

    const explicit = await runCLI(['init', '--tools', 'claude', '--scope', 'project'], { cwd: project, env });
    expect(explicit.exitCode).toBe(0);
    expect(explicit.stdout).toContain('Commit specagile/config.yaml');
    const saved = await runCLI(['update', '--dry-run', '--json'], { cwd: project, env });
    expect(saved.exitCode).toBe(0);
    expect(JSON.parse(saved.stdout).asks).toBe(false);
  });

  it('refuses --json without --dry-run with exit 1 and nothing on stdout', async () => {
    const result = await runCLI(['update', '--json'], { cwd: tempRoot });

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('--json is only available with --dry-run.');
  });
});

// SpecAgile: a dry run on the former openspec/ layout (src/core/fork/layout-migration.ts).
describe('specagile update --dry-run on the former layout', () => {
  let tempRoot: string;
  let project: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'specagile-dry-run-layout-'));
    project = path.join(tempRoot, 'project');
    env = { HOME: tempRoot, USERPROFILE: tempRoot, XDG_CONFIG_HOME: path.join(tempRoot, 'xdg') };
    createFormerLayout(project, {
      'config.yaml': 'schema: spec-driven\n',
      'specs/auth/spec.md': '# auth\n',
      'changes/add-login/proposal.md': '# add-login\n',
    });
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('says it would move openspec/specs/ and openspec/changes/, and moves nothing', async () => {
    const before = snapshotDirectory(project);

    const result = await runCLI(['update', '--dry-run'], { cwd: project, env });

    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stdout).toContain('openspec/specs/ → specs/');
    expect(result.stdout).toContain('openspec/changes/ → changes/');
    expect(snapshotDirectory(project)).toEqual(before);
  });

  it('says the move would not happen, and why, when specs/ is taken', async () => {
    await fs.mkdir(path.join(project, 'specs'));
    await fs.writeFile(path.join(project, 'specs', 'login.test.ts'), 'test\n');
    const before = snapshotDirectory(project);

    const result = await runCLI(['update', '--dry-run'], { cwd: project, env });

    expect(result.stdout).toContain('Would fail: specagile');
    expect(result.stdout).toContain('specs/ already exists with content');
    expect(snapshotDirectory(project)).toEqual(before);
  });
});

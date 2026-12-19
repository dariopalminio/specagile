import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { envWithoutGitRepoLocation } from '../../src/core/fork/git-env.js';
import { createFormerStore, formerStoreContent, formerStoreFile, writeFormerRegistry } from '../helpers/former-store.js';
import { globalConfigFile, globalDataDir } from '../helpers/global-folders.js';
import {
  RELATIVE_CHANGES_DIR,
  RELATIVE_SPECS_DIR,
  RELATIVE_TOOL_DIR,
  getArchiveDir,
  getChangeDir,
  getChangesDir,
  getConfigFile,
  getSpecsDir,
  getToolDir,
} from '../helpers/layout.js';
import { isolatedGitEnv } from '../helpers/store-git.js';
import { runCLI, type RunCLIResult } from '../helpers/run-cli.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';

/**
 * Which planning a command uses: the current folder's or a parent's, and never
 * a store. One case per scenario of specs/fork-planning-root/spec.md, and the
 * cases of upstream's store tests (removed with the stores) that were about
 * root resolution and not about stores.
 */

const VALID_DELTA_SPEC = `## ADDED Requirements

### Requirement: Billing SHALL work
The system SHALL create bills.

#### Scenario: Creates bills
- **WHEN** a billing period ends
- **THEN** a bill is created
`;

const INVALID_DELTA_SPEC = `## ADDED Requirements

### Requirement: Billing SHALL work
The system SHALL create bills.
`;

// Targets a spec that does not exist: human mode warns about it, and JSON
// stdout must not carry the warning.
const REMOVED_ONLY_DELTA_SPEC = `## REMOVED Requirements

### Requirement: Old billing SHALL go away
`;

const MODIFIED_ONLY_DELTA_SPEC = `## MODIFIED Requirements

### Requirement: Billing SHALL work
The system SHALL create bills differently.

#### Scenario: Creates bills
- **WHEN** a billing period ends
- **THEN** a bill is created
`;

describe('the planning root of a command', { timeout: 60_000 }, () => {
  let tempDir: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'specagile-planning-root-')));
    env = {
      XDG_DATA_HOME: path.join(tempDir, 'data'),
      XDG_CONFIG_HOME: path.join(tempDir, 'config'),
      SPECAGILE_INTERACTIVE: '0',
      SPECAGILE_TELEMETRY: '0',
    };
  });

  afterEach(() => {
    cleanupTempPath(tempDir);
  });

  const cli = (cwd: string, ...args: string[]) => runCLI(args, { cwd, env });

  function dir(...segments: string[]): string {
    const target = path.join(tempDir, ...segments);
    fs.mkdirSync(target, { recursive: true });
    return target;
  }

  function gitInit(target: string): void {
    execFileSync('git', ['init', '-q'], {
      cwd: target,
      env: { ...envWithoutGitRepoLocation(), ...isolatedGitEnv(tempDir) },
    });
  }

  /** A project with its config, specs/ and changes/archive/. */
  function createProject(root: string, config = 'schema: spec-driven\n'): string {
    fs.mkdirSync(getSpecsDir(root), { recursive: true });
    fs.mkdirSync(getArchiveDir(root), { recursive: true });
    fs.mkdirSync(getToolDir(root), { recursive: true });
    fs.writeFileSync(getConfigFile(root), config);
    return root;
  }

  function createChange(
    root: string,
    name: string,
    options: { deltaSpec?: string | null; tasksDone?: boolean } = {}
  ): string {
    const changeDir = getChangeDir(root, name);
    fs.mkdirSync(changeDir, { recursive: true });
    fs.writeFileSync(
      path.join(changeDir, 'proposal.md'),
      '## Why\nBilling needs work.\n\n## What Changes\n- **billing:** Add billing\n'
    );
    fs.writeFileSync(
      path.join(changeDir, 'tasks.md'),
      options.tasksDone === false ? '- [ ] Task 1\n' : '- [x] Task 1\n'
    );
    if (options.deltaSpec !== null) {
      const specDir = path.join(changeDir, 'specs', 'billing');
      fs.mkdirSync(specDir, { recursive: true });
      fs.writeFileSync(path.join(specDir, 'spec.md'), options.deltaSpec ?? VALID_DELTA_SPEC);
    }
    return changeDir;
  }

  function parseJson(result: RunCLIResult): any {
    try {
      return JSON.parse(result.stdout);
    } catch (error) {
      throw new Error(
        `Could not parse JSON.\nCommand: ${result.command}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}\n${String(error)}`
      );
    }
  }

  const changeNames = (result: RunCLIResult): string[] =>
    parseJson(result).changes.map((change: { name: string }) => change.name);

  /** A repository with the planning, and `services/api`, a repository of its own inside it. */
  function metarepo(): { shop: string; api: string } {
    const shop = createProject(dir('shop'));
    gitInit(shop);
    createChange(shop, 'add-login');
    const api = dir('shop', 'services', 'api');
    gitInit(api);
    return { shop, api };
  }

  describe('in the current folder or a parent', () => {
    it('lists the changes of the repository that contains this one', async () => {
      const { api } = metarepo();
      const src = path.join(api, 'src');
      fs.mkdirSync(src);

      const result = await cli(src, 'list');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stdout).toContain('add-login');
    });

    it('creates a change in the planning of the repository that contains this one', async () => {
      const { shop, api } = metarepo();

      const result = await cli(api, 'new', 'change', 'add-logout');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(fs.existsSync(getChangeDir(shop, 'add-logout'))).toBe(true);
      expect(fs.readdirSync(api)).toEqual(['.git']);
    });

    it('uses the planning of the inner repository when it has its own', async () => {
      metarepo();
      const web = createProject(dir('shop', 'services', 'web'));
      gitInit(web);
      createChange(web, 'add-cart');

      const result = await cli(web, 'list', '--json');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(changeNames(result)).toEqual(['add-cart']);
    });

    it('reports the path of the outer repository, with the separator of the platform', async () => {
      const { shop, api } = metarepo();

      const result = await cli(api, 'list', '--json');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(parseJson(result).root).toEqual({ path: shop, source: 'nearest' });
    });

    it('finds no project in the same repository cloned on its own', async () => {
      const api = dir('elsewhere', 'api');
      gitInit(api);

      const result = await cli(api, 'list', '--json');

      expect(result.exitCode).toBe(1);
      const json = parseJson(result);
      expect(json.root).toBeNull();
      expect(json.status[0].code).toBe('no_openspec_root');
      expect(json.status[0].fix).toContain('specagile init');
      expect(result.stdout + result.stderr).not.toMatch(/\bstores?\b/i);
    });

    it('discovers and reads the capabilities of the root (#1689)', async () => {
      const { shop, api } = metarepo();
      const spec =
        '# Billing\n\n## Purpose\nBills from the root.\n\n## Requirements\n\n### Requirement: Billing\nThe system SHALL bill.\n\n#### Scenario: Bills\n- **WHEN** due\n- **THEN** billed\n';
      for (const capability of [['billing'], ['billing', 'invoices']]) {
        const specDir = path.join(getSpecsDir(shop), ...capability);
        fs.mkdirSync(specDir, { recursive: true });
        fs.writeFileSync(path.join(specDir, 'spec.md'), spec);
      }

      const inventory = parseJson(await cli(api, 'list', '--specs', '--json'));
      expect(inventory.specs).toEqual([
        { id: 'billing', requirementCount: 1 },
        { id: 'billing/invoices', requirementCount: 1 },
      ]);
      for (const { id } of inventory.specs) {
        const overview = parseJson(await cli(api, 'show', id, '--type', 'spec', '--json', '--no-scenarios'));
        expect(overview).toMatchObject({
          id,
          overview: 'Bills from the root.',
          requirements: [{ text: 'The system SHALL bill.', scenarios: [] }],
          root: inventory.root,
        });
        expect((await cli(api, 'show', id, '--type', 'spec')).stdout.trim()).toBe(spec.trim());
      }
    });

    it('ignores leftover workspace state', async () => {
      const repo = createProject(dir('workspace-repo'));
      fs.mkdirSync(path.join(repo, '.openspec-workspace'));
      fs.writeFileSync(
        path.join(repo, '.openspec-workspace', 'view.yaml'),
        'version: 1\nname: platform\ncontext: null\nlinks: {}\n'
      );
      createChange(repo, 'local-change');

      const json = parseJson(await cli(repo, 'status', '--change', 'local-change', '--json'));

      expect(json.schemaName).toBe('spec-driven');
      expect(json.root).toEqual({ path: repo, source: 'nearest' });
    });
  });

  describe('without a root', () => {
    it('reports an implicit root from status', async () => {
      const json = parseJson(await cli(dir('app'), 'status', '--json'));

      expect(json.changes).toEqual([]);
      expect(json.root.source).toBe('implicit');
    });

    it('says so when the first change creates the root in a folder that was not set up', async () => {
      const app = dir('app');

      const created = await cli(app, 'new', 'change', 'adopt-me');

      expect(created.exitCode, created.stderr).toBe(0);
      const output = created.stdout + created.stderr;
      expect(output).toContain('no OpenSpec root was found here');
      expect(output).toContain(`created at ${RELATIVE_SPECS_DIR}/, ${RELATIVE_CHANGES_DIR}/, ${RELATIVE_TOOL_DIR}/.`);
      expect(output).toContain('specagile init');
      expect(fs.existsSync(getChangeDir(app, 'adopt-me'))).toBe(true);

      const second = await cli(app, 'new', 'change', 'already-adopted');
      expect(second.exitCode, second.stderr).toBe(0);
      expect(second.stdout + second.stderr).not.toContain('no OpenSpec root was found here');
    });

    it('adopts the subfolder it runs from, not the one above', async () => {
      const app = dir('app');
      const nested = dir('app', 'services', 'billing');

      const created = await cli(nested, 'new', 'change', 'adopt-the-subdir');

      expect(created.exitCode, created.stderr).toBe(0);
      expect(fs.existsSync(getChangeDir(nested, 'adopt-the-subdir'))).toBe(true);
      expect(fs.existsSync(getToolDir(app))).toBe(false);
    });

    it('keeps that notice out of JSON output', async () => {
      const result = await cli(dir('app'), 'new', 'change', 'adopt-me-quietly', '--json');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stdout).not.toContain('no OpenSpec root was found here');
      expect(parseJson(result).root.source).toBe('implicit');
    });

    it('keeps list working for a project that only has project.md', async () => {
      const app = dir('app');
      fs.mkdirSync(getToolDir(app), { recursive: true });
      fs.writeFileSync(path.join(getToolDir(app), 'project.md'), '# Project\n');

      const result = await cli(app, 'list', '--json');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect(parseJson(result)).toMatchObject({ changes: [], root: { path: app, source: 'implicit' } });
    });

    it('rejects bulk validation and listing', async () => {
      const app = dir('app');
      for (const args of [['validate', '--all'], ['validate', '--changes'], ['validate', '--specs'], ['list'], ['list', '--specs']]) {
        const result = await cli(app, ...args);
        expect(result.exitCode, args.join(' ')).toBe(1);
        expect(result.stdout, args.join(' ')).toBe('');
        expect(result.stderr, args.join(' ')).toContain('Error: No OpenSpec root found from the current directory.');

        const asJson = await cli(app, ...args, '--json');
        expect(asJson.exitCode, args.join(' ')).toBe(1);
        expect(asJson.stderr, args.join(' ')).toBe('');
        const json = parseJson(asJson);
        if (args[0] === 'validate') expect(json).not.toHaveProperty('root');
        else expect(json.root).toBeNull();
        expect(json.status[0]).toMatchObject({ severity: 'error', code: 'no_openspec_root' });
      }
    });

    it('still validates one item by name', async () => {
      const result = await cli(dir('app'), 'validate', 'missing');

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Unknown item 'missing'.");
      expect(result.stderr).not.toContain('No OpenSpec root found');
    });

    it('accepts a root with no items', async () => {
      const app = createProject(dir('app'));

      const result = await cli(app, 'validate', '--all', '--json');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect(parseJson(result)).toMatchObject({
        items: [],
        summary: { totals: { items: 0, passed: 0, failed: 0 } },
        root: { path: app, source: 'nearest' },
      });
    });
  });

  describe('archive --json, which never asks', () => {
    let app: string;

    beforeEach(() => {
      app = createProject(dir('app'));
    });

    async function failure(...args: string[]): Promise<any> {
      const result = await cli(app, 'archive', ...args, '--json');
      expect(result.exitCode).toBe(1);
      expect(result.stdout.trim().startsWith('{')).toBe(true);
      const json = parseJson(result);
      expect(json.archive).toBeNull();
      return json.status[0];
    }

    it('fails without a change name instead of opening a picker', async () => {
      createChange(app, 'some-change');
      expect((await failure()).code).toBe('archive_change_name_required');
    });

    it('reports that there are no active changes', async () => {
      expect(await failure('missing-change', '--yes')).toMatchObject({
        code: 'archive_change_not_found',
        message: "Change 'missing-change' not found. No active changes exist in this root.",
      });
    });

    it('reports validation failures and archives nothing', async () => {
      createChange(app, 'bad-change', { deltaSpec: INVALID_DELTA_SPEC });
      expect((await failure('bad-change', '--yes')).code).toBe('archive_validation_failed');
      expect(fs.existsSync(getChangeDir(app, 'bad-change'))).toBe(true);
    });

    it('keeps stdout pure when REMOVED deltas target a new spec', async () => {
      createChange(app, 'removed-change', { deltaSpec: REMOVED_ONLY_DELTA_SPEC });

      const result = await cli(app, 'archive', 'removed-change', '--json', '--yes', '--no-validate');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stdout.trim().startsWith('{')).toBe(true);
      expect(parseJson(result).archive.change).toBe('removed-change');
    });

    it('writes no spec when any rebuilt spec fails validation', async () => {
      const changeDir = createChange(app, 'two-spec-change', { deltaSpec: null });
      for (const capability of ['aaa-good', 'zzz-bad']) {
        const specDir = path.join(changeDir, 'specs', capability);
        fs.mkdirSync(specDir, { recursive: true });
        fs.writeFileSync(path.join(specDir, 'spec.md'), VALID_DELTA_SPEC);
      }
      // The current requirement has no scenarios, so only the rebuilt spec fails.
      const badTarget = path.join(getSpecsDir(app), 'zzz-bad', 'spec.md');
      const badContent =
        '# zzz-bad\n\n## Purpose\nLegacy.\n\n## Requirements\n\n### Requirement: Old rule SHALL hold\nThe system SHALL hold.\n';
      fs.mkdirSync(path.dirname(badTarget), { recursive: true });
      fs.writeFileSync(badTarget, badContent);

      expect((await failure('two-spec-change', '--yes')).code).toBe('archive_spec_validation_failed');
      expect(fs.existsSync(path.join(getSpecsDir(app), 'aaa-good', 'spec.md'))).toBe(false);
      expect(fs.readFileSync(badTarget, 'utf-8')).toBe(badContent);
      expect(fs.existsSync(getChangeDir(app, 'two-spec-change'))).toBe(true);
    });

    it('reports spec-update failures', async () => {
      createChange(app, 'modified-change', { deltaSpec: MODIFIED_ONLY_DELTA_SPEC });
      expect((await failure('modified-change', '--yes', '--no-validate')).code).toBe('archive_spec_update_failed');
      expect(fs.existsSync(getChangeDir(app, 'modified-change'))).toBe(true);
    });

    it('refuses incomplete tasks without --yes', async () => {
      createChange(app, 'wip-change', { tasksDone: false });
      expect((await failure('wip-change')).code).toMatch(/archive_tasks_incomplete|archive_confirmation_required/);
      expect(fs.existsSync(getChangeDir(app, 'wip-change'))).toBe(true);
    });
  });

  describe('retired options', () => {
    it('rejects --initiative and creates no files', async () => {
      const app = createProject(dir('app'));

      const result = await cli(app, 'new', 'change', 'linked-change', '--initiative', 'billing-launch');

      expect(result.exitCode).toBe(1);
      expect(result.stdout + result.stderr).toContain('--initiative is no longer supported');
      expect(fs.existsSync(getChangeDir(app, 'linked-change'))).toBe(false);
    });

    it('has no specagile set command', async () => {
      const app = createProject(dir('app'));

      const result = await cli(app, 'set', 'change', 'existing-change', '--initiative', 'billing-launch');

      expect(result.exitCode).not.toBe(0);
      expect(result.stdout + result.stderr).toContain('unknown command');
    });
  });

  describe('specagile store', () => {
    it('explains that there are no stores, and how to plan for several repositories', async () => {
      const result = await cli(dir('app'), 'store', 'setup', 'team', '--path', './team');

      expect(result.exitCode).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('SpecAgile has no stores');
      expect(result.stderr).toContain('specagile init in a parent repository');
      expect(fs.readdirSync(path.join(tempDir, 'app'))).toEqual([]);
      expect(fs.existsSync(path.join(tempDir, 'data'))).toBe(false);
    });

    it('gives one JSON document with --json', async () => {
      const result = await cli(dir('app'), 'store', 'list', '--json');

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toBe('');
      expect(parseJson(result).status).toEqual([expect.objectContaining({ severity: 'error', code: 'stores_not_supported' })]);
    });

    it.each([[[]], [['--help']], [['doctor', 'team', '--unknown']]])('explains it with any arguments: %j', async (args) => {
      const result = await cli(dir('app'), 'store', ...args);

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('SpecAgile has no stores');
    });

    it('is in neither the help nor the completion scripts, and neither is --store', async () => {
      const app = dir('app');
      for (const args of [['--help'], ['list', '--help'], ['new', 'change', '--help'], ['context', '--help']]) {
        expect((await cli(app, ...args)).stdout, args.join(' ')).not.toMatch(/--store\b|^\s+store\b|\bstores\b/im);
      }
      for (const shell of ['bash', 'zsh', 'fish', 'powershell']) {
        const script = await cli(app, 'completion', 'generate', shell);
        expect(script.exitCode, shell).toBe(0);
        expect(script.stdout, shell).not.toMatch(/--store\b|\bstores\b|\bstore (setup|register|bind|doctor)\b|['"]store['":]|\bstore\)/);
      }
    });
  });

  describe('--store', () => {
    it('creates nothing, and says to repeat the command without it', async () => {
      const app = createProject(dir('app'));

      const result = await cli(app, 'new', 'change', 'add-login', '--store', 'team');

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('SpecAgile has no stores');
      expect(result.stderr).toContain('without --store');
      expect(fs.existsSync(getChangeDir(app, 'add-login'))).toBe(false);
    });

    it.each([
      ['status', '--change', 'add-login'],
      ['instructions', 'proposal', '--change', 'add-login'],
      ['instructions', 'create'],
      ['lifecycle', 'actions'],
      ['list'],
      ['show', 'add-login'],
      ['validate', 'add-login'],
      ['archive', 'add-login', '--yes'],
      ['doctor'],
      ['context'],
      ['schemas'],
    ])('is rejected with one JSON document by specagile %s %s', async (...args) => {
      const app = createProject(dir('app'));
      createChange(app, 'add-login');

      for (const option of ['--store', '--store-path']) {
        const result = await cli(app, ...args, option, 'team', '--json');

        expect(result.exitCode, option).toBe(1);
        const json = parseJson(result);
        expect(json.root ?? null, option).toBeNull();
        expect(json.status, option).toHaveLength(1);
        expect(json.status[0].code, option).toBe('stores_not_supported');
        expect(json.status[0].fix, option).toContain(`without ${option},`);
      }
      expect(fs.existsSync(getChangeDir(app, 'add-login'))).toBe(true);
    });

    it('is what show and view complain about, not a number of arguments', async () => {
      const app = createProject(dir('app'));
      createChange(app, 'add-login');

      for (const args of [['show', 'add-login'], ['view']]) {
        const result = await cli(app, ...args, '--store', 'team');
        expect(result.exitCode, args[0]).toBe(1);
        expect(result.stderr, args[0]).toContain('SpecAgile has no stores');
        expect(result.stderr, args[0]).not.toContain('too many arguments');
      }
    });
  });

  describe('a repository that only points to a store', () => {
    function pointerRepo(root: string, config = 'store: team\n'): string {
      fs.mkdirSync(getToolDir(root), { recursive: true });
      fs.writeFileSync(getConfigFile(root), config);
      return root;
    }

    it('creates no change, and names the config file and the two ways out', async () => {
      const app = pointerRepo(dir('app'));

      const result = await cli(app, 'new', 'change', 'add-login');

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain(getConfigFile(app));
      expect(result.stderr).toContain(`remove the store: line from ${getConfigFile(app)}`);
      expect(result.stderr).toContain(`remove ${getToolDir(app)}.`);
      expect(fs.existsSync(getChangesDir(app))).toBe(false);
    });

    it('leaves the binding of a dedicated checkout as it was', async () => {
      const app = pointerRepo(dir('app'), 'store: { id: team, checkout: dedicated }\n');
      const binding = path.join(getToolDir(app), '.local', 'store.yaml');
      fs.mkdirSync(path.dirname(binding));
      fs.writeFileSync(binding, 'version: 1\nstore: team\n');

      const result = await cli(app, 'status', '--json');

      expect(result.exitCode).toBe(1);
      expect(parseJson(result).status[0].code).toBe('stores_not_supported');
      expect(fs.readFileSync(binding, 'utf-8')).toBe('version: 1\nstore: team\n');
    });

    it('does not fall back to the repository that contains it, and says how to use its planning', async () => {
      const { api } = metarepo();
      pointerRepo(api);

      const result = await cli(api, 'list');

      expect(result.exitCode).toBe(1);
      expect(result.stdout).not.toContain('add-login');
      expect(result.stderr).toContain(`To use the planning of a repository that contains this one, remove ${getToolDir(api)}.`);

      fs.rmSync(getToolDir(api), { recursive: true });
      expect((await cli(api, 'list')).stdout).toContain('add-login');
    });

    it('plans there once the store: line is gone', async () => {
      const app = pointerRepo(dir('app'), 'schema: spec-driven\nstore: team\n');
      expect((await cli(app, 'new', 'change', 'add-login')).exitCode).toBe(1);

      fs.writeFileSync(getConfigFile(app), 'schema: spec-driven\n');
      const result = await cli(app, 'new', 'change', 'add-login');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(fs.existsSync(getChangeDir(app, 'add-login'))).toBe(true);
    });
  });

  describe('store keys in a project with its own planning', () => {
    it('ignores store: with a warning, and applies the rest of the config', async () => {
      const app = createProject(dir('app'), 'schema: spec-driven\nstore: team\ncontext: Our stack is Rust.\n');
      createChange(app, 'add-login');

      const result = await cli(app, 'instructions', 'proposal', '--change', 'add-login');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stderr.split('which is ignored')).toHaveLength(2);
      expect(result.stderr).toContain(`${getConfigFile(app)} has store:, which is ignored`);
      expect(result.stdout).toContain('Our stack is Rust.');
    });

    it('ignores references: with a warning, outside the JSON', async () => {
      const app = createProject(dir('app'), 'schema: spec-driven\nreferences: [team]\n');
      createChange(app, 'add-login');

      for (const artifact of ['proposal', 'apply']) {
        const result = await cli(app, 'instructions', artifact, '--change', 'add-login', '--json');
        expect(result.exitCode, result.stderr).toBe(0);
        expect(parseJson(result), artifact).not.toHaveProperty('references');
        expect(result.stderr, artifact).toContain(`${getConfigFile(app)} has references:, which is ignored`);
      }
    });
  });

  describe('a saved defaultStore', () => {
    beforeEach(() => {
      const file = globalConfigFile(env.XDG_CONFIG_HOME!);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '{ "defaultStore": "team" }\n');
    });

    it('stops a command without a root, which says how to remove it and creates nothing', async () => {
      const app = dir('app');

      const result = await cli(app, 'new', 'change', 'add-login');

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('specagile config unset defaultStore');
      expect(fs.readdirSync(app)).toEqual([]);
    });

    it('can be removed, and then the command works', async () => {
      const app = dir('app');

      const unset = await cli(app, 'config', 'unset', 'defaultStore');
      expect(unset.exitCode, unset.stderr).toBe(0);
      expect(JSON.parse(fs.readFileSync(globalConfigFile(env.XDG_CONFIG_HOME!), 'utf-8'))).not.toHaveProperty('defaultStore');

      expect((await cli(app, 'new', 'change', 'add-login')).exitCode).toBe(0);
    });

    it('cannot be set', async () => {
      const result = await cli(dir('app'), 'config', 'set', 'defaultStore', 'other');

      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('defaultStore');
    });

    it('does nothing inside a project, and is not mentioned', async () => {
      const app = createProject(dir('app'));
      createChange(app, 'add-login');

      const result = await cli(app, 'list');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(result.stdout).toContain('add-login');
      expect(result.stdout + result.stderr).not.toContain('defaultStore');
    });
  });

  describe('a repository that was a store', () => {
    it('works as a project that contains other repositories', async () => {
      const team = createFormerStore(dir('team'), 'team');
      createChange(team, 'add-login');
      const api = dir('team', 'api');
      gitInit(api);

      const result = await cli(api, 'list', '--json');

      expect(result.exitCode, result.stderr).toBe(0);
      expect(changeNames(result)).toEqual(['add-login']);
      expect(parseJson(result).root).toEqual({ path: team, source: 'nearest' });
      expect(fs.readFileSync(formerStoreFile(team), 'utf-8')).toBe(formerStoreContent('team'));
    });

    it('leaves the registry of an earlier version as it was, without mentioning it', async () => {
      const app = createProject(dir('app'));
      const registry = writeFormerRegistry(globalDataDir(env.XDG_DATA_HOME!), 'team', path.join(tempDir, 'team'));
      const before = fs.readFileSync(registry, 'utf-8');

      for (const args of [['init', '--tools', 'none'], ['list']]) {
        const result = await cli(app, ...args);
        expect(result.exitCode, result.stderr).toBe(0);
        expect(result.stdout + result.stderr, args[0]).not.toMatch(/\bteam\b|\bstores?\b/i);
      }
      const empty = await cli(dir('empty'), 'list');
      expect(empty.exitCode).toBe(1);
      expect(empty.stdout + empty.stderr).not.toMatch(/\bteam\b|\bstores?\b/i);
      expect(fs.readFileSync(registry, 'utf-8')).toBe(before);
    });

    it('never makes a root of the home folder that keeps stores of OpenSpec in ~/openspec', async () => {
      const home = dir('home');
      // With these ids, the store folders look like openspec/specs/ and openspec/changes/.
      for (const id of ['specs', 'changes', 'team']) {
        createFormerStore(path.join(home, 'openspec', id), id);
      }

      const result = await cli(dir('home', 'src', 'web-app'), 'list', '--json');

      expect(result.exitCode).toBe(1);
      const json = parseJson(result);
      expect(json.root).toBeNull();
      expect(json.status[0].code).toBe('no_openspec_root');
    });

    it('resolves the repository itself from inside it, whatever its folder is called', async () => {
      const specs = createFormerStore(path.join(dir('home'), 'openspec', 'specs'), 'specs');

      const json = parseJson(await cli(getChangesDir(specs), 'list', '--json'));

      expect(json.root).toEqual({ path: specs, source: 'nearest' });
    });

    it('keeps a real project at the home folder as the root, beside stores of OpenSpec', async () => {
      const home = createProject(dir('home'));
      createFormerStore(path.join(home, 'openspec', 'specs'), 'specs');

      const json = parseJson(await cli(dir('home', 'src'), 'list', '--json'));

      expect(json.root).toEqual({ path: home, source: 'nearest' });
    });
  });
});

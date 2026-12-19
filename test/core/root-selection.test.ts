import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  resolveOpenSpecRoot,
  RootSelectionError,
} from '../../src/core/root-selection.js';
import { saveGlobalConfig, type GlobalConfig } from '../../src/core/global-config.js';
import { createOpenSpecRoot } from '../helpers/openspec-fixtures.js';
import { getChangesDir, getConfigFile, getConfigYmlFile, getToolDir } from '../helpers/layout.js';

// SpecAgile has no stores, so the resolver has two sources: the nearest root and
// an implicit one. test/fork/planning-root.test.ts covers the same through the CLI.
describe('resolveOpenSpecRoot', () => {
  let tempDir: string;
  let savedXdgConfigHome: string | undefined;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(
      fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-root-selection-'))
    );
    // Root resolution reads the global config: never the developer's real one.
    savedXdgConfigHome = process.env.XDG_CONFIG_HOME;
    process.env.XDG_CONFIG_HOME = path.join(tempDir, 'xdg-config');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (savedXdgConfigHome === undefined) {
      delete process.env.XDG_CONFIG_HOME;
    } else {
      process.env.XDG_CONFIG_HOME = savedXdgConfigHome;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function mkdir(...segments: string[]): string {
    const dir = path.join(tempDir, ...segments);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  /** A folder with only specagile/config.yaml. */
  function configOnly(name: string, content: string): string {
    const dir = mkdir(name);
    fs.mkdirSync(getToolDir(dir), { recursive: true });
    fs.writeFileSync(getConfigFile(dir), content);
    return dir;
  }

  async function failure(promise: Promise<unknown>, code: string): Promise<RootSelectionError> {
    const error = await promise.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(RootSelectionError);
    expect((error as RootSelectionError).diagnostic.code).toBe(code);
    return error as RootSelectionError;
  }

  it('resolves the nearest openspec root', async () => {
    const repoRoot = mkdir('app-repo');
    createOpenSpecRoot(repoRoot);

    const root = await resolveOpenSpecRoot({ startPath: mkdir('app-repo', 'src', 'deep') });

    expect(root.source).toBe('nearest');
    expect(root.path).toBe(repoRoot);
    expect(root.defaultSchema).toBe('spec-driven');
  });

  it('ignores leftover workspace view state when a nearest root exists', async () => {
    const workspaceDir = mkdir('workspace');
    fs.mkdirSync(path.join(workspaceDir, '.openspec-workspace'), { recursive: true });
    fs.writeFileSync(
      path.join(workspaceDir, '.openspec-workspace', 'view.yaml'),
      'version: 1\nname: platform\ncontext: null\nlinks: {}\n'
    );
    const repoRoot = mkdir('workspace', 'app-repo');
    createOpenSpecRoot(repoRoot);

    const root = await resolveOpenSpecRoot({ startPath: mkdir('workspace', 'app-repo', 'src') });

    expect(root.source).toBe('nearest');
    expect(root.path).toBe(repoRoot);
    expect(root.changesDir).toBe(getChangesDir(repoRoot));
  });

  it('treats workspace state alone as no root at all', async () => {
    const workspaceDir = mkdir('workspace-only');
    fs.mkdirSync(path.join(workspaceDir, '.openspec-workspace'), { recursive: true });

    const root = await resolveOpenSpecRoot({ startPath: workspaceDir });

    expect(root.source).toBe('implicit');
    expect(root.path).toBe(workspaceDir);
  });

  it('allows an implicit root only when requested', async () => {
    const appRepo = mkdir('implicit-app');

    expect(await resolveOpenSpecRoot({ startPath: appRepo })).toMatchObject({ source: 'implicit', path: appRepo });
    await failure(resolveOpenSpecRoot({ startPath: appRepo, allowImplicitRoot: false }), 'no_openspec_root');
  });

  it.each([{ store: 'team' }, { storePath: 'team' }])('rejects %j, even inside a project', async (selector) => {
    const repoRoot = mkdir('app-repo');
    createOpenSpecRoot(repoRoot);

    await failure(resolveOpenSpecRoot({ startPath: repoRoot, ...selector }), 'stores_not_supported');
  });

  describe('a config-only root', () => {
    it.each([
      ['an id', 'store: team\n'],
      ['a map', 'store: { id: team, checkout: dedicated }\n'],
      ['an invalid value', 'store: [a, b]\n'],
      ['an empty value', 'store:\n'],
    ])('stops the command when store: is %s', async (_label, content) => {
      const dir = configOnly('app-repo', content);

      const error = await failure(resolveOpenSpecRoot({ startPath: dir }), 'stores_not_supported');

      expect(error.message).toContain(getConfigFile(dir));
      expect(error.diagnostic.fix).toContain(getToolDir(dir));
      expect(fs.existsSync(getChangesDir(dir))).toBe(false);
    });

    it('names config.yml when that is the file', async () => {
      const dir = mkdir('yml');
      fs.mkdirSync(getToolDir(dir), { recursive: true });
      fs.writeFileSync(getConfigYmlFile(dir), 'store: team\n');

      const error = await failure(resolveOpenSpecRoot({ startPath: dir }), 'stores_not_supported');
      expect(error.message).toContain(getConfigYmlFile(dir));
    });

    it.each([
      ['without the key', 'schema: spec-driven\n'],
      ['that is empty', ''],
      ['with the line commented out', '# store: team\n'],
      ['that is not a mapping', 'just a string'],
      ['that is not valid YAML', 'store: [unclosed'],
    ])('is a root with a config %s', async (_label, content) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const dir = configOnly('app-repo', content);

      expect(await resolveOpenSpecRoot({ startPath: dir })).toMatchObject({ source: 'nearest', path: dir });
      expect(error).not.toHaveBeenCalled();
    });
  });

  it('warns once for each ignored key of a root that has its planning', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repo = mkdir('real-repo');
    createOpenSpecRoot(repo);
    fs.writeFileSync(getConfigFile(repo), 'schema: spec-driven\nstore: team\nreferences: [team]\n');

    expect(await resolveOpenSpecRoot({ startPath: repo })).toMatchObject({ source: 'nearest', path: repo });

    const warnings = error.mock.calls.map(([message]) => String(message));
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain(`${getConfigFile(repo)} has store:, which is ignored`);
    expect(warnings[1]).toContain(`${getConfigFile(repo)} has references:, which is ignored`);
  });

  it('stops without a root while a defaultStore is saved, and ignores it with one', async () => {
    saveGlobalConfig({ defaultStore: 'team' } as GlobalConfig);
    const scratch = mkdir('no-root-here');

    const error = await failure(resolveOpenSpecRoot({ startPath: scratch }), 'stores_not_supported');
    expect(error.diagnostic.fix).toContain('specagile config unset defaultStore');

    const repoRoot = mkdir('app-repo');
    createOpenSpecRoot(repoRoot);
    expect(await resolveOpenSpecRoot({ startPath: repoRoot })).toMatchObject({ source: 'nearest', path: repoRoot });
  });
});

// SpecAgile: the layout of src/core/fork/layout.ts. A root is a folder with
// specagile/ (with its config, or beside specs/ or changes/); the former
// openspec/ layout is only detected, to ask for `specagile update`.
describe('the root is recognized by specagile/', () => {
  let box: string;
  let savedXdgConfigHome: string | undefined;

  beforeEach(() => {
    box = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'specagile-root-')));
    savedXdgConfigHome = process.env.XDG_CONFIG_HOME;
    process.env.XDG_CONFIG_HOME = path.join(box, 'xdg-config');
  });

  afterEach(() => {
    if (savedXdgConfigHome === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = savedXdgConfigHome;
    fs.rmSync(box, { recursive: true, force: true });
  });

  function dir(...segments: string[]): string {
    const target = path.join(box, ...segments);
    fs.mkdirSync(target, { recursive: true });
    return target;
  }

  async function failure(startPath: string): Promise<RootSelectionError> {
    const error = await resolveOpenSpecRoot({ startPath, allowImplicitRoot: false }).catch(
      (caught: unknown) => caught
    );
    expect(error).toBeInstanceOf(RootSelectionError);
    return error as RootSelectionError;
  }

  it('resolves the project from a subfolder, by its specagile/ folder', async () => {
    const project = dir('project');
    fs.mkdirSync(path.join(project, 'specagile'));
    fs.writeFileSync(path.join(project, 'specagile', 'config.yaml'), 'schema: spec-driven\n');
    fs.mkdirSync(path.join(project, 'changes', 'add-login'), { recursive: true });
    const nested = dir('project', 'src', 'components');

    const root = await resolveOpenSpecRoot({ startPath: nested });

    expect(root.source).toBe('nearest');
    expect(fs.realpathSync.native(root.path)).toBe(fs.realpathSync.native(project));
    expect(root.changesDir).toBe(path.join(root.path, 'changes'));
    expect(root.specsDir).toBe(path.join(root.path, 'specs'));
    expect(root.archiveDir).toBe(path.join(root.path, 'changes', 'archive'));
  });

  it('counts specagile/ beside specs/ or changes/ as a root, even without a config', async () => {
    const project = dir('project');
    fs.mkdirSync(path.join(project, 'specagile'));
    fs.mkdirSync(path.join(project, 'specs'));

    const root = await resolveOpenSpecRoot({ startPath: dir('project', 'lib') });

    expect(fs.realpathSync.native(root.path)).toBe(fs.realpathSync.native(project));
  });

  it('never takes a repo with a specs/ folder of tests for a root', async () => {
    const repo = dir('repo');
    fs.mkdirSync(path.join(repo, 'specs'));
    fs.writeFileSync(path.join(repo, 'specs', 'login.spec.ts'), 'test\n');

    expect((await failure(repo)).diagnostic.code).toBe('no_openspec_root');
  });

  it('never takes a home folder with a specagile/ clone and no config for a root', async () => {
    const home = dir('home');
    fs.mkdirSync(path.join(home, 'specagile', 'src'), { recursive: true });
    fs.writeFileSync(path.join(home, 'specagile', 'package.json'), '{}\n');

    expect((await failure(dir('home', 'notes'))).diagnostic.code).toBe('no_openspec_root');
  });

  it('stops at a folder with only the former layout and asks for specagile update', async () => {
    const project = dir('project');
    fs.mkdirSync(path.join(project, 'openspec', 'changes', 'add-login'), { recursive: true });
    // A root further up must not be reached: writes would land there.
    fs.mkdirSync(path.join(box, 'specagile'));
    fs.writeFileSync(path.join(box, 'specagile', 'config.yaml'), 'schema: spec-driven\n');

    const error = await failure(dir('project', 'src'));

    expect(error.diagnostic.code).toBe('former_layout');
    expect(error.diagnostic.fix).toBe('Run specagile update');
    expect(error.message).toContain(fs.realpathSync.native(project));
    expect(error.message).toContain('specagile update');
  });

  it('takes the layout in force when both layouts sit in the same root', async () => {
    const project = dir('project');
    fs.mkdirSync(path.join(project, 'specagile'));
    fs.writeFileSync(path.join(project, 'specagile', 'config.yaml'), 'schema: spec-driven\n');
    fs.mkdirSync(path.join(project, 'openspec', 'changes', 'old-change'), { recursive: true });

    const root = await resolveOpenSpecRoot({ startPath: project });

    expect(root.changesDir).toBe(path.join(root.path, 'changes'));
  });

  it('never takes a home folder that only holds stores for the former layout', async () => {
    const home = dir('home');
    fs.mkdirSync(path.join(home, 'openspec', 'team', '.openspec-store'), { recursive: true });

    expect((await failure(dir('home', 'notes'))).diagnostic.code).toBe('no_openspec_root');
  });
});

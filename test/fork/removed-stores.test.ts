import { Command } from 'commander';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  addRemovedStoreOptions,
  defaultStoreProblem,
  findRemovedStoreKeys,
  hasDefaultStore,
  ignoredStoreKeyDiagnostic,
  storeCommandProblem,
  storeOptionProblem,
  storePointerProblem,
} from '../../src/core/fork/removed-stores.js';
import { readRemovedStoreKeys } from '../../src/core/project-config.js';
import { getConfigFile, getConfigYmlFile, getToolDir } from '../helpers/layout.js';

describe('the keys stores left in a config', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'specagile-removed-stores-'));
    fs.mkdirSync(getToolDir(root), { recursive: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it.each([
    ['an id', 'store: team\n'],
    ['a map', 'store: { id: team, checkout: dedicated }\n'],
    ['an invalid value', 'store: [a, b]\n'],
    ['a number', 'store: 3\n'],
    ['an empty value', 'store:\n'],
  ])('finds store: with %s', (_label, content) => {
    fs.writeFileSync(getConfigFile(root), content);

    expect(readRemovedStoreKeys(root)).toEqual({ filePath: getConfigFile(root), keys: ['store'] });
  });

  it('finds both keys', () => {
    fs.writeFileSync(getConfigFile(root), 'schema: spec-driven\nreferences: [team]\nstore: team\n');

    expect(readRemovedStoreKeys(root).keys).toEqual(['store', 'references']);
  });

  it('reads config.yml when there is no config.yaml', () => {
    fs.writeFileSync(getConfigYmlFile(root), 'store: team\n');

    expect(readRemovedStoreKeys(root)).toEqual({ filePath: getConfigYmlFile(root), keys: ['store'] });
  });

  it.each([
    ['without the keys', 'schema: spec-driven\n'],
    ['that is empty', ''],
    ['with the line commented out', '# store: team\n'],
    ['that is not a mapping', 'just a string'],
    ['that is not valid YAML', 'store: [unclosed'],
  ])('finds nothing, silently, in a config %s', (_label, content) => {
    fs.writeFileSync(getConfigFile(root), content);
    const warn = vi.spyOn(console, 'warn');
    const error = vi.spyOn(console, 'error');

    expect(readRemovedStoreKeys(root)).toEqual({ filePath: getConfigFile(root), keys: [] });
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('finds nothing without a config', () => {
    expect(readRemovedStoreKeys(root)).toEqual({ filePath: null, keys: [] });
  });

  it('looks only at the keys of a mapping', () => {
    for (const value of [null, undefined, 'store', ['store'], 3]) {
      expect(findRemovedStoreKeys(value)).toEqual([]);
    }
  });
});

describe('the messages', () => {
  const configFile = path.join('repos', 'api', 'specagile', 'config.yaml');
  const toolDir = path.join('repos', 'api', 'specagile');

  it('explains in every case that there are no stores, with the same code', () => {
    const problems = [
      storeCommandProblem(),
      storeOptionProblem('store'),
      storeOptionProblem('storePath'),
      storePointerProblem(configFile, toolDir),
      defaultStoreProblem(),
    ];
    for (const problem of problems) {
      expect(problem.code).toBe('stores_not_supported');
      expect(problem.message).toContain('SpecAgile has no stores');
      expect(problem.fix).not.toBe('');
    }
  });

  it('says how to plan for several repositories', () => {
    expect(storeCommandProblem().fix).toContain('specagile init in a parent repository');
  });

  it('names the option to leave out', () => {
    expect(storeOptionProblem('store').fix).toContain('without --store,');
    expect(storeOptionProblem('storePath').fix).toContain('without --store-path,');
  });

  it('names the config file and the two ways out of a store pointer', () => {
    const problem = storePointerProblem(configFile, toolDir);
    expect(problem.message).toContain(configFile);
    expect(problem.fix).toContain(`remove the store: line from ${configFile}`);
    expect(problem.fix).toContain(`remove ${toolDir}.`);
  });

  it('says how to remove defaultStore', () => {
    expect(defaultStoreProblem().fix).toContain('specagile config unset defaultStore');
  });

  it('gives each ignored key its own warning and its fix', () => {
    expect(ignoredStoreKeyDiagnostic('store', configFile)).toMatchObject({
      severity: 'warning',
      code: 'config_store_ignored',
      fix: `Remove store: from ${configFile}.`,
    });
    expect(ignoredStoreKeyDiagnostic('references', configFile)).toMatchObject({
      severity: 'warning',
      code: 'config_references_ignored',
      fix: `Remove references: from ${configFile}.`,
    });
  });
});

describe('a saved defaultStore', () => {
  it('is found in the config as read, and not when it is absent or empty', () => {
    expect(hasDefaultStore({ defaultStore: 'team' })).toBe(true);
    expect(hasDefaultStore({})).toBe(false);
    expect(hasDefaultStore({ defaultStore: '' })).toBe(false);
  });
});

describe('addRemovedStoreOptions', () => {
  it('parses both options and leaves them out of the help', () => {
    const command = addRemovedStoreOptions(new Command('list').exitOverride());
    command.parse(['--store', 'team', '--store-path', 'team-plans'], { from: 'user' });

    expect(command.opts()).toEqual({ store: 'team', storePath: 'team-plans' });
    expect(command.helpInformation()).not.toContain('--store');
  });

  it('keeps the value out of the arguments of a command that allows unknown options', () => {
    const command = addRemovedStoreOptions(
      new Command('show').argument('[item]').allowUnknownOption(true).exitOverride()
    );
    command.parse(['add-login', '--store', 'team'], { from: 'user' });

    expect(command.args).toEqual(['add-login']);
    expect(command.opts().store).toBe('team');
  });
});

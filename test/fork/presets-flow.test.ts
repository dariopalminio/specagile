import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { getGlobalDataDir, registerStore } from '../../src/core/index.js';
import { generateSkillContent, getSkillTemplates } from '../../src/core/shared/skill-generation.js';
import { transformToSharedSkillReferences } from '../../src/utils/command-references.js';
import { runCLI, type RunCLIResult } from '../helpers/run-cli.js';
import { createOpenSpecRoot } from '../helpers/openspec-fixtures.js';
import { writePreset, writeSchema } from '../helpers/presets.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';
import {
  CHANGE_METADATA_FILE_NAME,
  FORMER_CHANGE_METADATA_FILE_NAME,
  FORMER_TOOL_DIR_NAME,
  getChangesDir,
  getConfigFile,
} from '../helpers/layout.js';

// SpecAgile: presets and lifecycle actions (upstream 2.3 and 2.4) in the fork's
// layout, from linking a preset collection to creating, applying and archiving
// a change, and what the sa-* skills do with the actions. Upstream's own suites
// cover the preset and lifecycle rules; this checks the fork's paths and names.

const PRESET = `schema: tdd
context: We test first.
rules:
  tasks:
    - Write a failing test first
lifecycle:
  actions:
    open-issue:
      instructions: Open the tracking issue.
    run-checks:
      instructions: Run the checks.
    close-issue:
      instructions: Close the tracking issue.
  triggers:
    - on: change.create.before
      action: open-issue
      mode: suggest
    - on: change.apply.before
      action: run-checks
      mode: auto
    - on: change.archive.completed
      action: close-issue
      mode: auto
`;

const ids = (actions: Array<{ id: string }> | undefined) => (actions ?? []).map((action) => action.id);

describe('presets in the SpecAgile layout', { timeout: 60_000 }, () => {
  let tempDir: string;
  let collection: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'specagile-presets-flow-')));
    collection = path.join(tempDir, 'team-presets');
    writePreset(collection, 'strict-tdd', PRESET);
    writeSchema(path.join(collection, 'schemas'), 'tdd', ['proposal', 'tasks']);
    env = {
      XDG_DATA_HOME: path.join(tempDir, 'data'),
      XDG_CONFIG_HOME: path.join(tempDir, 'config'),
      SPECAGILE_INTERACTIVE: '0',
      SPECAGILE_TELEMETRY: '0',
    };
  });

  afterEach(() => cleanupTempPath(tempDir));

  const run = (args: string[], cwd: string): Promise<RunCLIResult> => runCLI(args, { cwd, env });
  const ok = async (args: string[], cwd: string): Promise<RunCLIResult> => {
    const result = await run(args, cwd);
    expect(result.exitCode, `${args.join(' ')}\n${result.stdout}\n${result.stderr}`).toBe(0);
    return result;
  };
  const json = async (args: string[], cwd: string) => JSON.parse((await ok([...args, '--json'], cwd)).stdout);

  async function project(): Promise<string> {
    const dir = path.join(tempDir, 'app');
    fs.mkdirSync(dir, { recursive: true });
    await ok(['init', '--tools', 'none'], dir);
    return dir;
  }

  it('links a preset in specagile/config.yaml and runs a change through it', async () => {
    const dir = await project();

    await ok(['preset', 'add', 'strict-tdd', collection], dir);
    expect(fs.readFileSync(getConfigFile(dir), 'utf-8')).toMatch(/^presets:/m);
    expect(fs.existsSync(path.join(dir, FORMER_TOOL_DIR_NAME))).toBe(false);

    // What sa-propose and sa-specify read before creating the change.
    const create = await json(['instructions', 'create'], dir);
    expect(create.preset).toBe('strict-tdd');
    expect(ids(create.lifecycle?.before)).toEqual(['open-issue']);

    const created = await json(['new', 'change', 'add-login'], dir);
    expect(created.change).toMatchObject({ preset: 'strict-tdd', schema: 'tdd' });
    const changeDir = path.join(getChangesDir(dir), 'add-login');
    expect(fs.readFileSync(path.join(changeDir, CHANGE_METADATA_FILE_NAME), 'utf-8')).toMatch(/^preset: strict-tdd$/m);
    expect(fs.existsSync(path.join(changeDir, FORMER_CHANGE_METADATA_FILE_NAME))).toBe(false);

    const status = await json(['status', '--change', 'add-login'], dir);
    expect(JSON.stringify(status)).toContain('"tdd"');
    expect(status.artifacts.map((artifact: { id: string }) => artifact.id).sort()).toEqual(['proposal', 'tasks']);

    const tasks = await json(['instructions', 'tasks', '--change', 'add-login'], dir);
    expect(tasks).toMatchObject({ preset: 'strict-tdd', context: 'We test first.', rules: ['Write a failing test first'] });
    expect(tasks.template).toContain('tasks from tdd');

    // What sa-implement and sa-archive read.
    const apply = await json(['instructions', 'apply', '--change', 'add-login'], dir);
    expect(ids(apply.lifecycle?.before)).toEqual(['run-checks']);
    const archive = await json(['instructions', 'archive', '--change', 'add-login'], dir);
    expect(ids(archive.lifecycle?.completed)).toEqual(['close-issue']);

    const listed = (await ok(['lifecycle', 'actions'], dir)).stdout;
    expect(listed).toContain('strict-tdd');
    expect(listed).toContain('specagile lifecycle actions --at <hook>');
  });

  it('takes an explicit schema or preset, and refuses both at once', async () => {
    const dir = await project();
    await ok(['preset', 'add', 'strict-tdd', collection], dir);

    const plain = await json(['new', 'change', 'add-docs', '--schema', 'spec-driven'], dir);
    expect(plain.change.preset).toBeUndefined();
    expect(plain.change.schema).toBe('spec-driven');
    const metadata = fs.readFileSync(path.join(getChangesDir(dir), 'add-docs', CHANGE_METADATA_FILE_NAME), 'utf-8');
    expect(metadata).not.toContain('preset:');

    const named = await json(['new', 'change', 'add-api', '--preset', 'strict-tdd'], dir);
    expect(named.change.preset).toBe('strict-tdd');

    const both = await run(['new', 'change', 'add-both', '--preset', 'strict-tdd', '--schema', 'spec-driven'], dir);
    expect(both.exitCode).toBe(1);
    expect(fs.existsSync(path.join(getChangesDir(dir), 'add-both'))).toBe(false);
  });

  it('reads the preset or the schema of a change that still has .openspec.yaml', async () => {
    const dir = await project();
    await ok(['preset', 'add', 'strict-tdd', collection], dir);
    const withPreset = path.join(getChangesDir(dir), 'old-preset');
    const withSchema = path.join(getChangesDir(dir), 'old-schema');
    fs.mkdirSync(withPreset, { recursive: true });
    fs.mkdirSync(withSchema, { recursive: true });
    fs.writeFileSync(path.join(withPreset, FORMER_CHANGE_METADATA_FILE_NAME), 'preset: strict-tdd\ncreated: 2026-01-01\n');
    fs.writeFileSync(path.join(withSchema, FORMER_CHANGE_METADATA_FILE_NAME), 'schema: spec-driven\ncreated: 2026-01-01\n');

    const preset = await json(['instructions', 'tasks', '--change', 'old-preset'], dir);
    expect(preset).toMatchObject({ preset: 'strict-tdd', rules: ['Write a failing test first'] });

    const schema = await json(['status', '--change', 'old-schema'], dir);
    expect(schema.artifacts.map((artifact: { id: string }) => artifact.id)).toContain('specs');
    expect(JSON.stringify(schema)).not.toContain('strict-tdd');
  });

  it("uses a store's presets with --store, also from a project on the former layout", async () => {
    const store = path.join(tempDir, 'team-plans');
    createOpenSpecRoot(store);
    await ok(['preset', 'add', 'strict-tdd', collection], store);
    expect(fs.readFileSync(getConfigFile(store), 'utf-8')).toMatch(/^presets:/m);
    await registerStore({ id: 'team-plans', localPath: store, globalDataDir: getGlobalDataDir({ env }) });

    // A project OpenSpec set up, not yet moved to the SpecAgile layout.
    const legacy = path.join(tempDir, 'legacy');
    fs.mkdirSync(path.join(legacy, FORMER_TOOL_DIR_NAME, 'specs'), { recursive: true });
    fs.writeFileSync(path.join(legacy, FORMER_TOOL_DIR_NAME, 'config.yaml'), 'schema: spec-driven\n');

    const created = await json(['new', 'change', 'add-login', '--store', 'team-plans'], legacy);
    expect(created.change.preset).toBe('strict-tdd');
    expect(fs.existsSync(path.join(getChangesDir(store), 'add-login', CHANGE_METADATA_FILE_NAME))).toBe(true);
    const apply = await json(['instructions', 'apply', '--change', 'add-login', '--store', 'team-plans'], legacy);
    expect(ids(apply.lifecycle?.before)).toEqual(['run-checks']);
  });
});

describe('lifecycle checkpoints in the sa-* skills', () => {
  const skill = (workflowId: string): string => {
    const entry = getSkillTemplates().find((candidate) => candidate.workflowId === workflowId)!;
    return generateSkillContent(entry.template, '9.9.9-test', transformToSharedSkillReferences);
  };

  it.each(['propose', 'specify'])('%s handles the Create checkpoints around specagile new change', (workflowId) => {
    const content = skill(workflowId);
    expect(content).toContain('specagile instructions create --json');
    const before = content.indexOf('`lifecycle.before`');
    const create = content.indexOf('specagile new change "<name>"', before);
    const completed = content.indexOf('handle `lifecycle.completed` once', create);
    expect(before, workflowId).toBeGreaterThan(0);
    expect(create, workflowId).toBeGreaterThan(before);
    expect(completed, workflowId).toBeGreaterThan(create);
  });

  it.each(['apply', 'archive'])('%s handles its own checkpoints', (workflowId) => {
    expect(skill(workflowId)).toContain('lifecycle');
  });

  it.each(['plan', 'tasks', 'verify'])('%s runs no lifecycle action', (workflowId) => {
    const content = skill(workflowId);
    expect(content).not.toContain('lifecycle.before');
    expect(content).not.toContain('lifecycle.completed');
    expect(content).not.toContain('specagile instructions create');
  });
});

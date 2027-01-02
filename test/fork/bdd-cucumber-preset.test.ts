import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { CHANGE_METADATA_FILE_NAME, getChangeDir, getConfigFile } from '../helpers/layout.js';
import { createOpenSpecRoot } from '../helpers/openspec-fixtures.js';
import { cliProjectRoot, runCLI } from '../helpers/run-cli.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';

/**
 * The bdd-cucumber preset, linked with the real CLI as presets/README.md says:
 * a preset with a mistake in it fails here instead of in someone's project.
 */

const readRepoFile = (...segments: string[]) =>
  fs.readFileSync(path.join(cliProjectRoot, ...segments), 'utf-8');

const PRESET_TEXT = readRepoFile('presets', 'bdd-cucumber.yaml');
const PRESET = parse(PRESET_TEXT);
const GUIDE = readRepoFile('presets', 'README.md');

describe('the bdd-cucumber preset', { timeout: 60_000 }, () => {
  let box: string;
  let project: string;

  beforeEach(() => {
    box = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bdd-preset-')));
    project = path.join(box, 'shop');
    createOpenSpecRoot(project);
    // The copy of this repository the guide asks for, with what a preset collection has.
    for (const folder of ['presets', 'schemas']) {
      fs.cpSync(path.join(cliProjectRoot, folder), path.join(box, 'specagile', folder), { recursive: true });
    }
  });

  afterEach(() => cleanupTempPath(box));

  async function specagile(...args: string[]): Promise<string> {
    const result = await runCLI(args, {
      cwd: project,
      env: {
        XDG_CONFIG_HOME: path.join(box, 'config'),
        XDG_DATA_HOME: path.join(box, 'data'),
        XDG_STATE_HOME: path.join(box, 'state'),
      },
    });
    expect(result.exitCode, result.stdout + result.stderr).toBe(0);
    return result.stdout;
  }

  const metadataFile = (change: string) => path.join(getChangeDir(project, change), CHANGE_METADATA_FILE_NAME);
  const instructions = async (artifact: string, change: string) =>
    JSON.parse(await specagile('instructions', artifact, '--change', change, '--json'));

  it('links from a relative path, and new changes use it', async () => {
    await specagile('preset', 'add', 'bdd-cucumber', path.join('..', 'specagile'));
    expect(parse(fs.readFileSync(getConfigFile(project), 'utf-8')).presets).toEqual([
      { path: '../../specagile', use: ['bdd-cucumber'] },
    ]);

    await specagile('new', 'change', 'place-order');
    expect(parse(fs.readFileSync(metadataFile('place-order'), 'utf-8'))).toMatchObject({ preset: 'bdd-cucumber' });
    expect((await instructions('proposal', 'place-order')).rules).toEqual(PRESET.rules.proposal);
  });

  it('tells the tasks which E2E runs are local and which one is left to CI', async () => {
    await specagile('preset', 'add', 'bdd-cucumber', cliProjectRoot);
    await specagile('new', 'change', 'place-order');

    const { rules } = await instructions('tasks', 'place-order');
    expect(rules).toEqual(PRESET.rules.tasks);

    const local = rules.find((rule: string) => rule.includes('selección sanity'));
    expect(local).toContain('todos los E2E de esos archivos');
    const regression = rules.find((rule: string) => rule.includes('regresión completa'));
    expect(regression).toContain('Si el CI no la ejecuta, exígela en local');
    // An unticked box would keep the change from ever completing.
    expect(regression).toContain('viñeta sin casilla');
  });

  it('names no package manager, because any project can link it', () => {
    expect(PRESET_TEXT).not.toMatch(/\b(?:npm|pnpm|yarn)\b/);
  });

  it('leaves a change in progress as it was until the change names the preset', async () => {
    await specagile('new', 'change', 'in-progress');
    await specagile('preset', 'add', 'bdd-cucumber', cliProjectRoot);

    const before = await instructions('proposal', 'in-progress');
    expect(before.rules ?? []).toEqual([]);
    expect(before.context ?? '').not.toContain(PRESET.context.trim());

    const file = metadataFile('in-progress');
    const metadata = fs.readFileSync(file, 'utf-8');
    expect(metadata).toContain('schema: spec-driven');
    fs.writeFileSync(file, metadata.replace('schema: spec-driven', 'preset: bdd-cucumber'));

    const after = await instructions('proposal', 'in-progress');
    expect(after.rules).toEqual(PRESET.rules.proposal);
    expect(after.context).toContain(PRESET.context.trim());
  });

  it('runs one automatic action before apply, after it and before archive', async () => {
    await specagile('preset', 'add', 'bdd-cucumber', cliProjectRoot);
    const { presets } = JSON.parse(await specagile('lifecycle', 'actions', '--json'));
    expect(presets).toMatchObject([
      {
        name: 'bdd-cucumber',
        hooks: [
          { hook: 'change.apply.before', actions: [{ id: 'bdd-cucumber-prepare-features', mode: 'auto' }] },
          { hook: 'change.apply.completed', actions: [{ id: 'bdd-cucumber-verify-features', mode: 'auto' }] },
          { hook: 'change.archive.before', actions: [{ id: 'bdd-cucumber-check-absorbed', mode: 'auto' }] },
        ],
      },
    ]);
  });

  it('links with the command in its own header', async () => {
    const command = PRESET_TEXT.match(/^#.*\bspecagile (preset add bdd-cucumber \S+)/m)?.[1];
    expect(command).toBeDefined();
    await specagile(...command!.split(' '));
  });

  it('has a guide that copies files this repository has', () => {
    const copied = [...GUIDE.matchAll(/^Copy-Item \.\.\/specagile\/(\S+) (\S+)$/gm)].map(([, from, to]) => [from, to]);
    expect(copied).toEqual([
      ['docs/guardrails/bdd-cucumber-checklist.md', 'docs/guardrails/bdd-cucumber-checklist.md'],
      ['scripts/bdd-cucumber/check-living-spec.mjs', 'tools/check-living-spec.mjs'],
      ['scripts/bdd-cucumber/archive-bdd.mjs', 'tools/archive-bdd.mjs'],
    ]);
    for (const [from] of copied) {
      expect(fs.existsSync(path.join(cliProjectRoot, ...from.split('/'))), from).toBe(true);
    }
  });
});

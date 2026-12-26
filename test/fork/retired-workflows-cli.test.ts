import { existsSync, promises as fs, readFileSync } from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RETIRED_SKILL_NAMES } from '../../src/core/fork/identity.js';
import { snapshotDirectory } from '../helpers/fs-snapshot.js';
import { globalConfigFile } from '../helpers/global-folders.js';
import { claudeSkillPath, globalSkillPath, placeGlobalSkill } from '../helpers/global-skill.js';
import { getToolDir } from '../helpers/layout.js';
import { runCLI } from '../helpers/run-cli.js';

/**
 * What the real CLI does with the skills SpecAgile 8 and earlier installed for
 * the workflows it retired (src/core/fork/retired-workflows.ts), in a project
 * and for the machine. Each case has its own home and global folders.
 */

const CORE_SKILLS = [
  'sa-archive',
  'sa-audit',
  'sa-explore',
  'sa-implement',
  'sa-plan',
  'sa-propose',
  'sa-specify',
  'sa-sync-specs',
  'sa-tasks',
  'sa-update-change',
  'specagile',
];

describe('skills of retired workflows', { timeout: 120_000 }, () => {
  let box: string;
  let home: string;
  let project: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(async () => {
    box = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'specagile-retired-')));
    home = path.join(box, 'home');
    project = path.join(box, 'app');
    await fs.mkdir(home, { recursive: true });
    await fs.mkdir(project, { recursive: true });
    env = {
      HOME: home,
      USERPROFILE: home,
      XDG_CONFIG_HOME: path.join(home, '.config'),
      XDG_DATA_HOME: path.join(home, '.local', 'share'),
      XDG_STATE_HOME: path.join(home, '.local', 'state'),
      LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
      APPDATA: path.join(home, 'AppData', 'Roaming'),
      CODEX_HOME: path.join(home, '.codex'),
      CLAUDE_CONFIG_DIR: path.join(home, '.claude'),
      SPECAGILE_SKILLS_SCOPE: '',
    };
  });

  afterEach(async () => {
    await fs.rm(box, { recursive: true, force: true });
  });

  const run = (cwd: string, ...args: string[]) => runCLI(args, { cwd, env, timeoutMs: 60_000 });
  const cli = async (cwd: string, ...args: string[]) => {
    const result = await run(cwd, ...args);
    expect(result.exitCode, result.stderr || result.stdout).toBe(0);
    return result.stdout;
  };
  const setWorkflows = async (workflows: string[]) => {
    const file = globalConfigFile(path.join(home, '.config'));
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify({ profile: 'custom', workflows }));
    return file;
  };
  const isThere = (spot: string) => fs.lstat(spot).then(() => true, () => false);

  describe('in a project', () => {
    const shared = (...parts: string[]) => path.join(project, '.agents', 'skills', ...parts);
    const claude = (...parts: string[]) => path.join(project, '.claude', 'skills', ...parts);
    const skillsIn = async (dir: string) => (await fs.readdir(dir)).filter((name) => !name.startsWith('.')).sort();
    const textOf = (name: string) => `---\nname: ${name}\ndescription: A skill of SpecAgile 8\n---\n\nIts steps.\n`;

    /** The skill as SpecAgile 8 left it: the shared copy, and Claude Code's link to it or copy of it. */
    const place = async (name: string, spot: 'link' | 'copy', text = textOf(name)) => {
      await fs.mkdir(shared(name), { recursive: true });
      await fs.writeFile(shared(name, 'SKILL.md'), text);
      await fs.mkdir(claude(), { recursive: true });
      if (spot === 'link') {
        const windows = process.platform === 'win32';
        // A junction on Windows, which needs no privilege.
        await fs.symlink(windows ? shared(name) : path.join('..', '..', '.agents', 'skills', name), claude(name), windows ? 'junction' : 'dir');
      } else {
        await fs.mkdir(claude(name));
        await fs.writeFile(claude(name, 'SKILL.md'), text);
      }
    };
    const init = () => cli(project, 'init', '--scope', 'project', '--tools', 'claude');

    it.each(['link', 'copy'] as const)('removes the shared copy and the %s of Claude Code, names them, and keeps the profile', async (spot) => {
      const config = await setWorkflows(['explore', 'new', 'ff', 'apply', 'archive']);
      const stored = readFileSync(config, 'utf8');
      await init();
      await place('sa-new-change', spot);
      await place('sa-ff-change', spot);

      const output = await cli(project, 'update');

      const wanted = ['sa-archive', 'sa-explore', 'sa-implement', 'sa-sync-specs', 'specagile'];
      expect(await skillsIn(shared())).toEqual(wanted);
      expect(await skillsIn(claude())).toEqual(wanted);
      expect(output).toContain('Removed 2 skills SpecAgile no longer includes: sa-new-change, sa-ff-change.');
      expect(output).toContain('new (use sa-specify or sa-propose), ff (use sa-propose)');
      expect(readFileSync(config, 'utf8')).toBe(stored);
    });

    it('removes one left beside current skills, and then has nothing to do or say', async () => {
      await init();
      await place('sa-onboard', 'copy');

      expect(await cli(project, 'update')).toContain('sa-onboard');
      expect(await skillsIn(shared())).toEqual(CORE_SKILLS);
      expect(await skillsIn(claude())).toEqual(CORE_SKILLS);

      const before = await snapshotDirectory(project);
      const again = await cli(project, 'update');
      expect(await snapshotDirectory(project)).toEqual(before);
      expect(again).toContain('up to date');
      expect(again).not.toContain('sa-onboard');
      expect(again).not.toMatch(/more workflows? (is|are) available/);
    });

    it('recognizes a project that only has a retired skill, and sets it up', async () => {
      await fs.mkdir(getToolDir(project), { recursive: true });
      await place('sa-new-change', 'link');

      const output = await cli(project, 'update');

      expect(output).toContain('Claude Code');
      expect(output).toContain('Removed 1 skill SpecAgile no longer includes: sa-new-change.');
      expect(await skillsIn(shared())).toEqual(CORE_SKILLS);
      expect(await skillsIn(claude())).toEqual(CORE_SKILLS);
    });

    it('removes one the user edited, as it does with any deselected skill, and names it', async () => {
      await init();
      await place('sa-ff-change', 'link', `${textOf('sa-ff-change')}\nOur own step.\n`);

      const output = await cli(project, 'update');

      expect(await isThere(shared('sa-ff-change'))).toBe(false);
      expect(await isThere(claude('sa-ff-change'))).toBe(false);
      expect(output).toContain('sa-ff-change');
    });

    it("leaves the user's own skills with similar names alone, unnamed", async () => {
      await init();
      for (const name of ['sa-new-change-log', 'sa-onboarding']) await place(name, 'copy', `mine: ${name}\n`);
      await place('sa-onboard', 'copy');

      const output = await cli(project, 'update');

      for (const name of ['sa-new-change-log', 'sa-onboarding']) {
        expect(readFileSync(shared(name, 'SKILL.md'), 'utf8')).toBe(`mine: ${name}\n`);
        expect(readFileSync(claude(name, 'SKILL.md'), 'utf8')).toBe(`mine: ${name}\n`);
        expect(output).not.toContain(name);
      }
      expect(await isThere(shared('sa-onboard'))).toBe(false);
    });

    it('plans the removal in a dry run and changes nothing', async () => {
      await init();
      await place('sa-bulk-archive-change', 'copy');
      const before = await snapshotDirectory(project);

      const plan = JSON.parse(await cli(project, 'update', '--dry-run', '--json'));

      expect(plan.changes).toContainEqual({
        path: '.agents/skills/sa-bulk-archive-change/SKILL.md', action: 'delete', tool: 'openspec',
      });
      expect(plan.changes).toContainEqual({
        path: '.claude/skills/sa-bulk-archive-change/SKILL.md', action: 'delete', tool: 'claude',
      });
      expect(await cli(project, 'update', '--dry-run')).toContain('sa-bulk-archive-change');
      expect(await snapshotDirectory(project)).toEqual(before);
    });

    it('removes them on init too, and names them', async () => {
      await init();
      for (const name of RETIRED_SKILL_NAMES) await place(name, 'copy');

      const output = await init();

      expect(output).toContain(`Removed 5 skills SpecAgile no longer includes: ${RETIRED_SKILL_NAMES.join(', ')}.`);
      expect(await skillsIn(shared())).toEqual(CORE_SKILLS);
      expect(await skillsIn(claude())).toEqual(CORE_SKILLS);
    });

    it('still removes the commands OpenSpec 1.x wrote for them, and installs nothing instead', async () => {
      const { CommandAdapterRegistry, generateCommands } = await import('../../src/core/command-generation/index.js');
      const { getCommandContents } = await import('../../src/core/shared/skill-generation.js');
      await init();
      const commands = generateCommands(getCommandContents(['bulk-archive', 'ff', 'new']), CommandAdapterRegistry.get('claude')!);
      for (const command of commands) {
        const file = path.join(project, command.path);
        await fs.mkdir(path.dirname(file), { recursive: true });
        // As a Windows checkout has them.
        await fs.writeFile(file, command.fileContent.replace(/\r?\n/g, '\r\n'));
      }
      const edited = path.join(project, '.claude', 'commands', 'opsx', 'ff.md');
      await fs.appendFile(edited, '\r\nOur own step.\r\n');
      const editedText = readFileSync(edited, 'utf8');

      const output = await cli(project, 'update');

      expect(await fs.readdir(path.dirname(edited))).toEqual(['ff.md']);
      expect(readFileSync(edited, 'utf8')).toBe(editedText);
      expect(output).toContain('Kept 1 command file');
      expect(await skillsIn(shared())).toEqual(CORE_SKILLS);
    });

    it('goes on with a change that only has a proposal, and still creates empty ones', async () => {
      await init();
      await cli(project, 'new', 'change', 'add-login');
      const change = path.join(project, 'changes', 'add-login');
      expect((await fs.readdir(change)).filter((name) => name.endsWith('.md'))).toEqual([]);
      await fs.writeFile(path.join(change, 'proposal.md'), '# Proposal\n\n## Why\nUsers sign in.\n\n## What Changes\n- Login\n');

      const status = JSON.parse(await cli(project, 'status', '--change', 'add-login', '--json'));

      expect(status.artifacts.find((artifact: { id: string }) => artifact.id === 'specs').status).toBe('ready');
      const instructions = JSON.parse(await cli(project, 'instructions', 'specs', '--change', 'add-login', '--json'));
      expect(instructions.resolvedOutputPath).toContain('add-login');
    });
  });

  describe('for this machine', () => {
    const lockFile = () => path.join(home, '.local', 'state', 'skills', '.skill-lock.json');
    const globalSkills = async () => (await fs.readdir(path.join(home, '.agents', 'skills'))).sort();
    const place = (name: string, record: 'unedited' | 'edited' | 'none', claude?: 'link' | 'copy') =>
      placeGlobalSkill({ home, lockFile: lockFile(), name, record, claude });

    beforeEach(async () => {
      await cli(project, 'init', '--scope', 'global', '--tools', 'claude');
    });

    it.each(['link', 'copy'] as const)('removes an unedited one from the shared folder and its %s from the tool, without asking', async (spot) => {
      await place('sa-onboard', 'unedited', spot);
      await place('sa-new-change', 'unedited', spot);

      const output = await cli(home, 'update');

      expect(await globalSkills()).toEqual(CORE_SKILLS);
      for (const name of ['sa-onboard', 'sa-new-change']) {
        expect(await isThere(claudeSkillPath(home, name)), name).toBe(false);
      }
      const line = output.split('\n').find((entry) => entry.includes('sa-onboard'))!;
      expect(line).toContain('Removed 2 skills SpecAgile no longer includes');
      expect(output).not.toContain('specagile config profile');
      // The lock file of the `skills` package forgets it too.
      expect(Object.keys(JSON.parse(readFileSync(lockFile(), 'utf8')).skills).sort()).toEqual(CORE_SKILLS);
      expect(await cli(home, 'update')).toContain('up to date');
    });

    it('says apart what the profile leaves out, which can be added again', async () => {
      await place('sa-onboard', 'unedited');
      await setWorkflows(['propose', 'explore', 'specify', 'plan', 'tasks', 'apply', 'update', 'sync', 'archive']);

      const output = await cli(home, 'update');

      expect(output).toContain('Removed 1 skill SpecAgile no longer includes: sa-onboard.');
      expect(output).toContain("Removed 1 skill your workflow profile doesn't include: sa-audit.");
    });

    it('says once which workflows of the profile are gone, also when everything is current', async () => {
      await setWorkflows(['explore', 'new']);

      for (const output of [await cli(home, 'update'), await cli(home, 'update')]) {
        expect(output.split('no longer exist').length - 1).toBe(1);
        expect(output).toContain('new (use sa-specify or sa-propose)');
      }
      const plan = JSON.parse(await cli(home, 'update', '--dry-run', '--json'));
      expect(plan.notes.map((note: { code: string }) => note.code)).toEqual(['retired-workflows']);
    });

    it.each(['edited', 'none'] as const)('leaves everything as it was, off a terminal, when one cannot be verified (record: %s)', async (record) => {
      await place('sa-ff-change', record);
      const before = await snapshotDirectory(path.join(home, '.agents'));

      const refused = await run(home, 'update');

      expect(refused.exitCode).toBe(1);
      expect(refused.stderr).toContain('~/.agents/skills/sa-ff-change/SKILL.md');
      expect(refused.stderr).toContain('--force');
      expect(await snapshotDirectory(path.join(home, '.agents'))).toEqual(before);

      await cli(home, 'update', '--force');
      expect(await globalSkills()).toEqual(CORE_SKILLS);
    });

    it("leaves OpenSpec's global skills and the user's similar names alone", async () => {
      const mine = [globalSkillPath(home, 'openspec-onboard', 'SKILL.md'), globalSkillPath(home, 'sa-onboarding', 'SKILL.md')];
      for (const file of mine) {
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, `kept: ${path.basename(path.dirname(file))}\n`);
      }
      await place('sa-onboard', 'unedited');

      await cli(home, 'update');

      expect(existsSync(globalSkillPath(home, 'sa-onboard'))).toBe(false);
      for (const file of mine) expect(readFileSync(file, 'utf8')).toBe(`kept: ${path.basename(path.dirname(file))}\n`);
    });

    it('plans the removal in a dry run and changes nothing', async () => {
      await place('sa-onboard', 'unedited', 'link');
      const before = await snapshotDirectory(path.join(home, '.agents'));

      const plan = JSON.parse(await cli(home, 'update', '--dry-run', '--json'));

      expect(plan.globalSkills).toMatchObject({ write: 'definite' });
      expect(plan.globalSkills.changes).toEqual(expect.arrayContaining([
        { path: '~/.agents/skills/sa-onboard/SKILL.md', action: 'delete', edit: 'clean' },
        { path: '~/.claude/skills/sa-onboard', action: 'delete', edit: 'clean' },
      ]));
      const note = plan.notes.find((entry: { code: string }) => entry.code === 'removed-skills');
      expect(note.message).toBe('Update will remove 1 skill SpecAgile no longer includes: sa-onboard.');
      expect(await snapshotDirectory(path.join(home, '.agents'))).toEqual(before);
      expect(await isThere(claudeSkillPath(home, 'sa-onboard'))).toBe(true);
    });
  });
});

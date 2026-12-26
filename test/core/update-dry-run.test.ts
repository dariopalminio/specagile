import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';
import { UpdateCommand } from '../../src/core/update.js';
import { InitCommand } from '../../src/core/init.js';
import { ALL_WORKFLOWS } from '../../src/core/profiles.js';
import { getGlobalConfigPath, type GlobalConfig } from '../../src/core/global-config.js';
import { formatUpdatePlan, type UpdatePlanChange } from '../../src/core/update-plan.js';
import { CommandAdapterRegistry, generateCommands } from '../../src/core/command-generation/index.js';
import { getCommandContents } from '../../src/core/shared/skill-generation.js';
import {
  generateCopilotSetupSteps,
  persistCopilotCloudOptIn,
} from '../../src/core/github-copilot/cloud-agent.js';
import { releasedCodexPrompt } from '../helpers/released-codex-prompt.js';
import { RELATIVE_TOOL_DIR, getToolDir } from '../helpers/layout.js';
import { SPECAGILE_4_0_0_AGENT } from '../helpers/copilot-cloud.js';

const { confirmMock } = vi.hoisted(() => ({ confirmMock: vi.fn() }));

vi.mock('@inquirer/prompts', () => ({ confirm: confirmMock }));

vi.mock('../../src/utils/interactive.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/utils/interactive.js')>();
  return { ...actual, isInteractive: () => false };
});

/**
 * Writes the real global config file, so the dry run and the real update read
 * the same settings the way they do in production.
 */
/**
 * Writes the command files a 1.x release generated for a tool (OpenSpec 2.0
 * writes none), optionally under a former root of the tool.
 */
async function write1xCommands(
  projectDir: string,
  toolId: string,
  workflows: readonly string[] = ['propose', 'explore', 'apply', 'update', 'sync', 'archive'],
  root?: { from: string; to: string }
): Promise<void> {
  const adapter = CommandAdapterRegistry.get(toolId)!;
  for (const cmd of generateCommands(getCommandContents(workflows), adapter)) {
    const rel = root ? cmd.path.replace(root.from, root.to) : cmd.path;
    const file = path.join(projectDir, rel);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, cmd.fileContent);
  }
}

async function writeGlobalConfig(config: GlobalConfig): Promise<void> {
  const configPath = getGlobalConfigPath();
  await fs.mkdir(path.dirname(configPath), { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2));
}

/** Absolute path -> file content, for every file under `root`. */
async function snapshotTree(root: string): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        // A skill link counts as one entry, as the plan lists it.
        files.set(full, `symlink:${await fs.readlink(full)}`);
      } else if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile()) {
        files.set(full, await fs.readFile(full, 'utf-8'));
      }
    }
  }
  await walk(root);
  return files;
}

function diffTrees(
  before: Map<string, string>,
  after: Map<string, string>,
  projectPath: string
): Array<{ path: string; action: 'add' | 'update' | 'delete' }> {
  const changes: Array<{ path: string; action: 'add' | 'update' | 'delete' }> = [];
  const rel = (file: string) => path.relative(projectPath, file).split(path.sep).join('/');

  for (const [file, content] of after) {
    if (!before.has(file)) {
      changes.push({ path: rel(file), action: 'add' });
    } else if (before.get(file) !== content) {
      changes.push({ path: rel(file), action: 'update' });
    }
  }
  for (const file of before.keys()) {
    if (!after.has(file)) {
      changes.push({ path: rel(file), action: 'delete' });
    }
  }
  return changes.sort((a, b) => a.path.localeCompare(b.path));
}

function withoutTool(changes: UpdatePlanChange[]) {
  return changes
    .map(({ path: filePath, action }) => ({ path: filePath, action }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

describe('openspec update --dry-run', () => {
  let testDir: string;

  /**
   * A Kimi install from before Kimi Code's rename: its skills in `.kimi/`,
   * where releases before 2.0 wrote them, and Kimi not yet listed as set up.
   */
  async function legacyKimiInstall(): Promise<void> {
    await new InitCommand({ tools: 'kimi', force: true }).execute(testDir);
    const shared = path.join(testDir, '.agents', 'skills');
    for (const entry of await fs.readdir(shared)) {
      if (!entry.startsWith('sa-')) continue;
      await fs.mkdir(path.join(testDir, '.kimi', 'skills', entry), { recursive: true });
      await fs.copyFile(
        path.join(shared, entry, 'SKILL.md'),
        path.join(testDir, '.kimi', 'skills', entry, 'SKILL.md')
      );
    }
    const listPath = path.join(shared, '.openspec-target');
    const listed = (await fs.readFile(listPath, 'utf-8')).split('\n').filter((id) => id && id !== 'kimi');
    await fs.writeFile(listPath, listed.map((id) => `${id}\n`).join(''));
  }
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(async () => {
    originalEnv = { ...process.env };
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openspec-dry-run-'));
    process.env.CODEX_HOME = path.join(testDir, 'codex-home');
    process.env.HOME = path.join(testDir, 'home');
    process.env.USERPROFILE = path.join(testDir, 'home');
    process.env.XDG_CONFIG_HOME = path.join(testDir, 'xdg-config');
    await writeGlobalConfig({ profile: 'core', delivery: 'both' });
    confirmMock.mockReset();
    vi.restoreAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await new InitCommand({ tools: 'claude', force: true }).execute(testDir);
  });

  afterEach(async () => {
    process.env = originalEnv;
    vi.restoreAllMocks();
    await fs.rm(testDir, { recursive: true, force: true });
  });

  /**
   * The contract: the plan lists exactly what a real update then changes.
   */
  async function expectPlanMatchesRealUpdate(
    options: { force?: boolean } = {}
  ): Promise<UpdatePlanChange[]> {
    return (await expectFullPlanMatchesRealUpdate(options)).changes;
  }

  /**
   * The same contract, including failures: a tool the real update fails on is
   * one the plan reports in `failures`, and the files either side of the
   * failure are the ones the real update leaves.
   */
  async function expectFullPlanMatchesRealUpdate(options: { force?: boolean } = {}) {
    const before = await snapshotTree(testDir);

    const plan = await new UpdateCommand({ ...options, dryRun: true }).plan(testDir);

    // A dry run writes nothing.
    expect(await snapshotTree(testDir)).toEqual(before);

    let realError: Error | undefined;
    try {
      await new UpdateCommand(options).execute(testDir);
    } catch (error) {
      realError = error as Error;
    }
    const after = await snapshotTree(testDir);

    expect(withoutTool(plan.changes)).toEqual(diffTrees(before, after, testDir));
    const failedTools = realError?.message.match(/^OpenSpec update failed for: (.*)$/u)?.[1];
    expect(new Set(plan.failures.map((failure) => failure.tool)).size).toBe(
      failedTools ? failedTools.split(', ').length : 0
    );
    if (!failedTools && realError) throw realError;
    return plan;
  }

  // SpecAgile: the former openspec/ layout (src/core/fork/layout-migration.ts).
  describe('a project with the former layout', () => {
    /** The initialized project, as SpecAgile 2.1 kept it: everything in openspec/. */
    async function toFormerLayout(): Promise<void> {
      const former = path.join(testDir, 'openspec');
      await fs.mkdir(former);
      await fs.rename(path.join(testDir, 'specs'), path.join(former, 'specs'));
      await fs.rename(path.join(testDir, 'changes'), path.join(former, 'changes'));
      await fs.mkdir(path.join(former, 'changes', 'add-login'));
      await fs.writeFile(path.join(former, 'changes', 'add-login', 'proposal.md'), '# add-login\n');
      for (const entry of await fs.readdir(getToolDir(testDir))) {
        await fs.rename(path.join(getToolDir(testDir), entry), path.join(former, entry));
      }
      await fs.rmdir(getToolDir(testDir));
    }

    it('plans the move exactly as the real update makes it', async () => {
      await toFormerLayout();

      const plan = await expectFullPlanMatchesRealUpdate();

      expect(plan.changes).toContainEqual(expect.objectContaining({ path: 'openspec/changes/add-login/proposal.md', action: 'delete' }));
      expect(plan.changes).toContainEqual(expect.objectContaining({ path: 'changes/add-login/proposal.md', action: 'add' }));
      const note = plan.notes.find((entry) => entry.code === 'layout-migration');
      expect(note?.message).toContain('openspec/specs/ → specs/');
      expect(note?.message).toContain('openspec/changes/ → changes/');
      expect(formatUpdatePlan(plan)).toContain('Update would move the former layout');
    });

    it('reports a specs/ folder in the way as the plan failure, and changes nothing', async () => {
      await toFormerLayout();
      await fs.mkdir(path.join(testDir, 'specs'));
      await fs.writeFile(path.join(testDir, 'specs', 'login.test.ts'), 'test\n');
      const before = await snapshotTree(testDir);

      const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);

      expect(await snapshotTree(testDir)).toEqual(before);
      expect(plan.changes).toEqual([]);
      expect(plan.failures).toEqual([
        expect.objectContaining({ tool: 'specagile', error: expect.stringContaining('specs/ already exists with content') }),
      ]);
      expect(formatUpdatePlan(plan)).toContain('Would fail: specagile (Cannot move openspec/');
    });
  });

  // #2089: the deprecation notice is progress output, so a dry run, which
  // prints only its plan, keeps it out.
  it('prints no command deprecation notice while planning', async () => {
    const log = vi.mocked(console.log);
    log.mockClear();
    await new UpdateCommand({ dryRun: true }).plan(testDir);
    expect(log.mock.calls.flat().join('\n')).not.toContain('Command files are deprecated');
  });

  it('plans nothing for a fresh install', async () => {
    const changes = await expectPlanMatchesRealUpdate();
    expect(changes).toEqual([]);
  });

  it('plans an update for a skill file that drifted from the generated content', async () => {
    const skillFile = path.join(testDir, '.claude', 'skills', 'sa-propose', 'SKILL.md');
    await fs.writeFile(skillFile, 'hand-edited\n');

    const changes = await expectPlanMatchesRealUpdate();

    const copied = process.platform === 'win32';
    expect(changes).toContainEqual({
      path: copied ? '.claude/skills/sa-propose/SKILL.md' : '.agents/skills/sa-propose/SKILL.md',
      action: 'update',
      tool: copied ? 'claude' : 'openspec',
    });
  });

  /**
   * The project as a core install from before verify joined the core profile
   * left it: the beforeEach init installs sa-audit, so take it out again.
   */
  async function withoutSaAudit(): Promise<void> {
    await fs.rm(path.join(testDir, '.claude', 'skills', 'sa-audit'), { recursive: true, force: true });
    await fs.rm(path.join(testDir, '.agents', 'skills', 'sa-audit'), { recursive: true, force: true });
  }

  // SpecAgile: verify joined the core profile after 7.0.
  it('plans sa-audit, and nothing else, for a core project without it', async () => {
    await withoutSaAudit();
    const before = await snapshotTree(testDir);

    const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);

    expect(formatUpdatePlan(plan)).toContain('sa-audit');
    expect(await snapshotTree(testDir)).toEqual(before);
    await expect(fs.access(path.join(testDir, '.agents', 'skills', 'sa-audit'))).rejects.toThrow();

    // The real update adds sa-audit and leaves the other skills as they were.
    const changes = await expectPlanMatchesRealUpdate();
    expect([...changes].sort((a, b) => a.path.localeCompare(b.path))).toEqual([
      { path: '.agents/skills/sa-audit/SKILL.md', action: 'add', tool: 'openspec' },
      {
        path: process.platform === 'win32' ? '.claude/skills/sa-audit/SKILL.md' : '.claude/skills/sa-audit',
        action: 'add',
        tool: 'claude',
      },
    ]);
  });

  // SpecAgile: verify installed as sa-verify from 2.1.1 to 6.0.0.
  it('plans the removal of an untouched sa-verify and the install of sa-audit, changing nothing', async () => {
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose', 'explore', 'specify', 'plan', 'tasks', 'apply', 'update', 'sync', 'archive', 'verify'] });
    await withoutSaAudit();
    const released = await fs.readFile(
      path.join(__dirname, '..', 'fixtures', 'former-sa-skills', 'v6.0.0', 'sa-verify', 'SKILL.md'),
      'utf-8'
    );
    const sharedSaVerify = path.join(testDir, '.agents', 'skills', 'sa-verify');
    await fs.mkdir(sharedSaVerify, { recursive: true });
    await fs.writeFile(path.join(sharedSaVerify, 'SKILL.md'), released);
    // Claude's spot as 6.0.0 left it: a copy on Windows, a link elsewhere.
    const claudeSaVerify = path.join(testDir, '.claude', 'skills', 'sa-verify');
    if (process.platform === 'win32') {
      await fs.mkdir(claudeSaVerify, { recursive: true });
      await fs.writeFile(path.join(claudeSaVerify, 'SKILL.md'), released);
    } else {
      await fs.symlink(path.join('..', '..', '.agents', 'skills', 'sa-verify'), claudeSaVerify, 'dir');
    }
    const before = await snapshotTree(testDir);

    const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);

    expect(plan.changes).toContainEqual(
      expect.objectContaining({ path: '.agents/skills/sa-verify/SKILL.md', action: 'delete' })
    );
    expect(plan.changes).toContainEqual(
      expect.objectContaining({ path: '.agents/skills/sa-audit/SKILL.md', action: 'add' })
    );
    const report = formatUpdatePlan(plan);
    expect(report).toContain('sa-verify');
    expect(report).toContain('sa-audit');
    expect(await snapshotTree(testDir)).toEqual(before);
    await expect(fs.access(path.join(testDir, '.agents', 'skills', 'sa-audit'))).rejects.toThrow();

    // And the real update does what the plan said.
    await expectPlanMatchesRealUpdate();
  });

  // SpecAgile: the workflows the fork retired (src/core/fork/retired-workflows.ts).
  describe('with retired workflows', () => {
    const retiredNotes = (plan: { notes: { code: string; message: string }[] }) =>
      plan.notes.filter((note) => note.code === 'retired-workflows');

    it('notes the ones in the profile, and plans neither their skills nor a config change', async () => {
      await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose', 'ff', 'apply'] });
      const config = await fs.readFile(getGlobalConfigPath(), 'utf-8');

      const plan = await expectFullPlanMatchesRealUpdate();

      expect(retiredNotes(plan)).toHaveLength(1);
      expect(retiredNotes(plan)[0].message).toContain('ff (use sa-propose)');
      expect(formatUpdatePlan(plan)).toContain('Note: Your custom profile has 1 workflow that no longer exists in SpecAgile');
      expect(plan.changes.map((change) => change.path).join('\n')).not.toMatch(/sa-ff-change|config\.json/);
      expect(await fs.readFile(getGlobalConfigPath(), 'utf-8')).toBe(config);

      // Nothing left to change: the note stays, and the plan is empty.
      const again = await expectFullPlanMatchesRealUpdate();
      expect(again.changes).toEqual([]);
      expect(retiredNotes(again)).toHaveLength(1);
    });

    it('has no note for the core profile, whatever list is stored', async () => {
      await writeGlobalConfig({ profile: 'core', delivery: 'both', workflows: ['propose', 'new'] });

      expect(retiredNotes(await expectFullPlanMatchesRealUpdate())).toEqual([]);
    });

    it('plans the removal of an installed one and leaves it in place', async () => {
      const shared = path.join(testDir, '.agents', 'skills', 'sa-bulk-archive-change', 'SKILL.md');
      await fs.mkdir(path.dirname(shared), { recursive: true });
      await fs.writeFile(shared, 'name: sa-bulk-archive-change\n');

      const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);

      expect(plan.changes).toEqual([
        { path: '.agents/skills/sa-bulk-archive-change/SKILL.md', action: 'delete', tool: 'openspec' },
      ]);
      expect(await fs.readFile(shared, 'utf-8')).toBe('name: sa-bulk-archive-change\n');
      await expectPlanMatchesRealUpdate();
    });
  });

  it('plans additions for newly selected workflows', async () => {
    await withoutSaAudit();
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: [...ALL_WORKFLOWS] });

    const changes = await expectPlanMatchesRealUpdate();

    // The shared skill, and Claude's link to it.
    expect(changes).toContainEqual({
      path: '.agents/skills/sa-audit/SKILL.md',
      action: 'add',
      tool: 'openspec',
    });
    expect(changes).toContainEqual({
      path: process.platform === 'win32' ? '.claude/skills/sa-audit/SKILL.md' : '.claude/skills/sa-audit',
      action: 'add',
      tool: 'claude',
    });
    expect(changes.every((change) => ['claude', 'openspec'].includes(change.tool))).toBe(true);
  });

  it('plans deletions for deselected workflows', async () => {
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose'] });

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes).toContainEqual({
      path: '.agents/skills/sa-archive/SKILL.md',
      action: 'delete',
      tool: 'openspec',
    });
    expect(changes).toContainEqual({
      path: process.platform === 'win32' ? '.claude/skills/sa-archive/SKILL.md' : '.claude/skills/sa-archive',
      action: 'delete',
      tool: 'claude',
    });
  });

  it('plans deletions for the command files 1.x left, under any delivery setting', async () => {
    await write1xCommands(testDir, 'claude');
    await writeGlobalConfig({ profile: 'core', delivery: 'both' });

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes).toContainEqual({
      path: '.claude/commands/opsx/propose.md',
      action: 'delete',
      tool: 'claude',
    });
  });

  // #2087: a command file the user edited is kept, so the plan must not list
  // it as a deletion, and must still list the generated ones it removes.
  it('plans to keep an edited command file while removing the generated ones', async () => {
    await write1xCommands(testDir, 'claude');
    const edited = path.join(testDir, '.claude', 'commands', 'opsx', 'apply.md');
    await fs.writeFile(edited, `${await fs.readFile(edited, 'utf-8')}\nMy own note.\n`);
    await writeGlobalConfig({ profile: 'core', delivery: 'skills' });

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes).toContainEqual({ path: '.claude/commands/opsx/propose.md', action: 'delete', tool: 'claude' });
    expect(changes.map((change) => change.path)).not.toContain('.claude/commands/opsx/apply.md');
    expect(await fs.readFile(edited, 'utf-8')).toContain('My own note.');
  });

  it('previews a project-scoped MiniMax refresh without changing the working copy', async () => {
    await new InitCommand({ tools: 'minimax-code', force: true }).execute(testDir);
    const skill = path.join(testDir, '.minimax/skills/sa-propose/SKILL.md');
    await fs.writeFile(skill, 'hand-edited');
    const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);
    expect(plan.changes.some(change => change.path.includes('sa-propose'))).toBe(true);
    expect(await fs.readFile(skill, 'utf8')).toBe('hand-edited');
  });

  it('plans the Copilot cloud file a real update refreshes', async () => {
    // A project from before the cloud-file opt-in: the managed setup-steps file
    // is present in its old form, and update keeps it current.
    await new InitCommand({ tools: 'github-copilot', force: true }).execute(testDir);
    const setupSteps = path.join(testDir, '.github', 'workflows', 'copilot-setup-steps.yml');
    await fs.mkdir(path.dirname(setupSteps), { recursive: true });
    // SpecAgile: the file as an earlier OpenSpec release wrote it.
    await fs.writeFile(
      setupSteps,
      generateCopilotSetupSteps()
        .replace(/^# Generated by OpenSpec for GitHub Copilot coding agent support\.\n\n/u, '')
        .replace('npm install -g specagile', 'npm install -g @fission-ai/openspec')
        .replace('run: specagile --version', 'run: openspec --version')
    );

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: '.github/workflows/copilot-setup-steps.yml',
      action: 'update',
      tool: 'github-copilot',
    });
  });

  it('plans the Copilot cloud files an opt-out removes', async () => {
    await new InitCommand({ tools: 'github-copilot', force: true, copilotCloud: true }).execute(
      testDir
    );
    await persistCopilotCloudOptIn(testDir, false);

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: '.github/agents/specagile.agent.md',
      action: 'delete',
      tool: 'github-copilot',
    });
  });

  // SpecAgile: the agent SpecAgile 4.0.0 wrote at .github/agents/openspec.agent.md.
  describe('the former Copilot agent', () => {
    async function writeFormer(content: string): Promise<void> {
      const formerPath = path.join(testDir, '.github', 'agents', 'openspec.agent.md');
      await fs.mkdir(path.dirname(formerPath), { recursive: true });
      await fs.writeFile(formerPath, content);
    }

    it('plans its move to specagile.agent.md', async () => {
      await new InitCommand({ tools: 'github-copilot', force: true }).execute(testDir);
      await writeFormer(SPECAGILE_4_0_0_AGENT);

      const plan = await expectFullPlanMatchesRealUpdate();

      expect(plan.changes).toContainEqual({
        path: '.github/agents/openspec.agent.md',
        action: 'delete',
        tool: 'github-copilot',
      });
      expect(plan.changes).toContainEqual({
        path: '.github/agents/specagile.agent.md',
        action: 'add',
        tool: 'github-copilot',
      });
      expect(plan.notes.map((note) => note.code)).not.toContain('kept-former-copilot-agent');
    });

    it('notes an edited one it keeps', async () => {
      await new InitCommand({ tools: 'github-copilot', force: true, copilotCloud: true }).execute(
        testDir
      );
      await writeFormer(`${SPECAGILE_4_0_0_AGENT}\nOur own note.\n`);

      const plan = await expectFullPlanMatchesRealUpdate({ force: true });

      expect(plan.changes.map((change) => change.path)).not.toContain(
        '.github/agents/openspec.agent.md'
      );
      expect(plan.notes).toContainEqual({
        code: 'kept-former-copilot-agent',
        message: `Kept ${path.join('.github', 'agents', 'openspec.agent.md')}: you edited it. SpecAgile's Copilot agent is now ${path.join('.github', 'agents', 'specagile.agent.md')}.`,
      });
    });
  });

  it('plans the Copilot cloud files left behind once Copilot is no longer configured', async () => {
    await new InitCommand({ tools: 'github-copilot', force: true, copilotCloud: true }).execute(
      testDir
    );
    await fs.rm(path.join(testDir, '.github', 'skills'), { recursive: true, force: true });
    await fs.rm(path.join(testDir, '.github', 'prompts'), { recursive: true, force: true });
    // Copilot's skills are in the shared folder: taking it off the list of
    // tools set up here is what leaves it unconfigured.
    await fs.writeFile(path.join(testDir, '.agents', 'skills', '.openspec-target'), 'claude\n');

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes).toContainEqual({
      path: '.github/workflows/copilot-setup-steps.yml',
      action: 'delete',
      tool: 'github-copilot',
    });
  });

  it('plans a forced upgrade of tools found only in legacy artifacts, and their cleanup', async () => {
    // Cursor is not configured; only its pre-opsx command remains. A forced
    // update sets Cursor up and removes the legacy files. The plan has to list
    // both, from the same code path.
    const legacyBlock = '<!-- OPENSPEC:START -->\nold instructions\n<!-- OPENSPEC:END -->\n';
    await fs.mkdir(path.join(testDir, '.cursor', 'commands'), { recursive: true });
    await fs.writeFile(
      path.join(testDir, '.cursor', 'commands', 'openspec-proposal.md'),
      legacyBlock
    );
    await fs.writeFile(path.join(testDir, 'CLAUDE.md'), `# Project\n\n${legacyBlock}`);
    await fs.writeFile(path.join(getToolDir(testDir), 'AGENTS.md'), 'legacy agents\n');

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    // Cursor reads the shared copy Claude already has; it gets a place on the
    // list of tools set up here, and no command files (2.0 writes none).
    expect(changes.some((change) => change.path.startsWith('.cursor/commands/opsx'))).toBe(false);
    expect(changes).toContainEqual({
      path: '.agents/skills/.openspec-target',
      action: 'update',
      tool: 'openspec',
    });
    expect(changes.some((change) => change.path.startsWith('.cursor/skills/'))).toBe(false);
    expect(changes).toContainEqual({
      path: '.cursor/commands/openspec-proposal.md',
      action: 'delete',
      tool: 'openspec',
    });
    expect(changes).toContainEqual({ path: 'CLAUDE.md', action: 'update', tool: 'openspec' });
    expect(changes).toContainEqual({
      path: `${RELATIVE_TOOL_DIR}/AGENTS.md`,
      action: 'delete',
      tool: 'openspec',
    });
  });

  it('plans legacy Antigravity and Codex joining the one shared folder, as a real update does', async () => {
    // Both legacy tools read .agents/skills. There is no owner to pick: both
    // are added to the list of tools set up here, beside Claude.
    const antigravityLegacy = path.join(testDir, '.agent', 'workflows', 'openspec-propose.md');
    const codexLegacy = path.join(testDir, '.codex', 'prompts', 'openspec-propose.md');
    await fs.mkdir(path.dirname(antigravityLegacy), { recursive: true });
    await fs.mkdir(path.dirname(codexLegacy), { recursive: true });
    await fs.writeFile(antigravityLegacy, 'legacy Antigravity command');
    await fs.writeFile(codexLegacy, 'legacy Codex prompt');

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: '.agents/skills/.openspec-target',
      action: 'update',
      tool: 'openspec',
    });
  });

  it('plans a forced cleanup of a configured tool\'s legacy commands without re-adding the tool', async () => {
    const legacyDir = path.join(testDir, '.claude', 'commands', 'openspec');
    await fs.mkdir(legacyDir, { recursive: true });
    await fs.writeFile(
      path.join(legacyDir, 'proposal.md'),
      '<!-- OPENSPEC:START -->\nold command\n<!-- OPENSPEC:END -->\n'
    );
    await fs.writeFile(path.join(legacyDir, 'notes.md'), 'mine\n');

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: '.claude/commands/openspec/proposal.md',
      action: 'delete',
      tool: 'openspec',
    });
    expect(changes.map((change) => change.path)).not.toContain('.claude/commands/openspec/notes.md');
  });

  it('plans Codex workflows inferred from legacy prompt names in a forced upgrade', async () => {
    await writeGlobalConfig({ profile: 'core', delivery: 'skills' });
    const promptDir = path.join(process.env.CODEX_HOME!, 'prompts');
    await fs.mkdir(promptDir, { recursive: true });
    await fs.writeFile(path.join(promptDir, 'opsx-archive.md'), releasedCodexPrompt('opsx-archive.md'));

    await expectPlanMatchesRealUpdate({ force: true });
  });

  it('plans the global Codex prompts a forced update retires once their skills exist', async () => {
    // The prompts are removed only after the replacement skills are written,
    // which in a dry run exist only in the plan.
    await writeGlobalConfig({ profile: 'core', delivery: 'skills' });
    const promptDir = path.join(process.env.CODEX_HOME!, 'prompts');
    await fs.mkdir(promptDir, { recursive: true });
    await fs.writeFile(path.join(promptDir, 'opsx-explore.md'), releasedCodexPrompt('opsx-explore.md'));
    await fs.writeFile(path.join(promptDir, 'personal-notes.md'), 'user');

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: 'codex-home/prompts/opsx-explore.md',
      action: 'delete',
      tool: 'openspec',
    });
    expect(changes.map((change) => change.path)).not.toContain('codex-home/prompts/personal-notes.md');
  });

  it('lists the file naming the tools set up here that it would write', async () => {
    // Every tool's skills share `.agents/skills`, so the update records which
    // tools are set up in a file there. It goes through the same write seam,
    // and a preview that skipped it would under-report.
    await new InitCommand({ tools: 'codex', force: true }).execute(testDir);
    await fs.rm(path.join(testDir, '.agents', 'skills', '.openspec-target'), { force: true });

    // Nothing has drifted, so force the refresh the marker is written during.
    const plan = await new UpdateCommand({ dryRun: true, force: true }).plan(testDir);

    expect(plan.changes).toContainEqual({
      path: '.agents/skills/.openspec-target',
      action: 'add',
      tool: 'openspec',
    });
  });

  it('keeps a skill link the user pointed elsewhere, and never touches what it points at', async () => {
    // OpenSpec's links point at the shared copy. One pointing anywhere else is
    // the user's: deselecting the skill removes the shared copy, not the link
    // and never the files behind it.
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose'] });
    const skills = path.join(testDir, '.claude', 'skills');
    const real = path.join(testDir, 'elsewhere', 'sa-archive');
    await fs.mkdir(real, { recursive: true });
    await fs.writeFile(path.join(real, 'SKILL.md'), 'kept\n');
    await fs.rm(path.join(skills, 'sa-archive'), { recursive: true, force: true });
    // A junction needs no privilege on Windows, and Node reports it as a link.
    await fs.symlink(real, path.join(skills, 'sa-archive'), 'junction');

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes).toContainEqual({
      path: '.agents/skills/sa-archive/SKILL.md',
      action: 'delete',
      tool: 'openspec',
    });
    const paths = changes.map((change) => change.path);
    expect(paths).toContain('.claude/skills/sa-archive');
    expect(paths).not.toContain('elsewhere/sa-archive/SKILL.md');
    await expect(fs.lstat(path.join(skills, 'sa-archive'))).rejects.toThrow();
    expect(await fs.readFile(path.join(real, 'SKILL.md'), 'utf-8')).toBe('kept\n');
  });

  it('plans the skill written where a selected skill\'s link pointed elsewhere as new', async () => {
    // The skill stays selected, so the update puts it back in place of the
    // link: a new link, or on Windows a new copy. The file the old link
    // reached is left alone, so the plan cannot call the write an update.
    const skills = path.join(testDir, '.claude', 'skills');
    const real = path.join(testDir, 'elsewhere', 'sa-archive');
    await fs.mkdir(real, { recursive: true });
    await fs.writeFile(path.join(real, 'SKILL.md'), 'kept\n');
    await fs.rm(path.join(skills, 'sa-archive'), { recursive: true, force: true });
    await fs.symlink(real, path.join(skills, 'sa-archive'), 'junction');

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes.map((change) => change.path)).toContain('.claude/skills/sa-archive');
    expect(changes).not.toContainEqual(expect.objectContaining({ path: '.claude/skills/sa-archive/SKILL.md', action: 'update' }));
    expect(await fs.readFile(path.join(real, 'SKILL.md'), 'utf-8')).toBe('kept\n');
  });

  it('never prompts, and says the preview is partial, when legacy artifacts exist', async () => {
    // A pre-opsx Cursor command file (see LEGACY_SLASH_COMMAND_PATHS).
    await fs.mkdir(path.join(testDir, '.cursor', 'commands'), { recursive: true });
    await fs.writeFile(
      path.join(testDir, '.cursor', 'commands', 'openspec-proposal.md'),
      'legacy command\n'
    );

    const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);

    expect(confirmMock).not.toHaveBeenCalled();
    expect(plan.notes.map((note) => note.code)).toContain('legacy-artifacts');
  });

  it('matches a real non-interactive update that leaves legacy artifacts alone', async () => {
    await fs.mkdir(path.join(testDir, '.cursor', 'commands'), { recursive: true });
    await fs.writeFile(
      path.join(testDir, '.cursor', 'commands', 'openspec-proposal.md'),
      'legacy command\n'
    );
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose'] });

    await expectPlanMatchesRealUpdate();
  });

  // SpecAgile: no profile is inferred (see "SpecAgile identity" in FORK.md), so
  // a config without `profile` is left alone and `core` applies.
  it('plans no write of a global config that records no profile', async () => {
    // Workflows are installed, but no `profile` is recorded.
    await writeGlobalConfig({} as GlobalConfig);

    const changes = await expectPlanMatchesRealUpdate();

    const configPath = path
      .relative(testDir, getGlobalConfigPath())
      .split(path.sep)
      .join('/');
    expect(changes.map((change) => change.path)).not.toContain(configPath);
  });

  it('plans the move out of a renamed tool directory, and what the moved tool then gets', async () => {
    // Kimi Code moved from .kimi to .kimi-code. A real update moves the files
    // first, which is what makes Kimi detected at all.
    await legacyKimiInstall();

    const changes = await expectPlanMatchesRealUpdate();

    // The move empties .kimi; the moved copies match the shared one Kimi now
    // reads, so they don't stay in .kimi-code either. Kimi joins the list.
    expect(changes).toContainEqual({
      path: '.kimi/skills/sa-propose/SKILL.md',
      action: 'delete',
      tool: 'kimi',
    });
    expect(changes.some((change) => change.path.startsWith('.kimi-code/'))).toBe(false);
    expect(changes).toContainEqual({
      path: '.agents/skills/.openspec-target',
      action: 'update',
      tool: 'openspec',
    });
  });

  it('plans the move out of a renamed tool directory for a stale install', async () => {
    await legacyKimiInstall();
    const skill = path.join(testDir, '.kimi', 'skills', 'sa-propose', 'SKILL.md');
    await fs.writeFile(
      skill,
      (await fs.readFile(skill, 'utf-8')).replace(/generatedBy: .*/u, 'generatedBy: "0.0.1"')
    );
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose', 'apply'] });

    await expectPlanMatchesRealUpdate();
  });

  it('plans a consent-gated move as a non-interactive update makes it, and says so', async () => {
    // Windsurf became Devin Desktop. At a terminal the move is offered; without
    // one it is made, which is what the plan lists.
    // A 1.x Windsurf project: its workflows in .windsurf/, before the rebrand.
    await write1xCommands(testDir, 'devin', undefined, { from: '.devin', to: '.windsurf' });

    const before = await snapshotTree(testDir);
    const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);
    expect(plan.notes.map((note) => note.code)).toContain('legacy-tool-directories');
    await new UpdateCommand().execute(testDir);
    expect(withoutTool(plan.changes)).toEqual(
      diffTrees(before, await snapshotTree(testDir), testDir)
    );
    expect(plan.changes.some((change) => change.path.startsWith('.windsurf/'))).toBe(true);
  });

  it('plans a legacy-only install whose config predates profiles', async () => {
    // The real update moves Kimi's files first, then the profile migration
    // scans the moved tree. The plan has to scan the same tree.
    await legacyKimiInstall();
    await fs.rm(path.join(testDir, '.claude'), { recursive: true, force: true });
    await fs.rm(path.join(testDir, '.kimi', 'skills', 'sa-explore'), {
      recursive: true,
      force: true,
    });
    await writeGlobalConfig({} as GlobalConfig);

    await expectPlanMatchesRealUpdate();
  });

  it('plans a moved skill that the profile then deselects as gone, not added', async () => {
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: [...ALL_WORKFLOWS] });
    await legacyKimiInstall();
    await writeGlobalConfig({ profile: 'custom', delivery: 'both', workflows: ['propose'] });

    const changes = await expectPlanMatchesRealUpdate();

    expect(changes.map((change) => change.path)).not.toContain(
      '.kimi-code/skills/sa-audit/SKILL.md'
    );
  });

  it('plans the legacy copies an Antigravity after-generation move drops', async () => {
    await new InitCommand({ tools: 'antigravity', force: true }).execute(testDir);
    const current = path.join(testDir, '.agents', 'skills', 'sa-propose', 'SKILL.md');
    const legacy = path.join(testDir, '.agent', 'skills', 'sa-propose', 'SKILL.md');
    await fs.mkdir(path.dirname(legacy), { recursive: true });
    await fs.copyFile(current, legacy);

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: '.agent/skills/sa-propose/SKILL.md',
      action: 'delete',
      tool: 'antigravity',
    });
  });

  it('plans the legacy copies an after-generation move drops', async () => {
    // Codex reads the shared .agents root now. Once the current skills are
    // generated, an identical legacy .codex copy is redundant and removed; a
    // divergent one is kept and reported.
    await new InitCommand({ tools: 'codex', force: true }).execute(testDir);
    const agents = path.join(testDir, '.agents', 'skills');
    const codex = path.join(testDir, '.codex', 'skills');
    await fs.mkdir(path.join(codex, 'sa-propose'), { recursive: true });
    await fs.copyFile(
      path.join(agents, 'sa-propose', 'SKILL.md'),
      path.join(codex, 'sa-propose', 'SKILL.md')
    );
    await fs.mkdir(path.join(codex, 'sa-explore'), { recursive: true });
    await fs.writeFile(path.join(codex, 'sa-explore', 'SKILL.md'), 'customized\n');

    const changes = await expectPlanMatchesRealUpdate({ force: true });

    expect(changes).toContainEqual({
      path: '.codex/skills/sa-propose/SKILL.md',
      action: 'delete',
      tool: 'codex',
    });
    expect(changes.map((change) => change.path)).not.toContain(
      '.codex/skills/sa-explore/SKILL.md'
    );
  });

  it('stops planning a tool where the real write would fail, as the real update stops', async () => {
    // A directory where a SKILL.md belongs: the real write fails with EISDIR
    // and the tool's remaining files are never written. A plan that recorded
    // the write would list them.
    const blocked = path.join(testDir, '.claude', 'skills', 'sa-explore', 'SKILL.md');
    await fs.rm(blocked);
    await fs.mkdir(blocked);
    await fs.writeFile(path.join(blocked, 'x'), 'x');

    const plan = await expectFullPlanMatchesRealUpdate({ force: true });

    expect(plan.failures).toEqual([]);
    expect(await fs.readFile(blocked, 'utf8')).toContain('name: sa-explore');
  });

  it('keeps and lists what a legacy move leaves that is not OpenSpec\'s to replace', async () => {
    // The move happens before generation, so its files land in .kimi-code. A
    // folder where a SKILL.md belongs is not a copy OpenSpec wrote, so it
    // stays there, and Kimi still uses the shared copy.
    await legacyKimiInstall();
    const blocked = path.join(testDir, '.kimi', 'skills', 'sa-explore', 'SKILL.md');
    await fs.rm(blocked);
    await fs.mkdir(blocked);
    await fs.writeFile(path.join(blocked, 'x'), 'x');

    const plan = await expectFullPlanMatchesRealUpdate();

    expect(plan.failures).toEqual([]);
    expect(await fs.readFile(path.join(testDir, '.agents/skills/sa-explore/SKILL.md'), 'utf8')).toContain('name: sa-explore');
  });

  it('reports a tool the forced legacy upgrade fails on, and still plans the rest', async () => {
    await new InitCommand({ tools: 'cursor', force: true }).execute(testDir);
    // A pre-1.0 Claude command, so the forced update sets Claude up.
    await fs.mkdir(path.join(testDir, '.claude', 'commands', 'openspec'), { recursive: true });
    await fs.writeFile(
      path.join(testDir, '.claude', 'commands', 'openspec', 'proposal.md'),
      '<!-- OPENSPEC:START -->\nold\n<!-- OPENSPEC:END -->\n'
    );
    // A file where Claude's skills folder belongs, so setting Claude up fails.
    await fs.rm(path.join(testDir, '.claude', 'skills'), { recursive: true, force: true });
    await fs.writeFile(path.join(testDir, '.claude', 'skills'), 'not a folder');

    const plan = await expectFullPlanMatchesRealUpdate({ force: true });

    expect(plan.failures.map((failure) => failure.tool)).toEqual(['claude']);
  });

  it('stops where a real update stops when a legacy upgrade fails in an unconfigured project', async () => {
    // No configured tools, so the real update runs the unconfigured-project
    // branch: it throws for the failed legacy upgrade before syncing Copilot
    // cloud files. The plan must stop there too, not plan their removal.
    // (Claude's skills are the shared copy, so both go to leave it unconfigured.)
    await fs.rm(path.join(testDir, '.claude'), { recursive: true, force: true });
    await fs.rm(path.join(testDir, '.agents'), { recursive: true, force: true });
    await fs.mkdir(path.join(testDir, '.cursor', 'commands'), { recursive: true });
    await fs.writeFile(
      path.join(testDir, '.cursor', 'commands', 'openspec-proposal.md'),
      '<!-- OPENSPEC:START -->\nold\n<!-- OPENSPEC:END -->\n'
    );
    // A file where the shared skills folder belongs: setting Cursor up fails
    // before anything is written, so the project stays unconfigured.
    await fs.mkdir(path.join(testDir, '.agents'), { recursive: true });
    await fs.writeFile(path.join(testDir, '.agents', 'skills'), 'not a folder');
    const setupSteps = path.join(testDir, '.github', 'workflows', 'copilot-setup-steps.yml');
    await fs.mkdir(path.dirname(setupSteps), { recursive: true });
    await fs.writeFile(setupSteps, generateCopilotSetupSteps());

    const plan = await expectFullPlanMatchesRealUpdate({ force: true });

    expect(plan.failures.map((failure) => failure.tool)).toEqual(['cursor']);
    expect(plan.changes.map((change) => change.path)).not.toContain(
      '.github/workflows/copilot-setup-steps.yml'
    );
  });

  it('refuses to plan without dryRun', async () => {
    await expect(new UpdateCommand().plan(testDir)).rejects.toThrow('dryRun: true');
  });
});

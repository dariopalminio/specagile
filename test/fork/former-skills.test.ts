import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

import { InitCommand } from '../../src/core/init.js';
import { UpdateCommand } from '../../src/core/update.js';
import { CORE_WORKFLOWS, type WorkflowId } from '../../src/core/profiles.js';
import {
  FORMER_SKILL_NAME_BY_WORKFLOW,
  RETIRED_SKILL_NAME_BY_WORKFLOW,
  SKILL_NAME_BY_WORKFLOW,
  formerSkillNames,
  type RetiredWorkflowId,
} from '../../src/core/fork/identity.js';
import {
  formatFormerSkillMigration,
  formerSkillsKeptMessage,
  migrateFormerSkills,
} from '../../src/core/fork/former-skills.js';
import { RETIRED_WORKFLOWS } from '../../src/core/fork/retired-workflows.js';
import { AI_TOOLS } from '../../src/core/config.js';
import { realFileOps } from '../../src/core/update-plan.js';
import { DISK_VIEW } from '../../src/core/file-view.js';
import {
  generateSkillContent,
  getSkillTemplates,
  getSkillTemplatesWithStoreText,
} from '../../src/core/shared/skill-generation.js';
import {
  getBulkArchiveChangeSkillTemplate,
  getContinueChangeSkillTemplate,
  getFfChangeSkillTemplate,
  getNewChangeSkillTemplate,
  getOnboardSkillTemplate,
  getVerifyChangeSkillTemplate,
  type SkillTemplate,
} from '../../src/core/templates/skill-templates.js';
import { transformToSharedSkillReferences } from '../../src/utils/command-references.js';
import type { GlobalConfig } from '../../src/core/global-config.js';
import { withUpstreamIdentity } from '../helpers/fork-identity.js';
import { getToolDir } from '../helpers/layout.js';

const mockState = {
  config: { featureFlags: {}, profile: 'core', delivery: 'both' } as GlobalConfig,
};

// Isolate from the machine's actual profile/delivery settings.
vi.mock('../../src/core/global-config.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/core/global-config.js')>();
  return {
    ...actual,
    getGlobalConfig: () => ({ ...mockState.config }),
    saveGlobalConfig: vi.fn(),
  };
});

const require = createRequire(import.meta.url);
const { version: VERSION } = require('../../package.json') as { version: string };
/** Upstream's templates of the workflows SpecAgile retired: what OpenSpec writes their skills with. */
const RETIRED_TEMPLATES: Record<RetiredWorkflowId, () => SkillTemplate> = {
  new: getNewChangeSkillTemplate,
  continue: getContinueChangeSkillTemplate,
  ff: getFfChangeSkillTemplate,
  'bulk-archive': getBulkArchiveChangeSkillTemplate,
  onboard: getOnboardSkillTemplate,
};
const RELEASED_SKILLS = path.join(__dirname, '..', 'fixtures', 'released-output', 'v1.16.0-claude-skills');
/** The sa-verify SKILL.md a SpecAgile release installed (2.1.2's text differs from 6.0.0's). */
const releasedSaVerify = (tag: 'v2.1.2' | 'v6.0.0') =>
  readFileSync(path.join(__dirname, '..', 'fixtures', 'former-sa-skills', tag, 'sa-verify', 'SKILL.md'), 'utf-8');

/**
 * SpecAgile renamed its skills from `openspec-*` to `sa-*`. A project set up
 * by OpenSpec (or by the fork before the rename) is migrated by `init` and
 * `update`: untouched former skills go, anything of the user's stays. One
 * case per scenario of specs/fork-skill-names/spec.md.
 */
describe('migration of skills under their former openspec-* names', () => {
  let testDir: string;
  let originalEnv: NodeJS.ProcessEnv;
  let logs: string[];

  const shared = (...parts: string[]) => path.join(testDir, '.agents', 'skills', ...parts);
  const claude = (...parts: string[]) => path.join(testDir, '.claude', 'skills', ...parts);
  const former = (workflow: WorkflowId | RetiredWorkflowId) => FORMER_SKILL_NAME_BY_WORKFLOW[workflow]!;
  const current = (workflow: WorkflowId) => SKILL_NAME_BY_WORKFLOW[workflow];
  /** The core workflows a former release installed (`tasks` came after the rename). */
  const FORMER_CORE = CORE_WORKFLOWS.filter((workflow) => formerSkillNames(workflow).length > 0);

  /**
   * The shared SKILL.md OpenSpec 2.0 wrote for a workflow: this version's text,
   * upstream's names. For verify that is upstream's own template: SpecAgile
   * writes sa-audit's text instead.
   */
  function upstreamSharedText(workflow: WorkflowId, installed: readonly string[] = CORE_WORKFLOWS): string {
    const template =
      workflow === 'verify'
        ? getVerifyChangeSkillTemplate()
        : getSkillTemplates(installed).find((candidate) => candidate.workflowId === workflow)!.template;
    return withUpstreamIdentity(generateSkillContent(template, VERSION, transformToSharedSkillReferences));
  }

  async function write(file: string, content: string): Promise<void> {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }

  /** A link the way OpenSpec makes one; a junction on Windows, which needs no privilege. */
  async function link(target: string, at: string): Promise<void> {
    await fs.mkdir(path.dirname(at), { recursive: true });
    await fs.symlink(target, at, process.platform === 'win32' ? 'junction' : 'dir');
  }

  /**
   * A project OpenSpec set up: the core skills shared under their former
   * names. With `openspec init --tools claude`, Claude's own folder holds
   * links to them or, where links could not be made, copies; `shared-only` is
   * `openspec init --tools agents`, whose tool reads the shared folder itself.
   */
  async function openspecProject(claudeSpots: 'links' | 'copies' | 'shared-only' = 'copies'): Promise<void> {
    await fs.mkdir(getToolDir(testDir), { recursive: true });
    for (const workflow of FORMER_CORE) {
      await write(shared(former(workflow), 'SKILL.md'), upstreamSharedText(workflow));
      if (claudeSpots === 'links') await link(shared(former(workflow)), claude(former(workflow)));
      if (claudeSpots === 'copies') await write(claude(former(workflow), 'SKILL.md'), upstreamSharedText(workflow));
    }
    await write(shared('.openspec-target'), claudeSpots === 'shared-only' ? 'agents\n' : 'claude own-files\n');
  }

  async function update(): Promise<string> {
    const spy = vi.spyOn(console, 'log');
    await new UpdateCommand().execute(testDir);
    const output = spy.mock.calls.map((call) => call.join(' ')).join('\n');
    spy.mockRestore();
    logs.push(output);
    return output;
  }

  const isLink = async (p: string) => {
    try {
      return (await fs.lstat(p)).isSymbolicLink();
    } catch {
      return false;
    }
  };

  beforeEach(async () => {
    originalEnv = { ...process.env };
    testDir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'specagile-former-skills-')));
    process.env.CODEX_HOME = path.join(testDir, 'codex-home');
    process.env.HOME = path.join(testDir, 'home');
    process.env.USERPROFILE = path.join(testDir, 'home');
    process.env.APPDATA = path.join(testDir, 'appdata');
    process.env.LOCALAPPDATA = path.join(testDir, 'localappdata');
    process.env.XDG_CONFIG_HOME = path.join(testDir, 'config');
    process.env.XDG_DATA_HOME = path.join(testDir, 'data');
    mockState.config = { featureFlags: {}, profile: 'core', delivery: 'both' };
    logs = [];
  });

  afterEach(async () => {
    process.env = originalEnv;
    vi.restoreAllMocks();
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('recognizes a project with only former skills as set up, and installs the sa-* skills', async () => {
    await openspecProject('copies');

    await update();

    for (const workflow of CORE_WORKFLOWS) {
      expect(existsSync(shared(current(workflow), 'SKILL.md')), current(workflow)).toBe(true);
      expect(existsSync(claude(current(workflow), 'SKILL.md')), current(workflow)).toBe(true);
    }
  });

  it('removes an untouched shared copy and OpenSpec link to it', async () => {
    await openspecProject('links');
    expect(await isLink(claude('openspec-propose'))).toBe(true);

    const output = await update();

    expect(existsSync(shared('openspec-propose'))).toBe(false);
    expect(await isLink(claude('openspec-propose'))).toBe(false);
    expect(existsSync(claude('openspec-propose'))).toBe(false);
    expect(existsSync(shared('sa-propose', 'SKILL.md'))).toBe(true);
    expect(existsSync(claude('sa-propose', 'SKILL.md'))).toBe(true);
    // Named, as in an up-to-date run.
    expect(output).toContain('former name (replaced by sa-*)');
    expect(output).toContain('.agents/skills/openspec-propose');
  });

  it('removes untouched copies made where links could not be, and their empty folders', async () => {
    await openspecProject('copies');

    await update();

    for (const workflow of FORMER_CORE) {
      expect(existsSync(claude(former(workflow))), former(workflow)).toBe(false);
      expect(existsSync(shared(former(workflow))), former(workflow)).toBe(false);
    }
    expect(existsSync(claude('sa-propose', 'SKILL.md'))).toBe(true);
  });

  it('removes a former skill whose workflow the profile no longer installs, without installing it', async () => {
    await openspecProject('shared-only');
    mockState.config = {
      featureFlags: {},
      profile: 'custom',
      delivery: 'both',
      workflows: CORE_WORKFLOWS.filter((workflow) => workflow !== 'update'),
    };

    await update();

    expect(existsSync(shared('openspec-update-change'))).toBe(false);
    expect(existsSync(shared('sa-update-change'))).toBe(false);
    expect(existsSync(shared('sa-propose', 'SKILL.md'))).toBe(true);
  });

  describe('the skills of the workflows SpecAgile retired', () => {
    /** openspec-<skill> exactly as OpenSpec 2.4.1 installs it. */
    const openspec241 = (workflow: RetiredWorkflowId) => {
      const text = withUpstreamIdentity(
        generateSkillContent(RETIRED_TEMPLATES[workflow](), '2.4.1', transformToSharedSkillReferences)
      );
      expect(text).toContain(`name: ${former(workflow)}\n`);
      return text;
    };

    it.each([
      ['links', 'LF'],
      ['copies', 'LF'],
      ['copies', 'CRLF'],
    ] as const)('removes the untouched ones of OpenSpec 2.4.1 (%s, %s), names them and installs nothing instead', async (spots, eol) => {
      await openspecProject(spots);
      for (const workflow of RETIRED_WORKFLOWS) {
        const text = eol === 'CRLF' ? openspec241(workflow).replace(/\n/g, '\r\n') : openspec241(workflow);
        await write(shared(former(workflow), 'SKILL.md'), text);
        if (spots === 'links') await link(shared(former(workflow)), claude(former(workflow)));
        else await write(claude(former(workflow), 'SKILL.md'), text);
      }

      const output = await update();

      const line = output.split('\n').find((entry) => entry.includes('of workflows SpecAgile no longer includes'));
      for (const workflow of RETIRED_WORKFLOWS) {
        expect(existsSync(shared(former(workflow))), workflow).toBe(false);
        expect(existsSync(claude(former(workflow))), workflow).toBe(false);
        expect(await isLink(claude(former(workflow))), workflow).toBe(false);
        expect(existsSync(shared(RETIRED_SKILL_NAME_BY_WORKFLOW[workflow])), workflow).toBe(false);
        expect(line, workflow).toContain(`.agents/skills/${former(workflow)}`);
      }
      expect(line).not.toContain('replaced by');
      expect(line).not.toContain('openspec-propose');
      // The rest are still said to be replaced, and none of these with them.
      const replaced = output.split('\n').find((entry) => entry.includes('(replaced by sa-*)'))!;
      expect(replaced).toContain('.agents/skills/openspec-propose');
      expect(replaced).not.toContain('openspec-onboard');
    });

    it('removes one a 1.x release wrote in the tool folder', async () => {
      await fs.mkdir(getToolDir(testDir), { recursive: true });
      for (const workflow of RETIRED_WORKFLOWS) {
        await write(
          claude(former(workflow), 'SKILL.md'),
          readFileSync(path.join(RELEASED_SKILLS, former(workflow), 'SKILL.md'), 'utf-8')
        );
      }

      await update();

      for (const workflow of RETIRED_WORKFLOWS) {
        expect(existsSync(claude(former(workflow))), workflow).toBe(false);
      }
      expect(existsSync(claude('sa-propose', 'SKILL.md'))).toBe(true);
    });

    it('keeps an edited one and reports it, without saying that a sa-* skill replaces it', async () => {
      await openspecProject('shared-only');
      const edited = `${openspec241('ff')}\nOur team step.\n`;
      await write(shared('openspec-ff-change', 'SKILL.md'), edited);

      const output = await update();

      expect(readFileSync(shared('openspec-ff-change', 'SKILL.md'), 'utf-8')).toBe(edited);
      const line = output.split('\n').find((entry) => entry.includes('.agents/skills/openspec-ff-change'))!;
      expect(line).toContain('Kept 1 skill of a workflow SpecAgile no longer includes');
      expect(line).not.toContain('sa-* skills replace');
      expect(existsSync(shared('sa-ff-change'))).toBe(false);
    });

    it('tells them apart from the replaced ones in every message', () => {
      const replaced = '.agents/skills/openspec-propose';
      const retired = '.agents/skills/openspec-new-change';

      expect(formatFormerSkillMigration({ removed: [retired], kept: [] })).toEqual([
        `Removed 1 unchanged OpenSpec skill of a workflow SpecAgile no longer includes: ${retired}.`,
      ]);
      expect(formatFormerSkillMigration({ removed: [replaced], kept: [] })).toEqual([
        `Removed 1 unchanged skill under its former name (replaced by sa-*): ${replaced}.`,
      ]);
      const [first, second, ...rest] = formerSkillsKeptMessage([replaced, retired]).split('\n');
      expect(first).toContain(replaced);
      expect(first).toContain('the sa-* skills replace it');
      expect(second).toContain(retired);
      expect(second).not.toContain('sa-*');
      expect(rest).toEqual([]);
    });
  });

  it('keeps the user files beside an untouched SKILL.md', async () => {
    await openspecProject('shared-only');
    await write(shared('openspec-explore', 'notes.md'), 'my notes');

    await update();

    expect(existsSync(shared('openspec-explore', 'SKILL.md'))).toBe(false);
    expect(readFileSync(shared('openspec-explore', 'notes.md'), 'utf-8')).toBe('my notes');
  });

  it('keeps and reports an edited former skill, and still installs sa-implement', async () => {
    await openspecProject('shared-only');
    const edited = `${upstreamSharedText('apply')}\nOur team step.\n`;
    await write(shared('openspec-apply-change', 'SKILL.md'), edited);

    const output = await update();

    expect(readFileSync(shared('openspec-apply-change', 'SKILL.md'), 'utf-8')).toBe(edited);
    expect(output).toContain('.agents/skills/openspec-apply-change');
    expect(output).toMatch(/Kept \d+ skill/);
    expect(existsSync(shared('sa-implement', 'SKILL.md'))).toBe(true);
  });

  it('keeps and reports a former skill written by a newer OpenSpec than SpecAgile knows', async () => {
    await openspecProject('shared-only');
    const newer = upstreamSharedText('propose').replace(
      'Propose a new OpenSpec change',
      'Propose a brand-new OpenSpec change (wording from a later release)'
    );
    expect(newer).not.toBe(upstreamSharedText('propose'));
    await write(shared('openspec-propose', 'SKILL.md'), newer);

    const output = await update();

    expect(readFileSync(shared('openspec-propose', 'SKILL.md'), 'utf-8')).toBe(newer);
    expect(output).toContain('.agents/skills/openspec-propose');
  });

  describe('a skill of OpenSpec 2.4.1, whose text teaches stores', () => {
    /** openspec-propose as OpenSpec 2.4.1 writes it: the fork takes the stores out of its own. */
    const openspecPropose = () => {
      const { template } = getSkillTemplatesWithStoreText().find(({ workflowId }) => workflowId === 'propose')!;
      const text = withUpstreamIdentity(generateSkillContent(template, '2.4.1', transformToSharedSkillReferences));
      expect(text).toContain('**Store selection:**');
      expect(text).toContain('--store <id>');
      return text;
    };

    it('is removed when it is not edited', async () => {
      await openspecProject('shared-only');
      await write(shared('openspec-propose', 'SKILL.md'), openspecPropose());

      await update();

      expect(existsSync(shared('openspec-propose'))).toBe(false);
      const installed = readFileSync(shared('sa-propose', 'SKILL.md'), 'utf-8');
      expect(installed).not.toMatch(/\bstores?\b/i);
    });

    // SpecAgile's own text of these two leaves out what they say about the
    // workflows it retired (src/core/fork/retired-workflows.ts).
    it.each([
      ['update', 'openspec-update-change', 'the continue workflow'],
      ['sync', 'openspec-sync-specs', 'bulk archive'],
    ] as const)('is removed when it is not edited, for %s, whose text names a retired workflow', async (workflow, name, phrase) => {
      const { template } = getSkillTemplatesWithStoreText().find(({ workflowId }) => workflowId === workflow)!;
      const written = withUpstreamIdentity(generateSkillContent(template, '2.4.1', transformToSharedSkillReferences));
      expect(written).toContain(`name: ${name}\n`);
      expect(written).toContain(phrase);
      await openspecProject('shared-only');
      await write(shared(name, 'SKILL.md'), written);

      await update();

      expect(existsSync(shared(name))).toBe(false);
      const installed = readFileSync(shared(current(workflow), 'SKILL.md'), 'utf-8');
      expect(installed).not.toMatch(/the continue workflow|bulk archive/i);
    });

    it('is kept and reported when it is edited', async () => {
      await openspecProject('shared-only');
      const edited = `${openspecPropose()}\nOur team step.\n`;
      await write(shared('openspec-propose', 'SKILL.md'), edited);

      const output = await update();

      expect(readFileSync(shared('openspec-propose', 'SKILL.md'), 'utf-8')).toBe(edited);
      expect(output).toContain('.agents/skills/openspec-propose');
    });
  });

  it("leaves the user's link to another place alone, without reporting it", async () => {
    await openspecProject('copies');
    // The user replaced Claude's copy with a link to their team's skill.
    await fs.rm(claude('openspec-propose'), { recursive: true });
    const elsewhere = path.join(testDir, 'team-skills', 'propose');
    await write(path.join(elsewhere, 'SKILL.md'), 'our team skill');
    await link(elsewhere, claude('openspec-propose'));

    const output = await update();

    expect(await isLink(claude('openspec-propose'))).toBe(true);
    expect(readFileSync(path.join(elsewhere, 'SKILL.md'), 'utf-8')).toBe('our team skill');
    expect(output).not.toContain('.claude/skills/openspec-propose');
  });

  it('never touches a user skill that only shares the prefix', async () => {
    await openspecProject('shared-only');
    await write(shared('openspec-helpers', 'SKILL.md'), 'my helpers');

    const output = await update();

    expect(readFileSync(shared('openspec-helpers', 'SKILL.md'), 'utf-8')).toBe('my helpers');
    expect(output).not.toContain('openspec-helpers');
  });

  it("never touches a user's openspec-tasks skill, and installs sa-tasks beside it", async () => {
    // `tasks` came after the rename: `openspec-tasks` was never installed, so
    // it is the user's even when its text is what the tasks template says
    // with upstream's names.
    await openspecProject('shared-only');
    const lookalike = upstreamSharedText('tasks');
    expect(lookalike).toContain('name: openspec-tasks');
    await write(shared('openspec-tasks', 'SKILL.md'), lookalike);

    const output = await update();

    expect(readFileSync(shared('openspec-tasks', 'SKILL.md'), 'utf-8')).toBe(lookalike);
    expect(output).not.toContain('openspec-tasks');
    expect(existsSync(shared(current('tasks'), 'SKILL.md'))).toBe(true);
  });

  it('removes an untouched copy a 1.x release wrote in the tool folder', async () => {
    await fs.mkdir(getToolDir(testDir), { recursive: true });
    await write(
      claude('openspec-explore', 'SKILL.md'),
      readFileSync(path.join(RELEASED_SKILLS, 'openspec-explore', 'SKILL.md'), 'utf-8')
    );

    await update();

    expect(existsSync(claude('openspec-explore'))).toBe(false);
    expect(existsSync(shared('sa-explore', 'SKILL.md'))).toBe(true);
  });

  it('plans the migration in a dry run without changing a file', async () => {
    await openspecProject('shared-only');
    const edited = `${upstreamSharedText('apply')}\nOur team step.\n`;
    await write(shared('openspec-apply-change', 'SKILL.md'), edited);
    const before = readFileSync(shared('openspec-propose', 'SKILL.md'), 'utf-8');

    const plan = await new UpdateCommand({ dryRun: true }).plan(testDir);

    expect(plan.changes).toContainEqual(
      expect.objectContaining({ path: '.agents/skills/openspec-propose/SKILL.md', action: 'delete' })
    );
    expect(plan.notes.map((note) => note.message).join('\n')).toContain('.agents/skills/openspec-apply-change');
    expect(readFileSync(shared('openspec-propose', 'SKILL.md'), 'utf-8')).toBe(before);
    expect(existsSync(shared('sa-propose'))).toBe(false);
  });

  it('recognizes as untouched what OpenSpec 2.0.0 wrote, from its fingerprints', async () => {
    // The 2.0.0 text differs from this version's (2.1 dropped the
    // profile-dependent wording), so only FORMER_RELEASE_FINGERPRINTS knows it.
    const published = readFileSync(
      path.join(__dirname, '..', 'fixtures', 'released-output', 'published-skills', 'v2.0.0-openspec-explore.md'),
      'utf-8'
    ).replace(/\r\n/g, '\n');
    // What `openspec init` 2.0.0 wrote: the published copy plus its generatedBy line.
    const written = published.replace('  version: "1.0"\n', '  version: "1.0"\n  generatedBy: "2.0.0"\n');
    expect(written).not.toBe(published);
    expect(written).not.toBe(upstreamSharedText('explore'));
    await openspecProject('shared-only');
    await write(shared('openspec-explore', 'SKILL.md'), written);

    await update();

    expect(existsSync(shared('openspec-explore'))).toBe(false);
    expect(existsSync(shared('sa-explore', 'SKILL.md'))).toBe(true);
  });

  it('recognizes as untouched this version\'s text of every workflow, with upstream\'s names', async () => {
    const every = CORE_WORKFLOWS.filter((workflow) => formerSkillNames(workflow).length > 0);
    mockState.config = { featureFlags: {}, profile: 'custom', delivery: 'both', workflows: every };
    await fs.mkdir(getToolDir(testDir), { recursive: true });
    for (const workflow of every) {
      await write(shared(former(workflow), 'SKILL.md'), upstreamSharedText(workflow, every));
    }
    await write(shared('.openspec-target'), 'agents\n');

    await update();

    for (const workflow of every) {
      expect(existsSync(shared(former(workflow))), former(workflow)).toBe(false);
      expect(existsSync(shared(current(workflow), 'SKILL.md')), current(workflow)).toBe(true);
    }
  });

  it('migrates on init too', async () => {
    await openspecProject('copies');

    const spy = vi.spyOn(console, 'log');
    await new InitCommand({ tools: 'claude', force: true }).execute(testDir);
    spy.mockRestore();

    expect(existsSync(shared('openspec-propose'))).toBe(false);
    expect(existsSync(claude('openspec-propose'))).toBe(false);
    expect(existsSync(claude('sa-propose', 'SKILL.md'))).toBe(true);
  });

  it('looks under a tool\'s former root only when asked, as a switch to the global skills does', async () => {
    // A 1.x Antigravity project keeps its skills in .agent/skills. Elsewhere
    // the legacy-root migration handles them; a move to the global skills
    // must take them out, or the next update would set the project up again.
    const legacy = (...parts: string[]) => path.join(testDir, '.agent', 'skills', ...parts);
    const edited = `${upstreamSharedText('explore')}\nOur team step.\n`;
    await write(legacy('openspec-propose', 'SKILL.md'), upstreamSharedText('propose'));
    await write(legacy('openspec-explore', 'SKILL.md'), edited);
    const migrate = (legacyRoots: boolean) =>
      migrateFormerSkills({
        projectPath: testDir,
        tools: AI_TOOLS.filter((tool) => tool.value === 'antigravity'),
        version: VERSION,
        ops: realFileOps,
        view: DISK_VIEW,
        writesToDisk: true,
        legacyRoots,
      });

    expect(await migrate(false)).toEqual({ removed: [], kept: [] });
    expect(existsSync(legacy('openspec-propose', 'SKILL.md'))).toBe(true);

    expect(await migrate(true)).toEqual({
      removed: ['.agent/skills/openspec-propose'],
      kept: ['.agent/skills/openspec-explore'],
    });
    expect(existsSync(legacy('openspec-propose'))).toBe(false);
    expect(readFileSync(legacy('openspec-explore', 'SKILL.md'), 'utf-8')).toBe(edited);
  });

  describe('sa-verify, the name verify had in SpecAgile 2.1.1 to 6.0.0', () => {
    const WITH_VERIFY: GlobalConfig = {
      featureFlags: {},
      profile: 'custom',
      delivery: 'both',
      workflows: [...CORE_WORKFLOWS, 'verify'],
    };

    /** A project SpecAgile set up with verify: sa-verify shared, and Claude's link or copy of it. */
    async function specagileProject(text: string, claudeSpot: 'link' | 'copy' | 'none'): Promise<void> {
      await fs.mkdir(getToolDir(testDir), { recursive: true });
      await write(shared('sa-verify', 'SKILL.md'), text);
      if (claudeSpot === 'link') await link(shared('sa-verify'), claude('sa-verify'));
      if (claudeSpot === 'copy') await write(claude('sa-verify', 'SKILL.md'), text);
      await write(shared('.openspec-target'), claudeSpot === 'none' ? 'agents\n' : 'claude own-files\n');
    }

    it('removes an untouched sa-verify from 6.0.0 and its link, leaving sa-audit and its link', async () => {
      mockState.config = WITH_VERIFY;
      await specagileProject(releasedSaVerify('v6.0.0'), 'link');
      expect(await isLink(claude('sa-verify'))).toBe(true);

      const output = await update();

      expect(existsSync(shared('sa-verify'))).toBe(false);
      expect(await isLink(claude('sa-verify'))).toBe(false);
      expect(existsSync(claude('sa-verify'))).toBe(false);
      expect(readFileSync(shared('sa-audit', 'SKILL.md'), 'utf-8')).toContain('name: sa-audit');
      expect(existsSync(claude('sa-audit', 'SKILL.md'))).toBe(true);
      expect(output).toContain('.agents/skills/sa-verify');
      expect(output).toContain('former name (replaced by sa-*)');
    });

    it('removes an untouched sa-verify from 2.1.2, whose text differs from 6.0.0\'s', async () => {
      expect(releasedSaVerify('v2.1.2').replace(/\r\n/g, '\n')).not.toBe(releasedSaVerify('v6.0.0').replace(/\r\n/g, '\n'));
      mockState.config = WITH_VERIFY;
      await specagileProject(releasedSaVerify('v2.1.2'), 'none');

      await update();

      expect(existsSync(shared('sa-verify'))).toBe(false);
      expect(existsSync(shared('sa-audit', 'SKILL.md'))).toBe(true);
    });

    it('removes an untouched copy in Claude Code\'s folder and its empty folder', async () => {
      mockState.config = WITH_VERIFY;
      await specagileProject(releasedSaVerify('v6.0.0'), 'copy');
      await write(claude('sa-verify', 'SKILL.md'), releasedSaVerify('v6.0.0').replace(/\r?\n/g, '\r\n'));

      await update();

      expect(existsSync(claude('sa-verify'))).toBe(false);
      expect(existsSync(shared('sa-verify'))).toBe(false);
      expect(existsSync(claude('sa-audit', 'SKILL.md'))).toBe(true);
    });

    it('removes sa-verify when the profile does not install verify, without installing sa-audit', async () => {
      // verify is core, so only a custom profile without it leaves sa-audit out.
      mockState.config = {
        featureFlags: {},
        profile: 'custom',
        delivery: 'both',
        workflows: CORE_WORKFLOWS.filter((workflow) => workflow !== 'verify'),
      };
      await specagileProject(releasedSaVerify('v6.0.0'), 'none');

      await update();

      expect(existsSync(shared('sa-verify'))).toBe(false);
      expect(existsSync(shared('sa-audit'))).toBe(false);
    });

    it('keeps and reports an edited sa-verify under its former name, and installs sa-audit', async () => {
      mockState.config = WITH_VERIFY;
      const edited = `${releasedSaVerify('v6.0.0')}\nOur team step.\n`;
      await specagileProject(edited, 'none');

      const output = await update();

      expect(readFileSync(shared('sa-verify', 'SKILL.md'), 'utf-8')).toBe(edited);
      expect(output).toContain('.agents/skills/sa-verify');
      expect(output).toContain('Kept 1 skill under its former name that differs from what OpenSpec or SpecAgile wrote');
      expect(existsSync(shared('sa-audit', 'SKILL.md'))).toBe(true);
    });

    it("removes the openspec-verify-change OpenSpec wrote with upstream's verify template", async () => {
      mockState.config = WITH_VERIFY;
      const written = upstreamSharedText('verify');
      expect(written).toContain('name: openspec-verify-change');
      expect(written).toContain('## Verification Report: <change-name>');
      await fs.mkdir(getToolDir(testDir), { recursive: true });
      await write(shared('openspec-verify-change', 'SKILL.md'), written);
      await write(shared('.openspec-target'), 'agents\n');

      await update();

      expect(existsSync(shared('openspec-verify-change'))).toBe(false);
      expect(existsSync(shared('sa-audit', 'SKILL.md'))).toBe(true);
    });

    it("never touches a user's skill that only shares the sa-verify prefix", async () => {
      mockState.config = WITH_VERIFY;
      await specagileProject(releasedSaVerify('v6.0.0'), 'none');
      await write(shared('sa-verify-security', 'SKILL.md'), 'my security checks');

      const output = await update();

      expect(readFileSync(shared('sa-verify-security', 'SKILL.md'), 'utf-8')).toBe('my security checks');
      expect(output).not.toContain('sa-verify-security');
    });
  });
});

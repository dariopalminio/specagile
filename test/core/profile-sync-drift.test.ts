import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import {
  hasProjectConfigDrift,
  hasToolProfileOrDeliveryDrift,
  WORKFLOW_TO_SKILL_DIR,
} from '../../src/core/profile-sync-drift.js';
import { CORE_WORKFLOWS, withRouter } from '../../src/core/profiles.js';
import { CommandAdapterRegistry, generateCommands } from '../../src/core/command-generation/index.js';
import { getCommandContents } from '../../src/core/shared/index.js';
import { COMMAND_IDS } from '../../src/core/shared/tool-detection.js';
import { getToolDir } from '../helpers/layout.js';

/**
 * Claude's skill as 2.0 writes it: the one shared copy in .agents/skills, a
 * link to it from .claude/skills, and Claude listed as set up.
 */
function writeSkill(projectDir: string, workflowId: string): void {
  const skillDirName = WORKFLOW_TO_SKILL_DIR[workflowId as keyof typeof WORKFLOW_TO_SKILL_DIR];
  const sharedDir = path.join(projectDir, '.agents', 'skills', skillDirName);
  fs.mkdirSync(sharedDir, { recursive: true });
  fs.writeFileSync(path.join(sharedDir, 'SKILL.md'), `name: ${skillDirName}\n`);
  fs.writeFileSync(path.join(projectDir, '.agents', 'skills', '.openspec-target'), 'claude\n');
  const linkPath = path.join(projectDir, '.claude', 'skills', skillDirName);
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  fs.symlinkSync(
    process.platform === 'win32' ? sharedDir : path.join('..', '..', '.agents', 'skills', skillDirName),
    linkPath,
    process.platform === 'win32' ? 'junction' : 'dir'
  );
}

function writeCommand(projectDir: string, workflowId: string): void {
  const adapter = CommandAdapterRegistry.get('claude');
  if (!adapter) throw new Error('Claude adapter unavailable in test environment');
  const cmdPath = adapter.getFilePath(workflowId);
  const fullPath = path.isAbsolute(cmdPath) ? cmdPath : path.join(projectDir, cmdPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, `# ${workflowId}\n`);
}

function writeGeneratedCommand(projectDir: string, workflowId: string): string {
  const adapter = CommandAdapterRegistry.get('claude');
  if (!adapter) throw new Error('Claude adapter unavailable in test environment');
  const [generated] = generateCommands(getCommandContents([workflowId]), adapter);
  const fullPath = path.join(projectDir, generated.path);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, generated.fileContent);
  return fullPath;
}

function setupCoreSkills(projectDir: string): void {
  // The router is installed with every profile.
  for (const workflow of withRouter(CORE_WORKFLOWS)) {
    writeSkill(projectDir, workflow);
  }
}

function setupCoreCommands(projectDir: string): void {
  for (const workflow of CORE_WORKFLOWS) {
    writeCommand(projectDir, workflow);
  }
}

function setupCodexCoreSkills(projectDir: string): string {
  const skillsDir = path.join(projectDir, '.agents', 'skills');
  for (const workflow of withRouter(CORE_WORKFLOWS)) {
    const skillDirName = WORKFLOW_TO_SKILL_DIR[workflow as keyof typeof WORKFLOW_TO_SKILL_DIR];
    const skillPath = path.join(skillsDir, skillDirName, 'SKILL.md');
    fs.mkdirSync(path.dirname(skillPath), { recursive: true });
    fs.writeFileSync(skillPath, `name: ${skillDirName}\n`);
  }
  fs.writeFileSync(path.join(skillsDir, '.openspec-target'), 'codex\n');
  return skillsDir;
}

describe('profile sync drift detection', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-profile-sync-drift-test-'));
    fs.mkdirSync(getToolDir(tempDir), { recursive: true });
    vi.stubEnv('HOME', path.join(tempDir, 'home'));
    vi.stubEnv('USERPROFILE', path.join(tempDir, 'home'));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('detects drift when generated commands still exist', () => {
    // They are removal work for update: 2.0 generates no command files.
    setupCoreSkills(tempDir);
    // Only workflows that had a 1.x command can have one left over.
    for (const workflow of CORE_WORKFLOWS.filter((w) => (COMMAND_IDS as readonly string[]).includes(w))) {
      writeGeneratedCommand(tempDir, workflow);
    }

    expect(hasProjectConfigDrift(tempDir, CORE_WORKFLOWS, 'both')).toBe(true);
  });

  it('ignores the delivery setting: current skills and edited command files are no drift', () => {
    // OpenSpec 2.0 installs skills only, whatever `delivery` says. Command
    // files the user edited are kept, so they are not work for update either.
    setupCoreSkills(tempDir);
    setupCoreCommands(tempDir);
    for (const delivery of ['both', 'skills', 'commands'] as const) {
      expect(hasProjectConfigDrift(tempDir, CORE_WORKFLOWS, delivery), delivery).toBe(false);
    }
  });

  it('detects drift when required profile workflow files are missing', () => {
    writeSkill(tempDir, 'explore');

    const hasDrift = hasProjectConfigDrift(tempDir, CORE_WORKFLOWS, 'both');
    expect(hasDrift).toBe(true);
  });

  it('detects drift when extra workflows are installed', () => {
    setupCoreSkills(tempDir);
    setupCoreCommands(tempDir);

    const withoutVerify = CORE_WORKFLOWS.filter((workflow) => workflow !== 'verify');
    expect(hasProjectConfigDrift(tempDir, withoutVerify, 'both')).toBe(true);
    expect(hasProjectConfigDrift(tempDir, CORE_WORKFLOWS, 'both')).toBe(false);
  });

  // SpecAgile: the skill of a workflow it retired is one no profile asks for.
  describe('the skill of a retired workflow', () => {
    const writeRetired = (...root: string[]) => {
      const skill = path.join(tempDir, ...root, 'skills', 'sa-onboard', 'SKILL.md');
      fs.mkdirSync(path.dirname(skill), { recursive: true });
      fs.writeFileSync(skill, 'name: sa-onboard\n');
    };

    it('is drift for Claude Code, in the shared folder or in its own', () => {
      for (const root of ['.agents', '.claude']) {
        fs.rmSync(path.join(tempDir, '.agents'), { recursive: true, force: true });
        fs.rmSync(path.join(tempDir, '.claude'), { recursive: true, force: true });
        setupCoreSkills(tempDir);
        expect(hasToolProfileOrDeliveryDrift(tempDir, 'claude', CORE_WORKFLOWS, 'skills'), root).toBe(false);

        writeRetired(root);

        expect(hasToolProfileOrDeliveryDrift(tempDir, 'claude', CORE_WORKFLOWS, 'skills'), root).toBe(true);
        expect(hasProjectConfigDrift(tempDir, CORE_WORKFLOWS, 'skills'), root).toBe(true);
      }
    });

    it('is drift for Codex, which has no folder of its own to check', () => {
      setupCodexCoreSkills(tempDir);
      expect(hasToolProfileOrDeliveryDrift(tempDir, 'codex', CORE_WORKFLOWS, 'skills')).toBe(false);

      writeRetired('.agents');

      expect(hasToolProfileOrDeliveryDrift(tempDir, 'codex', CORE_WORKFLOWS, 'skills')).toBe(true);
    });
  });

  describe('a tool own skills folder from before 2.0', () => {
    const released = () =>
      fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'released-output', 'v1.0.0-codex-prompt-opsx-new.md'), 'utf-8');
    const setUp = (oldCopy: string) => {
      const shared = path.join(tempDir, '.agents', 'skills', 'sa-explore');
      fs.mkdirSync(shared, { recursive: true });
      fs.writeFileSync(path.join(shared, 'SKILL.md'), 'current shared copy\n');
      fs.writeFileSync(path.join(tempDir, '.agents', 'skills', '.openspec-target'), 'cursor\n');
      const old = path.join(tempDir, '.cursor', 'skills', 'sa-explore');
      fs.mkdirSync(old, { recursive: true });
      fs.writeFileSync(path.join(old, 'SKILL.md'), oldCopy);
    };

    it('flags an untouched copy an earlier release left, which Cursor would load twice', () => {
      setUp(released());
      expect(hasToolProfileOrDeliveryDrift(tempDir, 'cursor', ['explore'], 'skills')).toBe(true);
    });

    it('flags an edited built-in for replacement', () => {
      setUp(released() + '\nMy own note.\n');
      expect(hasToolProfileOrDeliveryDrift(tempDir, 'cursor', ['explore'], 'skills')).toBe(true);
    });
  });

  it('does not report legacy Codex drift when both roots resolve to the same files', () => {
    setupCodexCoreSkills(tempDir);
    fs.symlinkSync(
      process.platform === 'win32' ? path.join(tempDir, '.agents') : '.agents',
      path.join(tempDir, '.codex'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );

    expect(
      hasToolProfileOrDeliveryDrift(tempDir, 'codex', CORE_WORKFLOWS, 'skills')
    ).toBe(false);
  });

  it('reports an equal distinct legacy Codex copy that migration can remove', () => {
    const skillsDir = setupCodexCoreSkills(tempDir);
    const currentSkill = path.join(skillsDir, 'sa-explore', 'SKILL.md');
    const legacySkill = path.join(
      tempDir,
      '.codex',
      'skills',
      'sa-explore',
      'SKILL.md'
    );
    fs.mkdirSync(path.dirname(legacySkill), { recursive: true });
    fs.copyFileSync(currentSkill, legacySkill);

    expect(
      hasToolProfileOrDeliveryDrift(tempDir, 'codex', CORE_WORKFLOWS, 'skills')
    ).toBe(true);
  });

  it('reports generated-only Codex differences that migration can remove', () => {
    const skillsDir = setupCodexCoreSkills(tempDir);
    const currentSkill = path.join(skillsDir, 'sa-explore', 'SKILL.md');
    const legacySkill = path.join(
      tempDir,
      '.codex',
      'skills',
      'sa-explore',
      'SKILL.md'
    );
    fs.writeFileSync(
      currentSkill,
      '---\nmetadata:\n  generatedBy: "1.7.0"\n---\nUse $sa-implement (Codex) or /sa-implement (other agents).\n'
    );
    fs.mkdirSync(path.dirname(legacySkill), { recursive: true });
    fs.writeFileSync(
      legacySkill,
      '\uFEFF---\r\nmetadata:\r\n  generatedBy: "0.1.0"\r\n---\r\nUse $sa-implement.\r\n'
    );

    expect(
      hasToolProfileOrDeliveryDrift(tempDir, 'codex', CORE_WORKFLOWS, 'skills')
    ).toBe(true);
  });

  it('does not repeatedly report a divergent legacy Codex copy', () => {
    setupCodexCoreSkills(tempDir);
    const legacySkill = path.join(
      tempDir,
      '.codex',
      'skills',
      'sa-explore',
      'SKILL.md'
    );
    fs.mkdirSync(path.dirname(legacySkill), { recursive: true });
    fs.writeFileSync(legacySkill, 'user customization\n');

    expect(
      hasToolProfileOrDeliveryDrift(tempDir, 'codex', CORE_WORKFLOWS, 'skills')
    ).toBe(false);
  });
});

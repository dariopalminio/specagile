import { existsSync, promises as fs, readFileSync } from 'fs';
import path from 'path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * At a terminal, `init` and `update` ask before removing a global skill that
 * this version has no text for: `sa-verify`, or the skill of a workflow the
 * fork retired. The other cases run the CLI (test/core/global-skills.test.ts,
 * test/fork/retired-workflows-cli.test.ts), which has no terminal there.
 *
 * The `skills` package settles its folders when it loads, so the home of this
 * file is set before any import.
 */
const { home, confirmMock } = await vi.hoisted(async () => {
  const { mkdtempSync, realpathSync } = await import('node:fs');
  const os = await import('node:os');
  const { join } = await import('node:path');
  const dir = realpathSync(mkdtempSync(join(os.tmpdir(), 'specagile-global-prompt-')));
  Object.assign(process.env, {
    HOME: dir,
    USERPROFILE: dir,
    XDG_CONFIG_HOME: join(dir, '.config'),
    XDG_DATA_HOME: join(dir, '.local', 'share'),
    XDG_STATE_HOME: join(dir, '.local', 'state'),
    CODEX_HOME: join(dir, '.codex'),
    CLAUDE_CONFIG_DIR: join(dir, '.claude'),
  });
  return { home: dir, confirmMock: vi.fn() };
});

vi.mock('@inquirer/prompts', () => ({ confirm: confirmMock }));

import { version } from '../../package.json';
import { installGlobalSkills } from '../../src/core/global-skills.js';
import { CORE_WORKFLOWS } from '../../src/core/profiles.js';
import { globalSkillPath, placeGlobalSkill } from '../helpers/global-skill.js';

describe('a global skill this version has no text for, at a terminal', { timeout: 60_000 }, () => {
  const lockFile = path.join(home, '.local', 'state', 'skills', '.skill-lock.json');
  const install = () => installGlobalSkills({ workflows: CORE_WORKFLOWS, version, interactive: true });
  let logs: string;

  beforeEach(async () => {
    await fs.rm(path.join(home, '.agents'), { recursive: true, force: true });
    confirmMock.mockReset();
    logs = '';
    vi.spyOn(console, 'log').mockImplementation((...args) => {
      logs += `${args.join(' ')}\n`;
    });
    await install();
    expect(confirmMock).not.toHaveBeenCalled();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await fs.rm(home, { recursive: true, force: true });
  });

  it.each([
    ['sa-verify', 'edited'],
    ['sa-verify', 'none'],
    ['sa-ff-change', 'edited'],
  ] as const)('names %s (record: %s), and removes it only once the user agrees', async (name, record) => {
    await placeGlobalSkill({ home, lockFile, name, record });
    const skill = globalSkillPath(home, name, 'SKILL.md');
    const text = readFileSync(skill, 'utf8');

    confirmMock.mockResolvedValueOnce(false);
    await expect(install()).rejects.toThrow('Global skills were left unchanged.');
    expect(logs).toContain(`~/.agents/skills/${name}/SKILL.md`);
    expect(readFileSync(skill, 'utf8')).toBe(text);

    confirmMock.mockResolvedValueOnce(true);
    expect((await install()).removedSkills).toEqual([name]);
    expect(existsSync(path.dirname(skill))).toBe(false);
    expect(existsSync(globalSkillPath(home, 'sa-audit', 'SKILL.md'))).toBe(true);
    expect(confirmMock).toHaveBeenCalledTimes(2);
  });

  it('does not ask for one it installed and nobody edited', async () => {
    await placeGlobalSkill({ home, lockFile, name: 'sa-onboard', record: 'unedited' });

    expect((await install()).removedSkills).toEqual(['sa-onboard']);
    expect(confirmMock).not.toHaveBeenCalled();
  });
});

import { promises as fs } from 'node:fs';
import * as path from 'node:path';

import { skillFolderHash } from '../../src/core/skill-installer.js';

/** `<home>/.agents/skills/<name>`, with optional segments below it: the shared copy of a global skill. */
export function globalSkillPath(home: string, name: string, ...segments: string[]): string {
  return path.join(home, '.agents', 'skills', name, ...segments);
}

/** `<home>/.claude/skills/<name>`, with optional segments below it: Claude Code's global skill. */
export function claudeSkillPath(home: string, name: string, ...segments: string[]): string {
  return path.join(home, '.claude', 'skills', name, ...segments);
}

/**
 * Puts a skill an earlier SpecAgile installed for the machine in `home`: one
 * this version has no template for, so no command can install it. `record` says
 * what the `skills` lock file has of it: the text on disk (unedited), another
 * text (edited since) or nothing. `claude` adds Claude Code's own entry: a link
 * to the shared copy, or the plain copy made where a link can't be.
 */
export async function placeGlobalSkill(options: {
  home: string;
  lockFile: string;
  name: string;
  record: 'unedited' | 'edited' | 'none';
  claude?: 'link' | 'copy';
}): Promise<void> {
  const { home, lockFile, name, record, claude } = options;
  const released = `---\nname: ${name}\ndescription: A skill of an earlier SpecAgile\n---\n\nIts steps.\n`;
  const text = record === 'edited' ? `${released}\nMy own step.\n` : released;

  const shared = globalSkillPath(home, name);
  await fs.mkdir(shared, { recursive: true });
  await fs.writeFile(path.join(shared, 'SKILL.md'), text);

  if (record !== 'none') {
    const lock = JSON.parse(await fs.readFile(lockFile, 'utf8'));
    lock.skills[name] = {
      // The source SpecAgile up to 7.1.1 recorded.
      source: 'dariopalminio/specagile/skills',
      sourceType: 'github',
      skillPath: `skills/${name}/SKILL.md`,
      skillFolderHash: skillFolderHash(new Map([['SKILL.md', released]])),
      installedAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    await fs.writeFile(lockFile, JSON.stringify(lock, null, 2));
  }

  if (!claude) return;
  const own = claudeSkillPath(home, name);
  await fs.mkdir(path.dirname(own), { recursive: true });
  if (claude === 'link') {
    // A junction on Windows, which needs no privilege; a symlink elsewhere.
    await fs.symlink(shared, own, 'junction');
  } else {
    await fs.mkdir(own);
    await fs.writeFile(path.join(own, 'SKILL.md'), text);
  }
}

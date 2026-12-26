import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_TOOLS, SKILL_LINKED_TOOL_IDS } from '../src/core/config.js';
import { SHARED_SKILLS_ROOT } from '../src/core/shared/skill-paths.js';
import { CORE_WORKFLOWS } from '../src/core/profiles.js';
import { RETIRED_SKILL_NAMES, RETIRED_SKILL_NAME_BY_WORKFLOW } from '../src/core/fork/identity.js';
import { RETIRED_WORKFLOWS, RETIRED_WORKFLOW_ALTERNATIVES } from '../src/core/fork/retired-workflows.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = fs.readFileSync(
  path.join(REPO_ROOT, 'docs-lab', 'start', 'setup.md'),
  'utf-8'
);
const PROFILES = fs.readFileSync(
  path.join(REPO_ROOT, 'docs-lab', 'customize', 'profiles.md'),
  'utf-8'
);
const CORE_SECTION = PROFILES.split('## The core set')[1].split('## Leave workflows out')[0];
const RETIRED_SECTION = PROFILES.split('## Retired workflows')[1].split('\n## ')[0];

describe('setup documentation', () => {
  it('keeps the Claude Code skill paths aligned with OpenSpec', () => {
    const claude = AI_TOOLS.find((tool) => tool.value === 'claude');

    expect(claude?.skillsDir).toBeDefined();
    // Claude's skills are links in its own folder to the one shared copy.
    expect(SKILL_LINKED_TOOL_IDS.has('claude')).toBe(true);
    expect(SETUP).toContain(`\`${claude?.skillsDir}/skills/sa-*\`, which link to \`${SHARED_SKILLS_ROOT}/skills/sa-*\``);
  });

  it('lists every workflow in the core profile', () => {
    for (const workflow of CORE_WORKFLOWS) {
      expect(CORE_SECTION).toContain(`\`${workflow}\``);
    }
  });

  // SpecAgile: the workflows the fork retired, with what the CLI says to use instead.
  it('lists each retired workflow, its skill and the ones that take its place', () => {
    for (const workflow of RETIRED_WORKFLOWS) {
      const row = RETIRED_SECTION.split('\n').find((line) => line.startsWith(`| \`${workflow}\` |`));
      expect(row, workflow).toContain(`\`${RETIRED_SKILL_NAME_BY_WORKFLOW[workflow]}\``);
      for (const skill of RETIRED_WORKFLOW_ALTERNATIVES[workflow].skills) {
        expect(row, workflow).toContain(`[\`${skill}\`](../reference/skills.md#${skill})`);
      }
    }
  });

  it('names no retired skill in the setup page', () => {
    for (const name of RETIRED_SKILL_NAMES) expect(SETUP).not.toContain(name);
  });
});

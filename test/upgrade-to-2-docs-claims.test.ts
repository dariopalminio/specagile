import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKFLOW_TO_SKILL_DIR } from '../src/core/profile-sync-drift.js';
import { DELIVERY_RETIRED_NOTE } from '../src/commands/config.js';
import { COMMAND_IDS } from '../src/core/shared/tool-detection.js';
import { RETIRED_SKILL_NAME_BY_WORKFLOW, type RetiredWorkflowId } from '../src/core/fork/identity.js';
import { RETIRED_WORKFLOWS, RETIRED_WORKFLOW_ALTERNATIVES } from '../src/core/fork/retired-workflows.js';

const isRetired = (workflow: string): workflow is RetiredWorkflowId =>
  (RETIRED_WORKFLOWS as readonly string[]).includes(workflow);

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...segments: string[]) => fs.readFileSync(path.join(REPO_ROOT, ...segments), 'utf-8');
const UPGRADE = read('docs-lab', 'help', 'upgrade-to-2.md');

// The 2.0 docs and the CLI describe the same move to skills. Pin them to each
// other so neither can drift (#2022).
describe('OpenSpec 2.0 documentation', () => {
  it('maps every 1.x command to the skill that replaces it, by the real skill names', () => {
    // COMMAND_IDS, not ALL_WORKFLOWS: skill-only workflows added later (specify,
    // plan) never had a 1.x command to map.
    for (const workflow of COMMAND_IDS) {
      if (isRetired(workflow)) continue;
      expect(UPGRADE, workflow).toContain(`| \`/opsx:${workflow}\` | \`${WORKFLOW_TO_SKILL_DIR[workflow]}\` |`);
    }
  });

  // SpecAgile: the workflows the fork retired have no skill, so the table names
  // what the CLI says to use instead.
  it('says what to use for the command of each retired workflow', () => {
    for (const workflow of RETIRED_WORKFLOWS) {
      expect(COMMAND_IDS, workflow).toContain(workflow);
      const row = UPGRADE.split(/\r?\n/).find((line) => line.startsWith(`| \`/opsx:${workflow}\` |`));
      expect(row, workflow).toContain('| None. Use ');
      for (const skill of RETIRED_WORKFLOW_ALTERNATIVES[workflow].skills) expect(row, workflow).toContain(`\`${skill}\``);
      expect(UPGRADE, workflow).not.toContain(RETIRED_SKILL_NAME_BY_WORKFLOW[workflow]);
    }
  });

  it('shows the note the CLI prints for the retired delivery setting', () => {
    expect(read('docs-lab', 'reference', 'cli.md')).toContain(DELIVERY_RETIRED_NOTE);
  });
});

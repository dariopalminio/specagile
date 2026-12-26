import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  generateSkillContent,
  getSkillTemplates,
} from '../../../src/core/shared/skill-generation.js';
import { runCLI } from '../../helpers/run-cli.js';
import { RELATIVE_CHANGES_DIR, RELATIVE_CONFIG_FILE, RELATIVE_SCHEMAS_DIR, RELATIVE_SPECS_DIR } from '../../helpers/layout.js';

// Go through getSkillTemplates, the entry point init and update use. The text
// is the same for every workflow list.
const WORKFLOWS = ['archive', 'sync'];
const skill = (workflowId: string): string =>
  generateSkillContent(
    getSkillTemplates(WORKFLOWS).find((entry) => entry.workflowId === workflowId)!.template,
    'test'
  );

// SpecAgile: upstream checks its bulk archive skill here too, which the fork retired.
const surfaces = [['archive skill', skill('archive')]] as const;

describe('archive task discovery uses schema-resolved CLI progress', () => {
  let root: string;
  let env: NodeJS.ProcessEnv;

  async function write(relative: string, content: string) {
    const file = path.join(root, relative);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'openspec-archive-task-guidance-'));
    env = {
      XDG_DATA_HOME: path.join(root, 'data'),
      XDG_CONFIG_HOME: path.join(root, 'config'),
    };
    await write(RELATIVE_CONFIG_FILE, 'schema: custom\n');
    await fs.mkdir(path.join(root, RELATIVE_SPECS_DIR), { recursive: true });
    // Include another change so callers must match the selected name, not
    // take the first list entry or aggregate progress across the whole root.
    await write(`${RELATIVE_CHANGES_DIR}/other/tasks.md`, '- [x] Unrelated completed work\n');
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  for (const [surface, content] of surfaces) {
    it.each([
      ['custom output', 'planning/work-items.md', ['planning/work-items.md']],
      ['multiple outputs', 'work/*.md', ['work/backend.md', 'work/frontend.md']],
    ] as const)(`${surface}: counts unfinished tasks in %s`, async (_label, generates, files) => {
      await write(`${RELATIVE_SCHEMAS_DIR}/custom/schema.yaml`, [
        'name: custom',
        'version: 1',
        'artifacts:',
        '  - id: implementation',
        `    generates: "${generates}"`,
        '    description: Implementation checklist',
        '    template: checklist.md',
        '    requires: []',
        'apply:',
        '  requires: [implementation]',
        `  tracks: "${generates}"`,
      ].join('\n'));
      await write(`${RELATIVE_CHANGES_DIR}/selected/.openspec.yaml`, 'schema: custom\n');
      for (const file of files) {
        await write(`${RELATIVE_CHANGES_DIR}/selected/${file}`, '- [ x ] Finished\n- [~] Pending\n- [ ] Pending\n');
      }

      // Execute the lookup actually taught in the task-checking step. The old
      // single workflow read tasks.md, and bulk assumed an artifact id "tasks";
      // neither can find this schema's implementation checklist.
      const step = content.split('3. **')[1].split('4. **')[0];
      // Skills name SpecAgile's CLI (`specagile`); 1.x command bodies keep upstream's.
      const command = step.match(/`(?:openspec|specagile) (list[^`]*)`/);
      expect(command, surface).not.toBeNull();

      const args = command![1].trim().split(/\s+/);
      expect(args).toEqual(['list', '--json']);

      // SpecAgile: the planning is in a parent folder of where the agent works.
      const workDir = path.join(root, 'services', 'api');
      await fs.mkdir(workDir, { recursive: true });
      const result = await runCLI(args, { cwd: workDir, env });
      expect(result.exitCode, result.stderr).toBe(0);
      const report = JSON.parse(result.stdout);
      expect(report.root).toMatchObject({ source: 'nearest' });
      const changes = report.changes;
      expect(changes).toHaveLength(2);
      expect(changes.find((change: { name: string }) => change.name === 'selected')).toMatchObject({
        totalTasks: files.length * 3,
        completedTasks: files.length,
        status: 'in-progress',
      });
      await expect(fs.access(path.join(root, `${RELATIVE_CHANGES_DIR}/selected/tasks.md`))).rejects.toThrow();
    });
  }
});

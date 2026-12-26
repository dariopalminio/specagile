import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import {
  FORMER_SKILL_NAME_BY_WORKFLOW,
  RETIRED_SKILL_NAME_BY_WORKFLOW,
  SKILL_NAME_BY_WORKFLOW,
  type RetiredWorkflowId,
} from '../../src/core/fork/identity.js';
import {
  RETIRED_WORKFLOWS,
  RETIRED_WORKFLOW_ALTERNATIVES,
  RETIRED_WORKFLOW_TEXT_REPLACEMENTS,
  describeRetiredProfileWorkflows,
  describeRetiredSkills,
  retiredWorkflowsIn,
  splitRetiredSkills,
  withoutRetiredWorkflows,
} from '../../src/core/fork/retired-workflows.js';
import { ALL_WORKFLOWS, CORE_WORKFLOWS } from '../../src/core/profiles.js';
import {
  generateSkillFiles,
  getCommandTemplates,
  getSkillTemplates,
  getSkillTemplatesWithStoreText,
} from '../../src/core/shared/skill-generation.js';
import { COMMAND_IDS } from '../../src/core/shared/tool-detection.js';
import { getRouterSkillTemplate, ROUTER_TEXT_REPLACEMENTS } from '../../src/core/templates/skill-templates.js';

/**
 * SpecAgile retired five of upstream's workflows (see "Workflows removed by
 * this fork" in FORK.md), and upstream keeps them. These guards fail, and name
 * the workflow, when a sync brings one back.
 */

const repoRoot = path.resolve(__dirname, '..', '..');
const skillsRoot = path.join(repoRoot, 'skills');
const SEE = 'see "Workflows removed by this fork" in FORK.md';

const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** How a text can name each retired workflow: its `sa-*` and `openspec-*` skills, and its command in each spelling. */
const MENTIONS = RETIRED_WORKFLOWS.map((workflow) => {
  const names = [RETIRED_SKILL_NAME_BY_WORKFLOW[workflow], FORMER_SKILL_NAME_BY_WORKFLOW[workflow]!].map(escapeForRegExp);
  return [workflow, new RegExp(`(?:${names.join('|')}|opsx[:-]${escapeForRegExp(workflow)})(?![\\w-])`)] as const;
});

/** Each line of `text` that names a retired workflow, as `<label>:<line> names <workflow>: <text>`. */
function mentions(label: string, text: string): string[] {
  return text.split(/\r?\n/).flatMap((line, index) =>
    MENTIONS.filter(([, pattern]) => pattern.test(line)).map(
      ([workflow]) => `${label}:${index + 1} names ${workflow}: ${line.trim()}`
    )
  );
}

function* filesUnder(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* filesUnder(full);
    else yield full;
  }
}

describe('the workflows SpecAgile retired stay out', () => {
  it('offers ten workflows, the core set, and none of the five', () => {
    expect(ALL_WORKFLOWS).toHaveLength(10);
    expect([...ALL_WORKFLOWS].sort()).toEqual([...CORE_WORKFLOWS].sort());
    expect(ALL_WORKFLOWS.filter((id) => (RETIRED_WORKFLOWS as readonly string[]).includes(id)), SEE).toEqual([]);
    expect(Object.keys(SKILL_NAME_BY_WORKFLOW).filter((id) => (RETIRED_WORKFLOWS as readonly string[]).includes(id)), SEE).toEqual([]);
  });

  it('generates a skill for none of them', () => {
    const generated = getSkillTemplates()
      .filter(
        ({ workflowId, dirName }) =>
          (RETIRED_WORKFLOWS as readonly string[]).includes(workflowId) ||
          (Object.values(RETIRED_SKILL_NAME_BY_WORKFLOW) as string[]).includes(dirName)
      )
      .map(({ workflowId, dirName }) => `${workflowId} (${dirName})`);
    expect(generated, SEE).toEqual([]);
    expect(getSkillTemplates()).toHaveLength(11);
  });

  it('publishes none of them in skills/', () => {
    const published = fs.readdirSync(skillsRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    const retired = RETIRED_WORKFLOWS.filter((id) => published.includes(RETIRED_SKILL_NAME_BY_WORKFLOW[id]));
    expect(retired, `run pnpm generate:skills; ${SEE}`).toEqual([]);
    expect(published).toHaveLength(11);
  });

  it('names none of them in a generated skill or reference', () => {
    const found = getSkillTemplates().flatMap(({ template, dirName }) =>
      [...generateSkillFiles(template, 'TEST')].flatMap(([file, content]) => mentions(`${dirName}/${file}`, content))
    );
    expect(
      found,
      `reword it in src/core/fork/retired-workflows.ts or router-fork.ts; ${SEE}:\n${found.join('\n')}`
    ).toEqual([]);
  });

  it('names none of them in a published skill', () => {
    const found = [...filesUnder(skillsRoot)].flatMap((file) =>
      mentions(path.relative(repoRoot, file).split(path.sep).join('/'), fs.readFileSync(file, 'utf-8'))
    );
    expect(found, `run pnpm generate:skills; ${SEE}:\n${found.join('\n')}`).toEqual([]);
  });

  it('catches every way a sync could name one', () => {
    for (const text of ['run /opsx:continue', '`/opsx-continue`', 'use sa-continue-change', '$openspec-continue-change (Codex)']) {
      expect(mentions('skill', text), text).toEqual([`skill:1 names continue: ${text}`]);
    }
    expect(mentions('skill', '| archive several | `/opsx:bulk-archive` |')).toHaveLength(1);
    // A user's own skill, the CLI and other words are not mentions.
    for (const text of ['sa-new-change-log', 'sa-onboarding', 'specagile new change "x"', 'continue with the next task']) {
      expect(mentions('skill', text), text).toEqual([]);
    }
  });

  it("still finds each reworded text in upstream's templates", () => {
    const upstreamText = getSkillTemplatesWithStoreText().map(({ template }) => template.instructions).join('\n');
    for (const [upstream] of RETIRED_WORKFLOW_TEXT_REPLACEMENTS) {
      expect(
        upstreamText.includes(upstream),
        `no template has this text any more; update src/core/fork/retired-workflows.ts:\n${upstream}`
      ).toBe(true);
    }
    const router = getRouterSkillTemplate().instructions;
    for (const [upstream] of ROUTER_TEXT_REPLACEMENTS) expect(router, upstream).toContain(upstream);
    // Each retired workflow's row is one of the texts taken out.
    for (const workflow of RETIRED_WORKFLOWS) {
      expect(
        ROUTER_TEXT_REPLACEMENTS.filter(([upstream, fork]) => upstream.includes(`\`/opsx:${workflow}\``) && fork === ''),
        workflow
      ).toHaveLength(1);
    }
  });

  it("keeps upstream's command templates, which recognize what OpenSpec 1.x wrote", () => {
    for (const workflow of RETIRED_WORKFLOWS) {
      expect(COMMAND_IDS, workflow).toContain(workflow);
      expect(getCommandTemplates([workflow]), workflow).toHaveLength(1);
    }
  });
});

describe('what a run says about the retired workflows', () => {
  it('has an alternative for each, made of skills SpecAgile installs', () => {
    expect(Object.keys(RETIRED_WORKFLOW_ALTERNATIVES).sort()).toEqual([...RETIRED_WORKFLOWS].sort());
    for (const [workflow, { skills, text }] of Object.entries(RETIRED_WORKFLOW_ALTERNATIVES)) {
      expect(skills.length, workflow).toBeGreaterThan(0);
      for (const skill of skills) {
        expect(Object.values(SKILL_NAME_BY_WORKFLOW), workflow).toContain(skill);
        expect(text, workflow).toContain(skill);
      }
    }
  });

  it('finds them in a stored list by their exact ids, and leaves the list as it was', () => {
    const stored = ['onboard', 'explore', 'new', 'newer', 'new'];
    expect(retiredWorkflowsIn(stored)).toEqual(['new', 'onboard']);
    expect(withoutRetiredWorkflows(stored)).toEqual(['explore', 'newer']);
    expect(stored).toEqual(['onboard', 'explore', 'new', 'newer', 'new']);
    expect(retiredWorkflowsIn(undefined)).toEqual([]);
  });

  it('names each one in the profile and what to use instead', () => {
    const note = describeRetiredProfileWorkflows('custom', [...RETIRED_WORKFLOWS, 'explore'])!;
    for (const workflow of RETIRED_WORKFLOWS as readonly RetiredWorkflowId[]) {
      expect(note).toContain(`${workflow} (use ${RETIRED_WORKFLOW_ALTERNATIVES[workflow].text})`);
    }
    expect(note).toContain('Your custom profile has 5 workflows that no longer exist in SpecAgile');
    expect(note).toContain('specagile config profile');
    expect(note).not.toContain('core set');
  });

  it('says the core set is used only when nothing else is in the profile', () => {
    expect(describeRetiredProfileWorkflows('custom', ['new'])).toContain('so the core set is used');
    expect(describeRetiredProfileWorkflows('custom', ['new', 'apply'])).not.toContain('core set');
  });

  it('says nothing without retired workflows, or with a profile that does not read the list', () => {
    expect(describeRetiredProfileWorkflows('custom', ['explore', 'apply'])).toBeUndefined();
    expect(describeRetiredProfileWorkflows('custom', [])).toBeUndefined();
    expect(describeRetiredProfileWorkflows('custom', undefined)).toBeUndefined();
    expect(describeRetiredProfileWorkflows('core', ['new'])).toBeUndefined();
  });

  it('names the removed skills without offering a way to keep them', () => {
    expect(describeRetiredSkills([])).toBeUndefined();
    expect(describeRetiredSkills(['sa-onboard'])).toBe('Removed 1 skill SpecAgile no longer includes: sa-onboard.');
    expect(describeRetiredSkills(['sa-new-change', 'sa-ff-change'], false)).toBe(
      'Update will remove 2 skills SpecAgile no longer includes: sa-new-change, sa-ff-change.'
    );
    expect(splitRetiredSkills(['sa-onboard', 'sa-audit', 'sa-onboarding'])).toEqual({
      retired: ['sa-onboard'],
      other: ['sa-audit', 'sa-onboarding'],
    });
  });
});

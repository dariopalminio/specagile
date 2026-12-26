/**
 * Router skill (SpecAgile fork).
 *
 * Upstream's router (router.ts, skill `openspec`, `/openspec`) is the entry
 * point to the workflows. SpecAgile installs it as `specagile` (`/specagile`),
 * and it also hands requests to the fork's own workflows: `sa-specify`,
 * `sa-plan`, `sa-tasks` and `sa-audit`. The rows of the workflows the fork
 * retired (src/core/fork/retired-workflows.ts) are taken out.
 *
 * Fork-owned, derived from router.ts at generation time, which is left
 * untouched so upstream syncs do not conflict: the name is the fork's, and the
 * instructions are upstream's with each text in ROUTER_TEXT_REPLACEMENTS
 * swapped for the fork's. Every entry must match, so a sync that rewrites one of
 * those texts fails generation instead of leaving the skill half translated;
 * the entry is then updated to the new text. See "The router skill" in FORK.md.
 */
import { ROUTER_SKILL_DIR } from '../../fork/identity.js';
import type { SkillTemplate } from '../types.js';
import { getRouterSkillTemplate } from './router.js';

type Replacements = ReadonlyArray<readonly [upstream: string, fork: string]>;

/**
 * Each exact upstream text in router.ts's description and instructions that
 * names the router itself or lists the workflows, with the fork's. Written with
 * OpenSpec's names (`/opsx:<id>`, `openspec <command>`), like every template:
 * generation translates them.
 */
export const ROUTER_TEXT_REPLACEMENTS: Replacements = [
  // The flow: the fork's long flow, and verify as the audit before the PR.
  [
    'A change usually goes: explore (optional), propose, apply, verify (optional), archive.',
    'A change usually goes: explore (optional), propose (or, one stage at a time, specify, plan and tasks), apply, verify (an optional audit before the pull request), archive.',
  ],
  // The fork's workflows, beside the one-step propose they split in three.
  [
    '| describe what to build and get the whole plan: proposal, specs, design, tasks | `/opsx:propose` |\n',
    '| describe what to build and get the whole plan: proposal, specs, design, tasks | `/opsx:propose` |\n' +
      '| agree on what a change does first: write its proposal and specs, and stop before the plan | `/opsx:specify` |\n' +
      '| design how to build a change that is already specified | `/opsx:plan` |\n' +
      '| break a specified change into implementation tasks | `/opsx:tasks` |\n',
  ],
  [
    '| check the code against a change before archiving it | `/opsx:verify` |',
    '| audit a change against its artifacts before its pull request, read-only | `/opsx:verify` |',
  ],
  // The workflows SpecAgile retired.
  ['| start a change and write its plan one artifact at a time | `/opsx:new` |\n', ''],
  ['| write the next artifact of a change | `/opsx:continue` |\n', ''],
  ['| write every remaining artifact of a change at once | `/opsx:ff` |\n', ''],
  ['| archive several finished changes at once | `/opsx:bulk-archive` |\n', ''],
  ['| take a guided first run through OpenSpec | `/opsx:onboard` |\n', ''],
];

/** Text in the description, which is generated as an unquoted YAML scalar. */
export const ROUTER_DESCRIPTION_REPLACEMENTS: Replacements = [
  ['Also use when the user says "openspec" and', `Also use when the user says "${ROUTER_SKILL_DIR}" and`],
];

function applyRouterText(text: string, replacements: Replacements, where: string): string {
  let result = text;
  for (const [upstream, fork] of replacements) {
    if (!result.includes(upstream)) {
      throw new Error(
        `Cannot build the ${ROUTER_SKILL_DIR} router skill: router.ts's ${where} no longer contains ${JSON.stringify(upstream)} ` +
          '(an entry in src/core/templates/workflows/router-fork.ts). Update the entry to the new upstream text.'
      );
    }
    result = result.split(upstream).join(fork);
  }
  return result;
}

/**
 * The `specagile` router skill: upstream's router with the fork's name and
 * workflows.
 *
 * @param replacements - The instructions table to apply; tests pass their own.
 */
export function getSpecAgileRouterSkillTemplate(replacements: Replacements = ROUTER_TEXT_REPLACEMENTS): SkillTemplate {
  const upstream = getRouterSkillTemplate();
  return {
    ...upstream,
    name: ROUTER_SKILL_DIR,
    description: applyRouterText(upstream.description, ROUTER_DESCRIPTION_REPLACEMENTS, 'description'),
    instructions: applyRouterText(upstream.instructions, replacements, 'instructions'),
  };
}

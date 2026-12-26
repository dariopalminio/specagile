/**
 * SpecAgile offers ten workflows. Upstream has five more (`new`, `continue`,
 * `ff`, `bulk-archive` and `onboard`), which SpecAgile 8 and earlier installed
 * too. This module says what happens with what is left of them: the ids in a
 * stored profile, the skills a run removes, and the sentences in other skills
 * that talk about them. Their names are in src/core/fork/identity.ts. See
 * "Workflows removed by this fork" in FORK.md.
 *
 * `profiles.ts` loads this file at startup, so it imports only the names.
 */
import type { SkillTemplate } from '../templates/types.js';
import {
  CLI_NAME,
  RETIRED_SKILL_NAMES,
  RETIRED_SKILL_NAME_BY_WORKFLOW,
  SKILL_NAME_BY_WORKFLOW,
  type RetiredWorkflowId,
} from './identity.js';

/** The ids a stored profile can still have, and nothing installs. */
export const RETIRED_WORKFLOWS = Object.keys(RETIRED_SKILL_NAME_BY_WORKFLOW) as readonly RetiredWorkflowId[];

const SKILL = SKILL_NAME_BY_WORKFLOW;

/** What to use instead of each retired workflow: the skills, and the words that name them. */
export const RETIRED_WORKFLOW_ALTERNATIVES: Readonly<
  Record<RetiredWorkflowId, { skills: readonly string[]; text: string }>
> = {
  new: { skills: [SKILL.specify, SKILL.propose], text: `${SKILL.specify} or ${SKILL.propose}` },
  continue: {
    skills: [SKILL.specify, SKILL.plan, SKILL.tasks],
    text: `${SKILL.specify}, ${SKILL.plan} and ${SKILL.tasks}`,
  },
  ff: { skills: [SKILL.propose], text: SKILL.propose },
  'bulk-archive': { skills: [SKILL.archive], text: `${SKILL.archive}, once per change` },
  onboard: { skills: [SKILL.router], text: `${SKILL.router}, the router` },
};

/** The retired workflows in a stored profile, each once. */
export function retiredWorkflowsIn(workflows: readonly string[] | undefined): RetiredWorkflowId[] {
  return RETIRED_WORKFLOWS.filter((id) => workflows?.includes(id));
}

/** A stored profile's workflows without the retired ones: the same list when it has none. */
export function withoutRetiredWorkflows(workflows: string[]): string[] {
  const retired: readonly string[] = retiredWorkflowsIn(workflows);
  return retired.length === 0 ? workflows : workflows.filter((id) => !retired.includes(id));
}

/**
 * What `init` and `update` say about a stored profile that has retired
 * workflows, or undefined when there is nothing to say. Only a `custom`
 * profile reads the stored list.
 */
export function describeRetiredProfileWorkflows(
  profile: string,
  workflows: string[] | undefined
): string | undefined {
  const retired = profile === 'custom' ? retiredWorkflowsIn(workflows) : [];
  if (retired.length === 0) return undefined;
  const one = retired.length === 1;
  const list = retired.map((id) => `${id} (use ${RETIRED_WORKFLOW_ALTERNATIVES[id].text})`).join(', ');
  const nothingElse = withoutRetiredWorkflows(workflows ?? []).length === 0;
  return (
    `Your custom profile has ${retired.length} workflow${one ? '' : 's'} that no longer exist${one ? 's' : ''} in SpecAgile: ${list}. ` +
    `${nothingElse ? 'It has no other workflow, so the core set is used. ' : ''}` +
    `To take ${one ? 'it' : 'them'} out of the profile, run: ${CLI_NAME} config profile`
  );
}

/** Splits skill names into those of the retired workflows and the rest. */
export function splitRetiredSkills(names: readonly string[]): { retired: string[]; other: string[] } {
  return {
    retired: names.filter((name) => RETIRED_SKILL_NAMES.includes(name)),
    other: names.filter((name) => !RETIRED_SKILL_NAMES.includes(name)),
  };
}

/** What to say about retired skills a run removes, or undefined when it removes none. */
export function describeRetiredSkills(names: readonly string[], done = true): string | undefined {
  if (names.length === 0) return undefined;
  return (
    `${done ? 'Removed' : 'Update will remove'} ${names.length} skill${names.length === 1 ? '' : 's'} ` +
    `SpecAgile no longer includes: ${names.join(', ')}.`
  );
}

/**
 * Each text in a skill SpecAgile installs that talks about a retired workflow
 * in prose, with SpecAgile's. Exact texts, written with OpenSpec's names, like
 * the table of src/core/fork/store-text.ts; the router's rows are in
 * src/core/templates/workflows/router-fork.ts.
 * test/fork/retired-workflows.test.ts fails when an entry is in no template.
 */
export const RETIRED_WORKFLOW_TEXT_REPLACEMENTS: ReadonlyArray<readonly [upstream: string, fork: string]> = [
  // sync-specs.ts
  [
    'bulk archive excludes a delta whose implementation it could not find, and',
    'a caller can leave out a delta whose implementation it could not find, and',
  ],
  // update-change.ts
  [
    'do not treat them as missing or defer them to the continue workflow.',
    'do not treat them as missing or defer them to a later step.',
  ],
  [
    'and the continue workflow only handles `ready` artifacts.',
    'so it never comes up as the next `ready` artifact.',
  ],
];

/** The template with every text in RETIRED_WORKFLOW_TEXT_REPLACEMENTS replaced. */
export function withoutRetiredWorkflowText(template: SkillTemplate): SkillTemplate {
  let instructions = template.instructions;
  for (const [upstream, fork] of RETIRED_WORKFLOW_TEXT_REPLACEMENTS) {
    instructions = instructions.split(upstream).join(fork);
  }
  return { ...template, instructions };
}

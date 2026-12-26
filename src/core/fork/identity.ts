/**
 * SpecAgile identity: the CLI name and the skill names this fork installs.
 *
 * This file is the fork's own (upstream has no `src/core/fork/`), so a sync
 * never conflicts here. Upstream lists that name skills read these tables, and
 * upstream skill templates are never edited: generated text goes through
 * `applyForkIdentity`, which swaps OpenSpec's CLI and skill names for the
 * fork's (`applyForkNames`) and upstream's layout paths for SpecAgile's
 * (`applyLayoutText`, src/core/fork/layout.ts). See "SpecAgile identity" in
 * FORK.md.
 */

import type { SkillWorkflowId } from '../profiles.js';
import { applyLayoutText } from './layout.js';

/** The executable users run: `specagile init`, `specagile update`, ... */
export const CLI_NAME = 'specagile';

/**
 * The product's name where a tool shows it, such as the GitHub Copilot cloud
 * agent (`name: SpecAgile`). See "SpecAgile identity" in FORK.md.
 */
export const PRODUCT_NAME = 'SpecAgile';

/**
 * The name of SpecAgile's global config and data folders: `specagile` under
 * `$XDG_CONFIG_HOME`/`%APPDATA%`/`~/.config` and `$XDG_DATA_HOME`/
 * `%LOCALAPPDATA%`/`~/.local/share`. OpenSpec's `openspec` folders are never
 * read. See "SpecAgile identity" in FORK.md.
 */
export const GLOBAL_FOLDER_NAME = CLI_NAME;

/** The npm package SpecAgile is published as: `npm install -g specagile`. */
export const PACKAGE_NAME = 'specagile';

/** SpecAgile's repository, where its links and feedback go. */
export const REPOSITORY_URL = 'https://github.com/dariopalminio/specagile';

/** The banner `specagile init` prints above its tool picker. */
export const SPECAGILE_BANNER: string = [
  '█▀▀ █▀▄ █▀▀ █▀▀  ▄▀█ █▀▀ █ █   █▀▀',
  '▄▄█ █▀  ██▄ █▄▄  █▀█ █▄█ █ █▄▄ ██▄',
].join('\n');

/** The name OpenSpec upstream gives its executable. */
export const FORMER_CLI_NAME = 'openspec';

/** Each setting SpecAgile reads from the environment. */
export type EnvSetting =
  | 'skillsScope'
  | 'concurrency'
  | 'noUpdateCheck'
  | 'telemetry'
  | 'noCompletions'
  | 'noAutoConfig'
  | 'noAnimation'
  | 'enableCliAgentOpeners'
  | 'interactive'
  | 'installDir'
  | 'installName'
  | 'downloadUrl'
  | 'releasesUrl';

/**
 * The environment variable SpecAgile reads for each setting. Code reads
 * `process.env[ENV_VAR_NAMES.<setting>]` and messages name the variable from
 * this table. See "SpecAgile identity" in FORK.md.
 */
export const ENV_VAR_NAMES: Readonly<Record<EnvSetting, string>> = {
  skillsScope: 'SPECAGILE_SKILLS_SCOPE',
  concurrency: 'SPECAGILE_CONCURRENCY',
  noUpdateCheck: 'SPECAGILE_NO_UPDATE_CHECK',
  telemetry: 'SPECAGILE_TELEMETRY',
  noCompletions: 'SPECAGILE_NO_COMPLETIONS',
  noAutoConfig: 'SPECAGILE_NO_AUTO_CONFIG',
  noAnimation: 'SPECAGILE_NO_ANIMATION',
  enableCliAgentOpeners: 'SPECAGILE_ENABLE_CLI_AGENT_OPENERS',
  interactive: 'SPECAGILE_INTERACTIVE',
  installDir: 'SPECAGILE_INSTALL_DIR',
  installName: 'SPECAGILE_INSTALL_NAME',
  downloadUrl: 'SPECAGILE_DOWNLOAD_URL',
  releasesUrl: 'SPECAGILE_RELEASES_URL',
};

/**
 * OpenSpec's name for each setting. SpecAgile never reads these from the
 * environment: what is set for OpenSpec does not change SpecAgile. Tests and
 * docs use the table, and `src/commands/install-standalone.ts` names OpenSpec's
 * installer's variables with it. See "SpecAgile identity" in FORK.md.
 */
export const FORMER_ENV_VAR_NAMES: Readonly<Record<EnvSetting, string>> = {
  skillsScope: 'OPENSPEC_SKILLS_SCOPE',
  concurrency: 'OPENSPEC_CONCURRENCY',
  noUpdateCheck: 'OPENSPEC_NO_UPDATE_CHECK',
  telemetry: 'OPENSPEC_TELEMETRY',
  noCompletions: 'OPENSPEC_NO_COMPLETIONS',
  noAutoConfig: 'OPENSPEC_NO_AUTO_CONFIG',
  noAnimation: 'OPENSPEC_NO_ANIMATION',
  enableCliAgentOpeners: 'OPENSPEC_ENABLE_CLI_AGENT_OPENERS',
  interactive: 'OPEN_SPEC_INTERACTIVE',
  installDir: 'OPENSPEC_INSTALL_DIR',
  installName: 'OPENSPEC_INSTALL_NAME',
  downloadUrl: 'OPENSPEC_DOWNLOAD_URL',
  releasesUrl: 'OPENSPEC_RELEASES_URL',
};

/**
 * The router skill's name: upstream's `openspec` (`/openspec`), the entry point
 * to the workflows, installs as `specagile` (`/specagile`). It has no former
 * name: a project's or the machine's `openspec` skill belongs to an OpenSpec
 * install and is never migrated or removed. See "The router skill" in FORK.md.
 */
export const ROUTER_SKILL_DIR = CLI_NAME;

/** The skill each workflow, and the router, installs as: folder name and `name:` field. */
export const SKILL_NAME_BY_WORKFLOW: Readonly<Record<SkillWorkflowId, string>> = {
  router: ROUTER_SKILL_DIR,
  explore: 'sa-explore',
  propose: 'sa-propose',
  specify: 'sa-specify',
  plan: 'sa-plan',
  tasks: 'sa-tasks',
  apply: 'sa-implement',
  verify: 'sa-audit',
  archive: 'sa-archive',
  update: 'sa-update-change',
  sync: 'sa-sync-specs',
};

/**
 * The upstream workflows SpecAgile no longer offers, each with the skill
 * SpecAgile 8 and earlier installed for it. Nothing installs these: they are
 * the exact names `init` and `update` look for to remove what is left of them,
 * never a prefix, so a user's `sa-onboarding` is never touched. What a stored
 * profile does with these ids is in src/core/fork/retired-workflows.ts. See
 * "Workflows removed by this fork" in FORK.md.
 */
export const RETIRED_SKILL_NAME_BY_WORKFLOW = {
  new: 'sa-new-change',
  continue: 'sa-continue-change',
  ff: 'sa-ff-change',
  'bulk-archive': 'sa-bulk-archive-change',
  onboard: 'sa-onboard',
} as const;

export type RetiredWorkflowId = keyof typeof RETIRED_SKILL_NAME_BY_WORKFLOW;

/** The skills of the retired workflows (RETIRED_SKILL_NAME_BY_WORKFLOW). */
export const RETIRED_SKILL_NAMES: readonly string[] = Object.values(RETIRED_SKILL_NAME_BY_WORKFLOW);

/**
 * The name each workflow's skill had before (OpenSpec upstream and earlier
 * versions of this fork). Migration looks up exactly these names, never a
 * `openspec-*` glob, so a user's `openspec-helpers` is never touched. A
 * workflow the fork added after the rename (`tasks`) never had one: read the
 * table through `formerSkillNames`. The retired workflows keep theirs, so a
 * project that comes from OpenSpec is still cleaned up.
 */
export const FORMER_SKILL_NAME_BY_WORKFLOW: Readonly<
  Partial<Record<SkillWorkflowId | RetiredWorkflowId, string>>
> = {
  explore: 'openspec-explore',
  propose: 'openspec-propose',
  specify: 'openspec-specify',
  plan: 'openspec-plan',
  apply: 'openspec-apply-change',
  verify: 'openspec-verify-change',
  archive: 'openspec-archive-change',
  new: 'openspec-new-change',
  continue: 'openspec-continue-change',
  ff: 'openspec-ff-change',
  'bulk-archive': 'openspec-bulk-archive-change',
  onboard: 'openspec-onboard',
  update: 'openspec-update-change',
  sync: 'openspec-sync-specs',
};

/**
 * The `openspec-*` name the fork's own template gives a workflow added after
 * the rename, so its text reads like the others' (`name: openspec-tasks`,
 * `/opsx:tasks` -> `openspec-tasks`). Generated text translates it to the
 * `sa-*` name as it does a former name, but no release ever installed it:
 * migration and detection never look for it, so a user's own
 * `openspec-tasks` skill is left alone.
 */
export const TEMPLATE_ONLY_SKILL_NAME_BY_WORKFLOW: Readonly<Partial<Record<SkillWorkflowId, string>>> = {
  tasks: 'openspec-tasks',
};

/**
 * The `sa-*` name a workflow's skill had in an earlier SpecAgile release:
 * `verify` installed as `sa-verify` from 2.1.1 to 6.0.0. Migration retires it
 * like an `openspec-*` name, but it is SpecAgile's own: the global skills
 * (src/core/global-skills.ts) manage it, and text never translates it (no
 * template says `sa-verify`).
 */
export const FORMER_SA_SKILL_NAME_BY_WORKFLOW: Readonly<
  Partial<Record<SkillWorkflowId | RetiredWorkflowId, string>>
> = {
  verify: 'sa-verify',
};

/** The former `sa-*` names (FORMER_SA_SKILL_NAME_BY_WORKFLOW). */
export const FORMER_SA_SKILL_NAMES: readonly string[] = Object.values(FORMER_SA_SKILL_NAME_BY_WORKFLOW).filter(
  (name): name is string => name !== undefined
);

/**
 * The names a workflow's skill had before: its `openspec-*` name, or none for
 * a workflow the fork added later (`tasks`), then the `sa-*` name an earlier
 * SpecAgile release gave it, if any (`verify`: `sa-verify`).
 */
export function formerSkillNames(workflow: SkillWorkflowId | RetiredWorkflowId): readonly string[] {
  return [FORMER_SKILL_NAME_BY_WORKFLOW[workflow], FORMER_SA_SKILL_NAME_BY_WORKFLOW[workflow]].filter(
    (name): name is string => name !== undefined
  );
}

/** Skills this version writes (`sa-*`). */
export const CURRENT_SKILL_NAMES: readonly string[] = Object.values(SKILL_NAME_BY_WORKFLOW);

/**
 * The `sa-*` skills an install keeps in step with the profile: those this
 * version writes, and the retired ones, which no profile asks for and so are
 * removed like any deselected skill.
 */
export const MANAGED_SKILL_NAMES: readonly string[] = [...CURRENT_SKILL_NAMES, ...RETIRED_SKILL_NAMES];

/** Every former skill name: OpenSpec's (`openspec-*`), then SpecAgile's (`sa-verify`). */
export const FORMER_SKILL_NAMES: readonly string[] = (
  Object.keys(FORMER_SKILL_NAME_BY_WORKFLOW) as (SkillWorkflowId | RetiredWorkflowId)[]
).flatMap(formerSkillNames);

/**
 * Every skill name OpenSpec or SpecAgile has installed: used to detect a set-up
 * project and to honor `keep` lines, never to decide what to write.
 */
export const KNOWN_SKILL_NAMES: readonly string[] = [...MANAGED_SKILL_NAMES, ...FORMER_SKILL_NAMES];

/**
 * The CLI's subcommands, hidden ones included. A test compares this list with
 * `program.commands` in src/cli/index.ts, so a subcommand upstream adds fails
 * that test instead of staying untranslated.
 */
export const CLI_SUBCOMMANDS: readonly string[] = [
  'version',
  'init',
  'experimental',
  'update',
  'install',
  'list',
  'view',
  'change',
  'archive',
  'spec',
  'config',
  'preset',
  'schema',
  'store',
  'doctor',
  'context',
  'workset',
  'validate',
  'show',
  'feedback',
  'completion',
  '__complete',
  'status',
  'instructions',
  'templates',
  'schemas',
  'new',
  'lifecycle',
];

/**
 * Trigger phrases in skill descriptions ("openspec apply", "openspec
 * implement", ...) that are not subcommands. `audit` is sa-audit's phrase;
 * `verify` stays because upstream's verify template, which migration still
 * generates to recognize OpenSpec's `openspec-verify-change`, says it.
 */
export const TRIGGER_VERBS: readonly string[] = [
  'propose',
  'explore',
  'specify',
  'plan',
  'tasks',
  'apply',
  'implement',
  'verify',
  'audit',
  'continue',
  'ff',
  'bulk-archive',
  'onboard',
  'sync',
];

/**
 * The words that, after `openspec `, make a CLI invocation or a trigger
 * phrase: `openspec status ...`, `openspec --version`, "openspec implement".
 */
export const CLI_WORDS: readonly string[] = [
  ...new Set([...CLI_SUBCOMMANDS, '--version', ...TRIGGER_VERBS]),
];

// Text translation only: OpenSpec's former names, and the names fork-owned
// templates use for workflows that never had one
// (TEMPLATE_ONLY_SKILL_NAME_BY_WORKFLOW). Never SpecAgile's former `sa-*`
// names: no template says them, and 2.1's translation never touched them.
// The retired workflows are here too: migration compares what OpenSpec wrote
// for them with their templates, both translated.
const SKILL_NAME_BY_FORMER: ReadonlyMap<string, string> = new Map([
  ...(Object.keys(SKILL_NAME_BY_WORKFLOW) as SkillWorkflowId[]).flatMap((workflow) =>
    [FORMER_SKILL_NAME_BY_WORKFLOW[workflow], TEMPLATE_ONLY_SKILL_NAME_BY_WORKFLOW[workflow]]
      .filter((name): name is string => name !== undefined)
      .map((name): [string, string] => [name, SKILL_NAME_BY_WORKFLOW[workflow]])
  ),
  ...(Object.keys(RETIRED_SKILL_NAME_BY_WORKFLOW) as RetiredWorkflowId[]).map(
    (workflow): [string, string] => [FORMER_SKILL_NAME_BY_WORKFLOW[workflow]!, RETIRED_SKILL_NAME_BY_WORKFLOW[workflow]]
  ),
]);

const CLI_WORD_SET: ReadonlySet<string> = new Set(CLI_WORDS);

// `openspec-<x>` as a whole token. Not after a word character, `.` or `-`, so
// `.openspec-target` and `my-openspec-propose` stay; after `/`, `$` or `:` it
// matches, so `/openspec-propose` and `/skill:openspec-propose` translate.
const FORMER_SKILL_TOKEN = /(?<![\w.-])openspec-[a-z0-9]+(?:-[a-z0-9]+)*(?![\w-])/g;

// `openspec <word>`. Not after `/`, `@`, `.`, `-` or a word character, so
// `@fission-ai/openspec ...` (the npm package) stays.
const CLI_INVOCATION = /(?<![\w/.@-])openspec ([\w-]+)(?![\w-])/g;

/** Exact texts that name the CLI outside an `openspec <word>` form. */
const EXACT_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
  ['Bash(openspec:*)', `Bash(${CLI_NAME}:*)`],
  ['Requires openspec CLI.', `Requires ${CLI_NAME} CLI.`],
  ['Get-Command openspec ', `Get-Command ${CLI_NAME} `],
];

/**
 * Rewrites text written with OpenSpec's names into SpecAgile's: each former
 * skill name in FORMER_SKILL_NAME_BY_WORKFLOW, and each name in
 * TEMPLATE_ONLY_SKILL_NAME_BY_WORKFLOW, becomes its `sa-*` name, each
 * `openspec <word>` with a word in CLI_WORDS becomes `specagile <word>`, and a
 * few exact frontmatter texts name the `specagile` CLI. Project paths
 * (`openspec/changes/`), internal files (`.openspec-target`), "OpenSpec" in
 * prose and anything outside the tables are left as written. This is the
 * whole translation SpecAgile 2.1 applied, so it also tells its output apart.
 *
 * Idempotent: text that already has the fork's names comes back unchanged.
 */
export function applyForkNames(text: string): string {
  let result = text.replace(FORMER_SKILL_TOKEN, (token) => SKILL_NAME_BY_FORMER.get(token) ?? token);
  result = result.replace(CLI_INVOCATION, (match, word: string) =>
    CLI_WORD_SET.has(word) ? `${CLI_NAME} ${word}` : match
  );
  for (const [from, to] of EXACT_REPLACEMENTS) {
    result = result.split(from).join(to);
  }
  return result;
}

/**
 * Rewrites text written by upstream into SpecAgile's identity: its names
 * (`applyForkNames`), then its layout paths (`applyLayoutText`), so
 * `<planningHome.root>/openspec/specs/` reads `<planningHome.root>/specs/`,
 * `<root.path>/openspec/config.yaml` reads `<root.path>/specagile/config.yaml`
 * and a change's `.openspec.yaml` reads `.specagile.yaml`. Internal files
 * (`.openspec-target`, `.openspec-store/`), the store location
 * `~/openspec/<id>` and "OpenSpec" in prose stay.
 *
 * Idempotent: text that already has the fork's identity comes back unchanged.
 */
export function applyForkIdentity(text: string): string {
  return applyLayoutText(applyForkNames(text));
}

/**
 * SpecAgile has no stores, and upstream's skill templates teach them. The
 * templates are never edited: generation takes each store text out with this
 * table, before the fork's identity is applied (`applyForkIdentity`), so every
 * entry is written with OpenSpec's names.
 *
 * It is a table of its own, and not part of the identity, because the identity
 * can be undone exactly and a removed text cannot. `former-skills.ts` also
 * needs the texts with stores, to recognize what OpenSpec wrote.
 *
 * test/fork/no-stores.test.ts fails when an entry is in no template (a sync
 * reworded it) and when a generated skill still names stores (a sync added
 * one). See "No stores" in FORK.md.
 */
import type { SkillTemplate } from '../templates/types.js';
import { STORE_SELECTION_GUIDANCE } from '../templates/workflows/store-selection.js';

type StoreTextReplacement = readonly [upstream: string, withoutStores: string];

export const STORE_TEXT_REPLACEMENTS: ReadonlyArray<StoreTextReplacement> = (
  [
    // Every workflow skill (store-selection.ts).
    [`${STORE_SELECTION_GUIDANCE}\n\n`, ''],

    // The project check (project-root.ts). No error of SpecAgile carries
    // `recovery`, and the paragraph about a broken store declaration becomes the
    // general rule: any error but `no_openspec_root` is shown, not set up over.
    [' (with `--store <id>` when a store is selected). Read the JSON', '. Read the JSON'],
    [
      "If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.\n\n",
      '',
    ],
    [
      'If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project\'s `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved.',
      'If `"root": null` and the `status` error\'s `code` is not `no_openspec_root`, something needs fixing before OpenSpec can be used here.',
    ],
    [
      '(`openspec init`), target a store they already have (`--store <id>`), or continue without',
      '(`openspec init`) or continue without',
    ],

    // Creating a change (create-checkpoint.ts).
    [' (with `--store <id>` for a selected store)', ''],

    // explore.ts
    [', and append `--store "<id>"` only for a registered standalone store. This is', '. This is'],
    [' (same `--store` rule)', ''],
    [' (with `--store <id>` when applicable)', ''],
    [
      ' Keep the selected `--store <id>` on every applicable follow-up `status` and `instructions` command.',
      '',
    ],
    [' (append the confirmed `--store "<id>"` only for a registered standalone store)', ''],

    // propose.ts
    [
      ' (or `openspec instructions create --json --store "<store-id>"` when a registered store was explicitly selected)',
      '',
    ],
    [
      'or run later OpenSpec commands without the selected store.',
      'or run later OpenSpec commands.',
    ],
    [
      ' If the user explicitly selected a registered store, use `openspec context --json --store "<store-id>"`.',
      '',
    ],
    [
      ' This preserves roots selected by a local `store:` pointer or the global `defaultStore`; when a registered store was explicitly selected, append `--store "<store-id>"` to `openspec schemas --json` as well.',
      '',
    ],
    [
      ' If a registered store is selected, append `--store "<store-id>"` to that command and each later OpenSpec command shown below that accepts `--store`.',
      '',
    ],

    // sync-specs.ts
    [
      'use that (store-aware) root for every main-spec path below, not a hardcoded repo path. When a store is selected it points at the store, not the current repository.',
      'use that root for every main-spec path below, not a hardcoded repo path.',
    ],
    [' (these may belong to a selected store, not the repo):', ':'],

    // archive-change.ts and bulk-archive-change.ts
    ['(use the store-aware `planningHome.root`', '(use the `planningHome.root`'],

    // apply-change.ts
    [' Keep the selected store on any follow-up command.', ''],

    // onboard.ts
    ['workflow for this change and the selected store.', 'workflow for this change.'],

    // The router and its references (router.ts, project-config.ts).
    [
      '- If the user names a store, add `--store <id>` to each of these. `openspec store list --json` lists the stores.\n',
      '',
    ],
    [", or in the selected store's config. Define each action", '. Define each action'],
    [', adding `--store <id>` for a selected store.', '.'],
    [
      '## Stores\n\nA store is a separate OpenSpec repository registered on this machine, for specs that live outside the code. `openspec store --help` lists its commands. Most commands accept `--store <id>` to work in a store instead of this project.\n\n',
      '',
    ],
    [
      'If `root.store_id` is set, guidance applies to the whole store. Ask before writing unless the request covers that scope.\n\n',
      '',
    ],
  ] as StoreTextReplacement[]
)
  // Longest first, so a text is replaced before a shorter one inside it.
  .sort((a, b) => b[0].length - a[0].length);

function replaceStoreText(text: string): string {
  let result = text;
  for (const [upstream, withoutStores] of STORE_TEXT_REPLACEMENTS) {
    result = result.split(upstream).join(withoutStores);
  }
  return result;
}

/** The template with every text in STORE_TEXT_REPLACEMENTS replaced, its references included. */
export function withoutStoreText(template: SkillTemplate): SkillTemplate {
  return {
    ...template,
    description: replaceStoreText(template.description),
    instructions: replaceStoreText(template.instructions),
    ...(template.references
      ? {
          references: Object.fromEntries(
            Object.entries(template.references).map(([file, text]) => [file, replaceStoreText(text)])
          ),
        }
      : {}),
  };
}

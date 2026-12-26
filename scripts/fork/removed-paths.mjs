// Paths this fork deliberately removed from upstream OpenSpec.
//
// This list is the single source of truth: scripts/fork/sync-upstream.mjs prunes
// these paths after every upstream merge, test/fork/ checks them, and FORK.md
// documents them (test/fork/fork-docs.test.ts keeps the two in step).
//
// Entries use git's path format: forward slashes on every platform, Windows
// included, exactly as git records and prints them. A directory entry has no
// trailing slash and covers everything inside it.
export const FORK_REMOVED_PATHS = Object.freeze([
  // The documentation site.
  'website',
  'test/website-preview.test.ts',
  // Stores: their code, their pages and their tests ("No stores" in FORK.md).
  'src/core/store',
  'src/commands/store.ts',
  'src/cli/commands/store.ts',
  'src/core/relationship-health.ts',
  'src/core/working-set.ts',
  'src/commands/shared-gather.ts',
  'docs-lab/multi-repo/stores.md',
  'docs-lab/reference/configuration/stores.md',
  'test/core/store',
  'test/core/relationship-health.test.ts',
  'test/core/working-set.test.ts',
  'test/cli-e2e/store-lifecycle.test.ts',
  'test/cli-e2e/view-store-resolution.test.ts',
  'test/commands/store.test.ts',
  'test/commands/store-action-context.test.ts',
  'test/commands/store-git.test.ts',
  'test/commands/store-phantom-root.test.ts',
  'test/commands/store-references.test.ts',
  'test/commands/store-remote.test.ts',
  'test/commands/store-remove-nested.test.ts',
  'test/commands/store-root-selection.test.ts',
  'test/commands/store-setup-no-init-git.test.ts',
  'test/commands/dedicated-store-checkout.test.ts',
  'test/commands/declared-store-fallback.test.ts',
  'test/commands/global-default-store.test.ts',
  // The `change` and `spec` commands: what registered `spec`, and the tests
  // that only ran them ("Commands removed by this fork" in FORK.md).
  'src/cli/commands/spec.ts',
  'test/commands/change.interactive-show.test.ts',
  'test/commands/change.interactive-validate.test.ts',
  'test/commands/spec.interactive-show.test.ts',
  'test/commands/spec.interactive-validate.test.ts',
  'test/core/commands/change-command.list.test.ts',
]);

/**
 * True when `gitPath` (a path as git prints it, with `/` separators) is one of
 * FORK_REMOVED_PATHS or lies inside a listed directory. Explicit lookup only:
 * `website-assets/x` or `test/website-preview.helpers.ts` do not match, and the
 * comparison is case-sensitive, like git's own paths.
 */
export function isForkRemovedPath(gitPath) {
  return FORK_REMOVED_PATHS.some(
    (entry) => gitPath === entry || gitPath.startsWith(`${entry}/`)
  );
}

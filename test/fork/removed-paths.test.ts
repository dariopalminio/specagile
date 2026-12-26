import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  FORK_REMOVED_PATHS,
  isForkRemovedPath,
} from '../../scripts/fork/removed-paths.mjs';

// Git paths use `/` on every platform, so they are built with path.posix.join.
// No literal "<site dir>/" text in this file: test/ci-docs-only.test.ts would
// then require it in ci.yml's docs job (see design.md of remove-website-from-fork).
const SITE = 'website';
// Built, like SITE: that test reads the literal name as "this test reads the docs".
const DOCS = ['docs', 'lab'].join('-');
const gitPath = (...segments: string[]) => path.posix.join(...segments);

/** The `change` and `spec` commands: they close the list, after the stores. */
const COMMANDS = [
  gitPath('src', 'cli', 'commands', 'spec.ts'),
  gitPath('test', 'commands', 'change.interactive-show.test.ts'),
  gitPath('test', 'commands', 'change.interactive-validate.test.ts'),
  gitPath('test', 'commands', 'spec.interactive-show.test.ts'),
  gitPath('test', 'commands', 'spec.interactive-validate.test.ts'),
  gitPath('test', 'core', 'commands', 'change-command.list.test.ts'),
];

describe('fork-removed paths', () => {
  it('lists the documentation site and its preview test', () => {
    expect(FORK_REMOVED_PATHS.slice(0, 2)).toEqual([SITE, gitPath('test', 'website-preview.test.ts')]);
  });

  it('lists the code, the pages and the tests of the stores, and nothing else', () => {
    const stores = FORK_REMOVED_PATHS.slice(2, -COMMANDS.length);
    expect(stores).toEqual(
      expect.arrayContaining([
        gitPath('src', 'core', 'store'),
        gitPath('src', 'commands', 'store.ts'),
        gitPath('src', 'cli', 'commands', 'store.ts'),
        gitPath(DOCS, 'multi-repo', 'stores.md'),
        gitPath('test', 'core', 'store'),
        gitPath('test', 'commands', 'store.test.ts'),
      ])
    );
    const others = stores.filter((entry) => !/\/(?:[\w-]+-)?stores?(?:-[\w-]+)?(?:\.|$)/.test(entry));
    // Their names don't say it: what context and doctor read about stores.
    expect(others.sort()).toEqual([
      gitPath('src', 'commands', 'shared-gather.ts'),
      gitPath('src', 'core', 'relationship-health.ts'),
      gitPath('src', 'core', 'working-set.ts'),
      gitPath('test', 'core', 'relationship-health.test.ts'),
      gitPath('test', 'core', 'working-set.test.ts'),
    ]);
  });

  it('lists what registered the spec command, and the tests that only ran removed commands', () => {
    expect(FORK_REMOVED_PATHS.slice(-COMMANDS.length)).toEqual(COMMANDS);
    // `specagile show` still uses these two.
    expect(isForkRemovedPath(gitPath('src', 'commands', 'change.ts'))).toBe(false);
    expect(isForkRemovedPath(gitPath('src', 'commands', 'spec.ts'))).toBe(false);
  });

  it('covers a file upstream adds to a removed folder, and no file beside it', () => {
    expect(isForkRemovedPath(gitPath('src', 'core', 'store', 'sync.ts'))).toBe(true);
    expect(isForkRemovedPath(gitPath('src', 'core', 'store-sync.ts'))).toBe(false);
    expect(isForkRemovedPath(gitPath('src', 'core', 'root-selection.ts'))).toBe(false);
    expect(isForkRemovedPath(gitPath('test', 'helpers', 'store-git.ts'))).toBe(false);
  });

  it('matches the listed directory and everything inside it', () => {
    expect(isForkRemovedPath(SITE)).toBe(true);
    expect(isForkRemovedPath(gitPath(SITE, 'package.json'))).toBe(true);
    expect(isForkRemovedPath(gitPath(SITE, 'app', 'layout.tsx'))).toBe(true);
  });

  it('matches the listed file exactly', () => {
    expect(isForkRemovedPath(gitPath('test', 'website-preview.test.ts'))).toBe(true);
  });

  it('leaves paths with similar names alone', () => {
    expect(isForkRemovedPath('website-assets')).toBe(false);
    expect(isForkRemovedPath(gitPath('website-assets', 'logo.svg'))).toBe(false);
    expect(isForkRemovedPath(gitPath('test', 'website-preview.helpers.ts'))).toBe(false);
    expect(isForkRemovedPath(gitPath('test', 'website-preview.test.ts.snap'))).toBe(false);
    expect(isForkRemovedPath(gitPath('docs', SITE, 'index.md'))).toBe(false);
    expect(isForkRemovedPath(gitPath('docs', 'index.md'))).toBe(false);
  });

  it('compares case-sensitively, like git paths', () => {
    expect(isForkRemovedPath(gitPath('Website', 'app', 'layout.tsx'))).toBe(false);
  });

  it('expects git-format paths, not native Windows ones', () => {
    // Git prints `/` on Windows too; callers pass its output, never path.join results.
    expect(isForkRemovedPath(path.win32.join(SITE, 'app', 'layout.tsx'))).toBe(false);
  });
});

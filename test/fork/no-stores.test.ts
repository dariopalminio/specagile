import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import { applyForkIdentity } from '../../src/core/fork/identity.js';
import { STORE_TEXT_REPLACEMENTS, withoutStoreText } from '../../src/core/fork/store-text.js';
import {
  generateSkillFiles,
  getSkillTemplates,
  getSkillTemplatesWithStoreText,
} from '../../src/core/shared/skill-generation.js';
import {
  PROJECT_ROOT_GUARD,
  ROUTER_PROJECT_ROOT_GUARD,
} from '../../src/core/templates/workflows/project-root.js';

/**
 * SpecAgile has no stores (see "No stores" in FORK.md), and upstream does.
 * These guards fail when a sync brings store text or store code back.
 */

const repoRoot = path.resolve(__dirname, '..', '..');

/** "store" as a word, its options and its settings; "restore" does not count. */
const STORE_TEXT = /\bstores?\b|--store\b|\bstore_id\b|\bdefaultStore\b/i;

const storeLines = (label: string, text: string): string[] =>
  text
    .split(/\r?\n/)
    .flatMap((line, index) => (STORE_TEXT.test(line) ? [`${label}:${index + 1}: ${line.trim()}`] : []));

function* filesUnder(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* filesUnder(full);
    else yield full;
  }
}

describe('skills without stores', () => {
  it("finds each text of the table in upstream's templates", () => {
    const upstreamText = getSkillTemplatesWithStoreText()
      .flatMap(({ template }) => [
        template.description,
        template.instructions,
        ...Object.values(template.references ?? {}),
      ])
      .join('\n');
    for (const [upstream] of STORE_TEXT_REPLACEMENTS) {
      expect(
        upstreamText.includes(upstream),
        `no template has this text any more; update src/core/fork/store-text.ts:\n${upstream}`
      ).toBe(true);
    }
  });

  it('generates no skill or reference that mentions stores', () => {
    const found = getSkillTemplates().flatMap(({ template, dirName }) =>
      [...generateSkillFiles(template, 'TEST')].flatMap(([file, content]) =>
        storeLines(`${dirName}/${file}`, content)
      )
    );
    expect(found, 'add the text to src/core/fork/store-text.ts').toEqual([]);
  });

  it('publishes no skill that mentions stores', () => {
    const skillsDir = path.join(repoRoot, 'skills');
    const found = [...filesUnder(skillsDir)].flatMap((file) =>
      storeLines(path.relative(repoRoot, file), fs.readFileSync(file, 'utf-8'))
    );
    expect(found, 'run pnpm generate:skills').toEqual([]);
  });

  it('gives no schema instruction that mentions stores', () => {
    const schemasDir = path.join(repoRoot, 'schemas');
    const found = [...filesUnder(schemasDir)].flatMap((file) =>
      storeLines(path.relative(repoRoot, file), fs.readFileSync(file, 'utf-8'))
    );
    expect(found).toEqual([]);
  });

  it('keeps the project check in every skill', () => {
    for (const { template, dirName, workflowId } of getSkillTemplates()) {
      const upstreamGuard = workflowId === 'router' ? ROUTER_PROJECT_ROOT_GUARD : PROJECT_ROOT_GUARD;
      const guard = withoutStoreText({ ...template, instructions: upstreamGuard }).instructions;
      expect(template.instructions, dirName).toContain(guard);

      const shipped = applyForkIdentity(guard);
      expect(shipped).toContain('run `specagile list --json`. Read the JSON even if the command exits non-zero.');
      expect(shipped).toContain("error's `code` is not `no_openspec_root`");
      expect(shipped).toContain("show the user that error's `message` and `fix`");
      expect(shipped).toContain('(`specagile init`) or continue without OpenSpec for this request');
      expect(shipped).toContain('never create the root as a side effect');
    }
  });
});

describe('src/ without stores', () => {
  const srcRoot = path.join(repoRoot, 'src');
  /** Upstream's templates, never edited: store-text.ts takes the stores out when skills are generated. */
  const TEMPLATES = path.join(srcRoot, 'core', 'templates', 'workflows');

  /** Files that name what stores left behind, with the reason. */
  const ALLOWED_FILES: Record<string, string> = {
    'src/core/fork/removed-stores.ts': 'rejects the option and the settings, with a message',
    'src/core/fork/store-text.ts': "quotes upstream's skill text to take the stores out",
  };

  const STORE_CODE: ReadonlyArray<[reason: string, pattern: RegExp]> = [
    ['imports a store module', /(?:from|import)\s*\(?\s*['"][^'"]*\/store(?:\/|\.js)/],
    ['names the --store option', /--store\b/],
    ['reads defaultStore', /\bdefaultStore\b/],
  ];
  const isComment = (line: string) => /^\s*(\/\/|\*|\/\*)/.test(line);

  /** The code lines of `source` (a file at `rel`) that use stores. */
  function storeCode(rel: string, source: string): string[] {
    if (ALLOWED_FILES[rel]) return [];
    return source.split(/\r?\n/).flatMap((line, index) => {
      if (isComment(line)) return [];
      return STORE_CODE.filter(([, pattern]) => pattern.test(line)).map(
        ([reason]) => `${rel}:${index + 1} ${reason}: ${line.trim()}`
      );
    });
  }

  it('uses no store module, option or setting outside the listed files', () => {
    const found = [...filesUnder(srcRoot)]
      .filter((file) => file.endsWith('.ts') && path.dirname(file) !== TEMPLATES)
      .flatMap((file) =>
        storeCode(path.relative(repoRoot, file).split(path.sep).join('/'), fs.readFileSync(file, 'utf-8'))
      );
    expect(found, `see "No stores" in FORK.md:\n${found.join('\n')}`).toEqual([]);
  });

  it('catches what a sync could bring back', () => {
    const file = 'src/core/list.ts';
    expect(storeCode(file, "import { listStores } from './store/operations.js';")).toHaveLength(1);
    expect(storeCode(file, "const { run } = await import('../commands/store.js');")).toHaveLength(1);
    expect(storeCode(file, "  console.log('Pass --store <id> to use one.');")).toHaveLength(1);
    expect(storeCode(file, '  const id = getGlobalConfig().defaultStore;')).toHaveLength(1);
    expect(storeCode(file, "  // upstream's --store, which the fork does not have")).toEqual([]);
    expect(storeCode(file, "import { restore } from './restore.js';")).toEqual([]);
  });

  it('keeps every exception pointing at a file that exists', () => {
    for (const rel of Object.keys(ALLOWED_FILES)) {
      expect(fs.existsSync(path.join(repoRoot, ...rel.split('/'))), rel).toBe(true);
    }
  });
});

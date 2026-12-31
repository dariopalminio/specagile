// check-living-spec.mjs — keeps specs/features/ as the single source of truth.
//
// Enforces LSPEC-05 (for @unit and @build), LSPEC-07 and LSPEC-37 … LSPEC-40 of
// docs/guardrails/bdd-cucumber-checklist.md and prints the id of each breach.
//
// Usage: node tools/check-living-spec.mjs [repo-root]
//
// Limits: reads English Gherkin keywords. LSPEC-40 checks that a test with the name of the
// scenario exists and is not skipped itself; that it passes is up to the test run, and a
// skipped enclosing `describe` is not detected.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const ROOT = resolve(process.argv[2] ?? '.');
const FEATURES_DIR = join(ROOT, 'specs', 'features');
const TESTS_DIR = join(ROOT, 'packages');

/** Who verifies a scenario that Cucumber does not run. Without any of them, it is E2E. */
const LEVEL_TAGS = ['@unit', '@build', '@manual'];
/** Levels whose scenarios need an automated test with their name. */
const TESTED_TAGS = ['@unit', '@build'];
/** When a scenario runs. Meaningless for the tested levels, whose tests always run. */
const RUN_TAGS = ['@smoke', '@sanity', '@regression'];

const SCENARIO = /^(?:Scenario|Scenario Outline|Scenario Template|Example):\s*(.*)$/;
const TEST_FILE = /\.(?:test|build)\.tsx?$/;
const IGNORED_DIRS = new Set(['node_modules', 'dist', '.turbo']);

const failures = [];
const fail = (id, message) => failures.push({ id, message });
const show = (file) => relative(ROOT, file).split(sep).join('/');

function walk(dir, accepts) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return IGNORED_DIRS.has(entry.name) ? [] : walk(path, accepts);
    return accepts(entry.name) ? [path] : [];
  });
}

/** Feature, rules and scenarios of a file, with the tags written above each one. */
function parseFeature(file) {
  const feature = { file, tags: [], rules: [], scenarios: [] };
  let tags = [];
  let openRule = null; // rule whose description is still being read
  let docString = null;

  readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    const fence = line.match(/^("""|```)/)?.[1];
    if (docString) {
      if (fence === docString) docString = null;
      return;
    }
    if (fence) {
      docString = fence;
      return;
    }
    if (!line || line.startsWith('#')) return;

    if (line.startsWith('@')) {
      tags.push(...line.replace(/\s+#.*$/, '').split(/\s+/));
      openRule = null;
      return;
    }

    const scenario = line.match(SCENARIO);
    if (line.startsWith('Feature:')) {
      feature.tags = tags;
    } else if (line.startsWith('Rule:')) {
      openRule = { name: line.slice('Rule:'.length).trim(), tags, line: index + 1, text: '', scenarios: 0 };
      feature.rules.push(openRule);
    } else if (scenario) {
      openRule = null;
      feature.scenarios.push({ name: scenario[1].trim(), tags, line: index + 1, file });
      const rule = feature.rules.at(-1);
      if (rule) rule.scenarios += 1;
    } else if (line.startsWith('Background:')) {
      openRule = null;
    } else if (openRule) {
      openRule.text += ` ${line}`;
    }
    tags = [];
  });

  return feature;
}

/** Titles of the `it`, `test` and `describe` calls, and whether any of them is active. */
function readTestTitles() {
  const titles = new Map();
  for (const file of walk(TESTS_DIR, (name) => TEST_FILE.test(name))) {
    const code = readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const match of code.matchAll(/\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1\s*,/g)) {
      const callee = [...code.slice(0, match.index + 1).matchAll(/\b(?:it|test|describe)((?:\.\w+)*)\s*\(/g)].at(-1);
      if (!callee) continue;
      const title = match[2].replace(/\\(.)/g, '$1');
      const isActive = !/\.(?:skip|todo)\b/.test(callee[1]);
      titles.set(title, titles.get(title) || isActive);
    }
  }
  return titles;
}

const levelsOf = (tags) => LEVEL_TAGS.filter((tag) => tags.includes(tag));

const features = walk(FEATURES_DIR, (name) => name.endsWith('.feature')).map(parseFeature);
if (features.length === 0) fail('LSPEC-01', `no .feature found in ${show(FEATURES_DIR)}`);

const testTitles = readTestTitles();
const testedNames = new Map();

for (const feature of features) {
  const file = show(feature.file);

  if (levelsOf(feature.tags).length > 0) {
    fail('LSPEC-07', `${file}: ${levelsOf(feature.tags).join(' ')} above Feature:`);
  }

  const capability = relative(FEATURES_DIR, feature.file).replace(/\.feature$/, '');
  const duplicate = join(ROOT, 'specs', capability, 'spec.md');
  if (existsSync(duplicate)) fail('LSPEC-37', `${show(duplicate)} duplicates ${file}`);

  for (const rule of feature.rules) {
    const where = `${file}:${rule.line}: Rule "${rule.name}"`;
    if (levelsOf(rule.tags).length > 0) fail('LSPEC-07', `${where} carries ${levelsOf(rule.tags).join(' ')}`);
    if (!/\bMUST\b/.test(rule.text)) fail('LSPEC-38', `${where} has no normative text with MUST`);
    if (rule.scenarios === 0) fail('LSPEC-38', `${where} has no scenario`);
  }

  for (const scenario of feature.scenarios) {
    const where = `${file}:${scenario.line}: "${scenario.name}"`;
    const levels = levelsOf(scenario.tags);
    if (levels.length > 1) fail('LSPEC-39', `${where} has more than one level: ${levels.join(' ')}`);
    if (!levels.some((level) => TESTED_TAGS.includes(level))) continue;

    const runTags = RUN_TAGS.filter((tag) => scenario.tags.includes(tag));
    if (runTags.length > 0) fail('LSPEC-05', `${where} is ${levels.join(' ')}: remove ${runTags.join(' ')}`);

    if (testedNames.has(scenario.name)) {
      fail('LSPEC-40', `${where} repeats the name used in ${testedNames.get(scenario.name)}`);
    }
    testedNames.set(scenario.name, `${file}:${scenario.line}`);

    if (!testTitles.has(scenario.name)) fail('LSPEC-40', `${where} has no test with its name`);
    else if (!testTitles.get(scenario.name)) fail('LSPEC-40', `${where}: its test is skipped`);
  }
}

if (failures.length > 0) {
  for (const { id, message } of failures) console.error(`FAIL ${id}\n${message}`);
  process.exit(1);
}

const scenarios = features.flatMap((feature) => feature.scenarios);
const count = (tag) => scenarios.filter(({ tags }) => tags.includes(tag)).length;
const others = LEVEL_TAGS.map((tag) => `${count(tag)} ${tag}`).join(', ');
const e2e = scenarios.filter(({ tags }) => levelsOf(tags).length === 0).length;
console.log(`Living spec OK: ${features.length} features, ${e2e} E2E scenarios, ${others}`);

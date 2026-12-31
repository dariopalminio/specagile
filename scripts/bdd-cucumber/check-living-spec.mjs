// Static checks for English Gherkin under specs/features/ only.
// LSPEC-01, LSPEC-03 … LSPEC-07, LSPEC-38, LSPEC-39 and title uniqueness in LSPEC-40.
// LSPEC-06 checks static eligibility. Discovery and outcomes require suite reports.
//
// Usage: node tools/check-living-spec.mjs [repo-root]

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

/** Levels whose scenarios need an automated test with their name. */
const TESTED_TAGS = ['@unit', '@build', '@api'];
const LEVEL_TAGS = [...TESTED_TAGS, '@manual'];
/** When a scenario runs. Meaningless for the tested levels, whose tests always run. */
const RUN_TAGS = ['@smoke', '@sanity', '@regression'];

const SCENARIO = /^(?:Scenario|Scenario Outline|Scenario Template|Example):\s*(.*)$/;
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function featureFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return featureFiles(path);
    return entry.isFile() && entry.name.endsWith('.feature') ? [path] : [];
  });
}

/** Feature, rules and scenarios of a file, with the tags written above each one. */
function parseFeature(file) {
  const feature = { file, line: 0, tags: [], rules: [], scenarios: [] };
  let tags = [];
  let openRule = null; // rule whose description is still being read
  let docString = null;
  let currentScenario = null;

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
      feature.line = index + 1;
      feature.tags = tags;
    } else if (line.startsWith('Rule:')) {
      currentScenario = null;
      openRule = { name: line.slice('Rule:'.length).trim(), tags, line: index + 1, text: '', scenarios: 0 };
      feature.rules.push(openRule);
    } else if (scenario) {
      openRule = null;
      const rule = feature.rules.at(-1);
      currentScenario = {
        rule: rule?.name, name: scenario[1].trim(), tags, line: index + 1, ruleTags: rule?.tags ?? [], examples: [],
        outline: /^Scenario (?:Outline|Template):/.test(line),
        hasSteps: false,
      };
      feature.scenarios.push(currentScenario);
      if (rule) rule.scenarios += 1;
    } else if (/^(?:Examples|Scenarios):/.test(line)) {
      currentScenario?.examples.push({ tags, line: index + 1, rows: 0 });
      openRule = null;
    } else if (line.startsWith('Background:')) {
      currentScenario = null;
      openRule = null;
    } else if (currentScenario) {
      const group = currentScenario.examples.at(-1);
      if (!group && /^(?:Given|When|Then|And|But|\*)\s+\S/.test(line)) {
        currentScenario.hasSteps = true;
      } else if (group && /^\|.*\|$/.test(line)) {
        group.rows += 1;
      }
    } else if (openRule) {
      openRule.text += ` ${line}`;
    }
    tags = [];
  });

  return feature;
}

function checkFeatureTags(feature, file, featuresDir, fail) {
  const parts = relative(featuresDir, feature.file).slice(0, -'.feature'.length).split(sep);
  const canonical = parts.length === 3 && parts.every((part) => KEBAB_CASE.test(part));
  if (!canonical) {
    fail('LSPEC-01', file + ': move to specs/features/<domain>/<capability>/<feature>.feature in kebab-case');
  }
  if (!feature.line) {
    fail('LSPEC-03', file + ': missing Feature:');
    return;
  }
  if (!canonical) return;
  const [domain, capability] = parts;
  const where = file + ':' + feature.line;
  if (!feature.tags.includes('@' + capability)) {
    fail('LSPEC-03', where + ': missing capability tag @' + capability);
  }
  if (!feature.tags.includes('@' + domain)) {
    fail('LSPEC-04', where + ': missing domain tag @' + domain);
  }
}

const levelsOf = (tags) => LEVEL_TAGS.filter((tag) => tags.includes(tag));

function hasRunnableExamples({ outline, examples }) {
  if (!examples.length) return !outline;
  // The first row of each Examples table is its header.
  return examples.some((group) => group.rows > 1 && !group.tags.includes('@wip'));
}

export function checkLivingSpec(root = '.') {
  const featuresDir = resolve(root, 'specs', 'features');
  const show = (file) => relative(root, file).split(sep).join('/');
  const failures = [];
  const fail = (id, message) => failures.push({ id, message });
  const features = featureFiles(featuresDir).map(parseFeature);
  if (features.length === 0) fail('LSPEC-01', `no .feature found in ${show(featuresDir)}`);

  const testedNames = new Map();

  for (const feature of features) {
    const file = show(feature.file);

    if (levelsOf(feature.tags).length > 0) {
      fail('LSPEC-07', `${file}: ${levelsOf(feature.tags).join(' ')} above Feature:`);
    }

    checkFeatureTags(feature, file, featuresDir, fail);

    for (const rule of feature.rules) {
      const where = `${file}:${rule.line}: Rule "${rule.name}"`;
      if (levelsOf(rule.tags).length > 0) fail('LSPEC-07', `${where} carries ${levelsOf(rule.tags).join(' ')}`);
      if (!rule.name) fail('LSPEC-38', where + ': missing rule name');
      if (!/\bMUST\b/.test(rule.text)) fail('LSPEC-38', `${where} has no normative text with MUST`);
      if (rule.scenarios === 0) fail('LSPEC-38', `${where} has no scenario`);
    }

    const e2e = feature.scenarios.filter(({ tags }) => levelsOf(tags).length === 0);
    const inProgress = feature.tags.includes('@wip');
    if (e2e.length > 0) {
      const smoke = e2e.some((scenario) =>
        scenario.tags.includes('@smoke') && !scenario.tags.includes('@wip') &&
        !scenario.ruleTags.includes('@wip') && hasRunnableExamples(scenario)
      );
      if (inProgress || !smoke) {
        fail('LSPEC-06', `${file}: missing runnable E2E @smoke`);
      }
    } else if (!feature.scenarios.some(({ tags }) => TESTED_TAGS.some((tag) => tags.includes(tag)))) {
      fail('LSPEC-06', `${file}: missing automated scenario`);
    }

    for (const scenario of feature.scenarios) {
      for (const group of scenario.examples) {
        const inherited = levelsOf(group.tags);
        if (inherited.length) fail('LSPEC-07', `${file}:${group.line}: ${inherited.join(' ')} above Examples:`);
      }
      const where = `${file}:${scenario.line}: "${scenario.name}"`;
      if (!scenario.hasSteps) fail('LSPEC-06', where + ' has no steps');
      if (scenario.outline && !scenario.examples.some((group) => group.rows > 1)) {
        fail('LSPEC-06', where + ' has no example data rows');
      }
      const levels = levelsOf(scenario.tags);
      scenario.level = levels[0] ?? 'E2E';
      if (levels.length > 1) fail('LSPEC-39', `${where} has more than one level: ${levels.join(' ')}`);
      const runTags = RUN_TAGS.filter((tag) => scenario.tags.includes(tag));
      if (!levels.some((level) => TESTED_TAGS.includes(level))) {
        if (!runTags.length) fail('LSPEC-05', `${where}: missing run-level tag`);
        continue;
      }
      if (runTags.length > 0) fail('LSPEC-05', `${where} is ${levels.join(' ')}: remove ${runTags.join(' ')}`);

      if (!scenario.name) {
        fail('LSPEC-40', where + ': missing scenario title');
        continue;
      }
      if (testedNames.has(scenario.name)) {
        fail('LSPEC-40', `${where} repeats the name used in ${testedNames.get(scenario.name)}`);
      }
      testedNames.set(scenario.name, `${file}:${scenario.line}`);
    }
  }

  if (failures.length > 0) {
    throw new Error(failures.map(({ id, message }) => `FAIL ${id}\n${message}`).join('\n'));
  }

  const scenarios = features.flatMap((feature) => feature.scenarios);
  const count = (tag) => scenarios.filter(({ tags }) => tags.includes(tag)).length;
  const others = LEVEL_TAGS.map((tag) => `${count(tag)} ${tag}`).join(', ');
  const e2e = scenarios.filter(({ tags }) => levelsOf(tags).length === 0).length;
  console.log(`Living spec OK (static checks): ${features.length} features, ${e2e} E2E scenarios, ${others}`);
  return features;
}

if (import.meta.main) {
  try {
    checkLivingSpec(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

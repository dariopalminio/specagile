// Run from the project root. See presets/README.md for the evidence review.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { checkLivingSpec } from './check-living-spec.mjs';

const [change, mode] = process.argv.slice(2);
const changeDir = `changes/${change}`;
const report = `${changeDir}/bdd-evidence.json`;

function specagile(...args) {
  // Windows npm installs expose a .cmd shim. Only fixed flags and the checked ID reach it.
  return execFileSync('specagile', args, {
    shell: process.platform === 'win32',
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function fingerprint(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function uniqueNames(names, location) {
  if (!names.length || names.some((name) => !name) || new Set(names).size !== names.length) {
    throw new Error(`${location}: missing or duplicate scenarios`);
  }
  return names.sort();
}

function buildReport(features) {
  const { deltas } = JSON.parse(specagile('show', change, '--type', 'change', '--json'));
  const files = {};
  const mappings = [];
  for (const { spec, operation, requirement, rename } of deltas) {
    const delta = `${changeDir}/specs/${spec}/spec.md`;
    const file = `specs/features/${spec}.feature`;
    if (!existsSync(delta)) throw new Error(`Missing delta: ${delta}`);
    if (existsSync(`specs/${spec}/spec.md`)) throw new Error(`Migrate specs/${spec}/spec.md first`);
    const feature = features.find((item) => item.file === resolve(file));
    files[delta] = fingerprint(delta);
    files[file] = feature ? fingerprint(file) : null;

    const rule = rename?.to ?? requirement?.name;
    const where = `${file} / ${rule}`;
    if (!rule) throw new Error(`${delta}: missing requirement name`);
    const mapping = { operation, delta, file, rule, scenarios: [] };
    mappings.push(mapping);
    const rules = feature?.rules ?? [];
    if (operation === 'REMOVED') {
      if (rules.some((item) => item.name === rule)) throw new Error(`${where}: still present`);
      continue;
    }
    if (operation === 'RENAMED') {
      mapping.from = rename.from;
      if (rules.some((item) => item.name === rename.from)) throw new Error(`${file}: still contains ${rename.from}`);
    } else if (!['ADDED', 'MODIFIED'].includes(operation)) {
      throw new Error(`${delta}: unknown operation ${operation}`);
    }
    if (rules.filter((item) => item.name === rule).length !== 1) {
      throw new Error(`${where}: expected exactly one Rule`);
    }
    const scenarios = feature.scenarios.filter((item) => item.rule === rule);
    const names = uniqueNames(scenarios.map((item) => item.name), where);
    if (!rename) {
      const expected = uniqueNames(requirement.scenarios.map((item) => item.name), delta);
      if (!isDeepStrictEqual(expected, names)) {
        throw new Error(`${where}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(names)}`);
      }
    }
    for (const { name, level } of scenarios) {
      mapping.scenarios.push({ name, level, result: 'pending', evidence: '' });
    }
  }
  if (!mappings.length) throw new Error(`${change}: no BDD deltas found`);
  return { change, reviewed: false, files, mappings };
}

function verify(expected) {
  if (!existsSync(report)) throw new Error(`Missing ${report}. Run node tools/archive-bdd.mjs ${change} --prepare`);
  const recorded = JSON.parse(readFileSync(report, 'utf8'));
  if (recorded.reviewed !== true) throw new Error(`${report}: semantic review required`);
  if (recorded.change !== change || !isDeepStrictEqual(recorded.files, expected.files)) {
    throw new Error(`${report}: stale evidence. Review the current deltas and features again`);
  }
  // Only result and evidence are editable within each mapping.
  for (const [index, mapping] of expected.mappings.entries()) {
    for (const [position, scenario] of mapping.scenarios.entries()) {
      const entry = recorded.mappings?.[index]?.scenarios?.[position];
      if (!entry || entry.name !== scenario.name || entry.level !== scenario.level) {
        throw new Error(`${mapping.file} / ${mapping.rule}: missing or mismatched scenario ${scenario.name}`);
      }
      if (scenario.level === '@manual' && entry.result === 'pending') continue;
      if (entry.result !== 'passed' || typeof entry.evidence !== 'string' || !entry.evidence.trim()) {
        throw new Error(`${mapping.file} / ${scenario.name}: missing passing ${scenario.level} evidence`);
      }
      scenario.result = entry.result;
      scenario.evidence = entry.evidence;
    }
  }
  if (!isDeepStrictEqual(recorded.mappings, expected.mappings)) {
    throw new Error(`${report}: mappings differ from the current deltas and features`);
  }
}

function main() {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change ?? '') || process.argv.length > 4 ||
      (mode !== undefined && mode !== '--prepare')) {
    throw new Error('Usage: node tools/archive-bdd.mjs <change> [--prepare]');
  }
  if (!existsSync(`${changeDir}/proposal.md`)) throw new Error(`Missing ${changeDir}/proposal.md`);
  const features = checkLivingSpec();
  const expected = buildReport(features);
  if (mode === '--prepare') {
    writeFileSync(report, JSON.stringify(expected, null, 2) + '\n', { flag: 'wx' });
    console.log(`Review ${report} and record suite results before archiving.`);
    return;
  }
  verify(expected);
  process.stdout.write(specagile('archive', change, '--skip-specs', '-y'));
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

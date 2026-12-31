import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  CHANGE_METADATA_FILE_NAME,
  getArchiveDir,
  getChangeDir,
  getConfigFile,
  getSpecFile,
  getSpecsDir,
} from '../helpers/layout.js';
import { withPrependedPathEnv } from '../helpers/path-env.js';
import { cliProjectRoot, testBinary } from '../helpers/run-cli.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';

/**
 * The script a project copies from scripts/bdd-cucumber/ to archive a change
 * under the bdd-cucumber preset. It runs `specagile` from the PATH, so these
 * tests put this checkout's CLI there: CI has none installed, and a developer's
 * machine may have another version.
 */

const SCRIPTS_DIR = path.join(cliProjectRoot, 'scripts', 'bdd-cucumber');
const CHANGE = 'place-order';
const CAPABILITY = 'shop/orders/checkout';

/** Puts a `specagile` that runs this checkout's CLI in `binDir`. */
function writeCliShim(binDir: string): void {
  const command = (
    testBinary ? [testBinary] : [process.execPath, path.join(cliProjectRoot, 'bin', 'specagile.js')]
  )
    .map((part) => JSON.stringify(part))
    .join(' ');
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(path.join(binDir, 'specagile'), `#!/bin/sh\nexec ${command} "$@"\n`, { mode: 0o755 });
  // cmd.exe takes backslashes as they are, so undo the JSON escaping.
  fs.writeFileSync(path.join(binDir, 'specagile.cmd'), `@echo off\r\n${command.replaceAll('\\\\', '\\')} %*\r\n`);
}

const requirement = (name: string, ...scenarios: string[]) =>
  [
    `### Requirement: ${name}`,
    'The shop MUST accept orders.',
    ...scenarios.flatMap((scenario) => [
      `#### Scenario: ${scenario}`,
      '- **WHEN** the customer checks out',
      '- **THEN** the order is accepted',
    ]),
    '',
  ].join('\n');

const rule = (name: string, ...scenarios: Array<[title: string, tags?: string]>) =>
  [
    `  Rule: ${name}`,
    '    The shop MUST accept orders.',
    ...scenarios.flatMap(([title, tags = '@api']) => [
      `    ${tags}`,
      `    Scenario: ${title}`,
      '      Then the order is accepted',
    ]),
    '',
  ].join('\n');

const FEATURE_HEAD = '@shop @orders\nFeature: Checkout\n';
const ADDED = '## ADDED Requirements\n' + requirement('Place orders', 'Submit the basket');
const PLACE_ORDERS = FEATURE_HEAD + rule('Place orders', ['Submit the basket']);

describe('archive-bdd.mjs', { timeout: 120_000 }, () => {
  let binDir: string;
  let env: NodeJS.ProcessEnv;
  let root: string;
  let changeDir: string;
  let delta: string;
  let feature: string;
  let report: string;

  beforeAll(() => {
    binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdd-archive-bin-'));
    writeCliShim(binDir);
    env = withPrependedPathEnv(process.env, binDir);
  });

  afterAll(() => cleanupTempPath(binDir));

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'bdd-archive-'));
    changeDir = getChangeDir(root, CHANGE);
    delta = path.join(changeDir, 'specs', ...CAPABILITY.split('/'), 'spec.md');
    feature = path.join(getSpecsDir(root), 'features', 'shop', 'orders', 'checkout.feature');
    report = path.join(changeDir, 'bdd-evidence.json');

    fs.mkdirSync(path.join(root, 'tools'));
    for (const script of ['archive-bdd.mjs', 'check-living-spec.mjs']) {
      fs.copyFileSync(path.join(SCRIPTS_DIR, script), path.join(root, 'tools', script));
    }
    write(getConfigFile(root), 'schema: spec-driven\n');
    write(
      path.join(changeDir, 'proposal.md'),
      '# Place order\n\n## Why\nCustomers need to place an order without calling the shop first.\n\n## What Changes\n- Accept orders.\n'
    );
    write(path.join(changeDir, 'tasks.md'), '- [x] 1.1 Place orders\n');
    write(delta, ADDED);
    write(feature, PLACE_ORDERS);
  });

  afterEach(() => cleanupTempPath(root));

  function write(file: string, content: string): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }

  function run(...args: string[]) {
    return spawnSync(process.execPath, [path.join('tools', 'archive-bdd.mjs'), CHANGE, ...args], {
      cwd: root,
      env,
      encoding: 'utf8',
    });
  }

  function prepare(): void {
    const result = run('--prepare');
    expect(result.status, result.stdout + result.stderr).toBe(0);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const readReport = (): any => JSON.parse(fs.readFileSync(report, 'utf8'));

  /** Completes the report as a reviewer would; `edit` changes it before it is saved. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function review(edit: (evidence: any, scenarios: any[]) => void = () => {}): void {
    const evidence = readReport();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const scenarios = evidence.mappings.flatMap((mapping: any) => mapping.scenarios);
    evidence.reviewed = true;
    for (const scenario of scenarios) {
      Object.assign(scenario, { result: 'passed', evidence: `API suite run 42 / ${scenario.name}` });
    }
    edit(evidence, scenarios);
    fs.writeFileSync(report, JSON.stringify(evidence));
  }

  /** The archived change's folder. */
  function expectArchived(): string {
    const result = run();
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(fs.existsSync(changeDir)).toBe(false);
    const entries = fs.readdirSync(getArchiveDir(root));
    expect(entries).toHaveLength(1);
    return path.join(getArchiveDir(root), entries[0]);
  }

  function expectBlocked(message: RegExp, ...args: string[]): void {
    const result = run(...args);
    expect(result.status, result.stdout + result.stderr).toBe(1);
    expect(result.stderr).toMatch(message);
    expect(fs.existsSync(path.join(changeDir, 'proposal.md'))).toBe(true);
    const archive = getArchiveDir(root);
    expect(fs.existsSync(archive) ? fs.readdirSync(archive) : []).toEqual([]);
  }

  it('archives a reviewed change with its report and leaves no permanent spec.md', () => {
    prepare();
    review();
    const archived = expectArchived();
    expect(fs.existsSync(path.join(archived, 'bdd-evidence.json'))).toBe(true);
    expect(fs.existsSync(feature)).toBe(true);
    expect(fs.existsSync(getSpecFile(root, CAPABILITY))).toBe(false);
  });

  it.each([
    ['MODIFIED', '## MODIFIED Requirements\n' + requirement('Place orders', 'Submit the basket')],
    [
      'REMOVED',
      '## REMOVED Requirements\n### Requirement: Order by phone\n**Reason**: Nobody uses it.\n**Migration**: Order online.\n',
    ],
    [
      'RENAMED',
      '## RENAMED Requirements\n- FROM: `### Requirement: Order by phone`\n- TO: `### Requirement: Place orders`\n',
    ],
  ])('archives a %s requirement the feature already reflects', (operation, content) => {
    write(delta, content);
    prepare();
    expect(readReport().mappings).toMatchObject([{ operation }]);
    review();
    expectArchived();
  });

  it('drafts a pending entry per scenario and keeps a report that already exists', () => {
    prepare();
    expect(readReport()).toMatchObject({
      change: CHANGE,
      reviewed: false,
      mappings: [
        {
          operation: 'ADDED',
          rule: 'Place orders',
          scenarios: [{ name: 'Submit the basket', level: '@api', result: 'pending', evidence: '' }],
        },
      ],
    });
    review();
    const completed = fs.readFileSync(report, 'utf8');
    expectBlocked(/EEXIST/, '--prepare');
    expect(fs.readFileSync(report, 'utf8')).toBe(completed);
  });

  it.each([
    [
      'has a scenario the delta lacks',
      ADDED,
      FEATURE_HEAD + rule('Place orders', ['Submit the basket'], ['Save the basket']),
      /expected \["Submit the basket"\], found \["Save the basket","Submit the basket"\]/,
    ],
    [
      'lacks a scenario of the delta',
      '## ADDED Requirements\n' + requirement('Place orders', 'Submit the basket', 'Save the basket'),
      PLACE_ORDERS,
      /expected \["Save the basket","Submit the basket"\], found \["Submit the basket"\]/,
    ],
    [
      'still has a removed rule',
      '## REMOVED Requirements\n### Requirement: Place orders\n**Reason**: Unused.\n**Migration**: None.\n',
      PLACE_ORDERS,
      /Place orders: still present/,
    ],
    [
      'still has the former name of a rule',
      '## RENAMED Requirements\n- FROM: `### Requirement: Place orders`\n- TO: `### Requirement: Create orders`\n',
      PLACE_ORDERS,
      /still contains Place orders/,
    ],
    ['breaks a static rule', ADDED, PLACE_ORDERS.replace('MUST', 'might'), /LSPEC-38/],
  ])('drafts nothing when the feature %s', (_case, deltaContent, featureContent, message) => {
    write(delta, deltaContent);
    write(feature, featureContent);
    expectBlocked(message, '--prepare');
    expect(fs.existsSync(report)).toBe(false);
  });

  it('asks to migrate an inherited spec.md first', () => {
    const inherited = getSpecFile(root, CAPABILITY);
    write(inherited, '# Checkout\n');
    expectBlocked(/Migrate specs\/shop\/orders\/checkout\/spec\.md first/, '--prepare');
    expectBlocked(/Migrate specs\/shop\/orders\/checkout\/spec\.md first/);
    expect(fs.existsSync(inherited)).toBe(true);
  });

  it('says a change that skips specs has no deltas', () => {
    fs.rmSync(path.join(changeDir, 'specs'), { recursive: true });
    write(path.join(changeDir, CHANGE_METADATA_FILE_NAME), 'schema: spec-driven\nskip_specs: true\n');
    expectBlocked(/no BDD deltas found/, '--prepare');
    expectBlocked(/no BDD deltas found/);
  });

  it('requires a complete, reviewed report', () => {
    expectBlocked(/Missing .*bdd-evidence\.json.*--prepare/);
    prepare();
    expectBlocked(/semantic review required/);
    review((_evidence, [scenario]) => (scenario.result = 'pending'));
    expectBlocked(/Submit the basket: missing passing @api evidence/);
    review((_evidence, [scenario]) => (scenario.evidence = ' '));
    expectBlocked(/Submit the basket: missing passing @api evidence/);
    review((evidence) => (evidence.mappings[0].operation = 'MODIFIED'));
    expectBlocked(/mappings differ/);
  });

  it.each([
    ['delta', () => write(delta, ADDED.replace('MUST accept', 'MUST reject'))],
    ['feature', () => write(feature, PLACE_ORDERS.replace('is accepted', 'is rejected'))],
  ])('rejects the evidence once the %s changes', (_name, change) => {
    prepare();
    review();
    change();
    expectBlocked(/stale evidence/);
  });

  it('archives a pending manual scenario as pending', () => {
    write(delta, '## ADDED Requirements\n' + requirement('Place orders', 'Submit the basket', 'Read the receipt'));
    write(
      feature,
      FEATURE_HEAD + rule('Place orders', ['Submit the basket'], ['Read the receipt', '@manual @regression'])
    );
    prepare();
    review((_evidence, scenarios) => {
      Object.assign(
        scenarios.find((scenario) => scenario.level === '@manual'),
        { result: 'pending', evidence: '' }
      );
    });
    const archived = expectArchived();
    const { mappings } = JSON.parse(fs.readFileSync(path.join(archived, 'bdd-evidence.json'), 'utf8'));
    expect(mappings[0].scenarios).toContainEqual({
      name: 'Read the receipt',
      level: '@manual',
      result: 'pending',
      evidence: '',
    });
  });
});

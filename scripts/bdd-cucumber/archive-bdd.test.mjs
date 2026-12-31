// node --test scripts/bdd-cucumber/archive-bdd.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

test('BDD archive keeps the change active until current evidence covers the delta', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'bdd-archive-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const change = join(root, 'changes', 'place-order');
  const delta = join(change, 'specs', 'shop', 'orders', 'checkout', 'spec.md');
  const feature = join(root, 'specs', 'features', 'shop', 'orders', 'checkout.feature');
  const report = join(change, 'bdd-evidence.json');
  function write(file, text) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }

  for (const script of ['archive-bdd.mjs', 'check-living-spec.mjs']) {
    write(join(root, 'tools', script), readFileSync(join(import.meta.dirname, script)));
  }
  write(join(root, 'specagile', 'config.yaml'), 'schema: spec-driven\n');
  write(join(change, 'proposal.md'), '# Place order\n## Why\nCustomers need to place an order.\n## What Changes\n- Accept orders.\n');
  write(join(change, 'tasks.md'), '- [x] Place orders\n');
  const added = `## ADDED Requirements
### Requirement: Place orders
The shop MUST accept orders.
#### Scenario: Submit the basket
- **WHEN** the customer checks out
- **THEN** the order is accepted
`;
  write(delta, added);
  const valid = `@shop @orders
Feature: Checkout
  Rule: Place orders
    The shop MUST accept orders.
    @api
    Scenario: Submit the basket
      Then the order is accepted
`;
  function run(...args) {
    return spawnSync(process.execPath, ['tools/archive-bdd.mjs', 'place-order', ...args],
      { cwd: root, encoding: 'utf8' });
  }
  function blocked(message) {
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, message);
    assert.ok(existsSync(change));
    assert.ok(!existsSync(join(root, 'changes', 'archive')) || !readdirSync(join(root, 'changes', 'archive')).length);
  }
  write(feature, valid.replace('MUST', 'might'));
  blocked(/LSPEC-38/);
  write(feature, valid.replace('Submit the basket', 'Other scenario'));
  blocked(/Submit the basket/);
  write(feature, valid);
  blocked(/Missing .*bdd-evidence/);
  write(delta, added + '\n## REMOVED Requirements\n### Requirement: Place orders\n');
  blocked(/still present/);
  write(delta, added + '\n## RENAMED Requirements\n- FROM: `### Requirement: Place orders`\n- TO: `### Requirement: Create orders`\n');
  blocked(/still contains/);
  write(delta, added);
  const draft = run('--prepare');
  assert.equal(draft.status, 0, draft.stderr);
  blocked(/semantic review/);
  const evidence = JSON.parse(readFileSync(report, 'utf8'));
  evidence.reviewed = true;
  write(report, JSON.stringify(evidence));
  blocked(/missing passing @api/);
  const scenario = evidence.mappings[0].scenarios[0];
  scenario.result = 'passed';
  write(report, JSON.stringify(evidence));
  blocked(/missing passing @api/);
  scenario.evidence = 'API suite run 42 / Submit the basket';
  write(report, JSON.stringify({ ...evidence, mappings: [] }));
  blocked(/missing or mismatched scenario/);
  write(report, JSON.stringify(evidence));
  write(delta, added.replace('MUST accept', 'MUST reject'));
  blocked(/stale evidence/);
  write(delta, added);
  write(feature, valid.replace('is accepted', 'is rejected'));
  blocked(/stale evidence/);
  write(feature, valid);
  const archived = run();
  assert.equal(archived.status, 0, archived.stdout + archived.stderr);
  assert.ok(!existsSync(change));
  const archive = join(root, 'changes', 'archive');
  const [entry] = readdirSync(archive);
  assert.ok(existsSync(join(archive, entry, 'bdd-evidence.json')));
  assert.ok(!existsSync(join(root, 'specs', 'shop', 'orders', 'checkout', 'spec.md')));
});

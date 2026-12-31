import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

const checker = resolve('scripts/bdd-cucumber/check-living-spec.mjs');
let root: string;

function write(file: string, contents: string) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents);
}

function runChecker() {
  return spawnSync(process.execPath, [checker, root], { encoding: 'utf8' });
}

function check(tags = '@api', browser = '', featureTags = '@shop @orders') {
  write('specs/features/shop/orders/find.feature', `${featureTags}
Feature: Orders
  Rule: Find orders
    The service MUST return the order.
    ${tags}
    Scenario: Find an order
      When I request an order
      Then I get the order
    ${browser}
`);
  return runChecker();
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'bdd-check-'));
});

afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));

it('accepts an API-only feature without a browser suite', () => {
  const result = check();
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('0 E2E scenarios');
  expect(result.stdout).toContain('1 @api');
});

it('requires a browser smoke scenario in mixed features', () => {
  const browser = 'Scenario: View the order\n      Then I see the order';
  expect(check('@api', '@regression\n    ' + browser).stderr).toContain('LSPEC-06');
  const result = check('@api', '@smoke\n    ' + browser);
  expect(result.status, result.stderr).toBe(0);
});

it.each([
  ['@api @smoke', 'LSPEC-05'],
  ['@api @unit', 'LSPEC-39'],
  ['@manual @regression', 'LSPEC-06'],
  ['@smoke @wip', 'LSPEC-06'],
  ['@manual', 'LSPEC-05'],
])('rejects invalid scenario tags %s', (tags, id) => {
  expect(check(tags).stderr).toContain(id);
});

it('reads only the living feature tree, regardless of the project layout', () => {
  write('specs/shop/orders/find/spec.md', 'Migration checked separately');
  write('changes/query/specs/shop/orders/find/spec.md', 'Delta');
  write('other/ignored.feature', 'Invalid feature');
  write('specs/features/shop/orders/notes.txt', 'Not a feature');
  const result = check();
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('1 features');
});

it('requires a kebab-case domain, capability and file', () => {
  expect(runChecker().stderr).toContain('LSPEC-01');
  write('specs/features/shop/find.feature', 'Feature: Nested incorrectly');
  write('specs/features/shop/orders/Bad_name.feature', 'Feature: Invalid name');
  const result = check();
  expect(result.stderr).toContain('LSPEC-01');
  expect(result.stderr).toContain('shop/find.feature');
  expect(result.stderr).toContain('orders/Bad_name.feature');
});

it('requires moving a flat legacy feature before the whole tree passes', () => {
  check();
  const source = join(root, 'specs', 'features', 'checkout.feature');
  write('specs/features/checkout.feature', `@sales @orders
Feature: Checkout
  Rule: Place an order
    The shop MUST accept the order.
    @api
    Scenario: Submit the basket
      Then the order is accepted
`);
  const result = runChecker();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('LSPEC-01');
  expect(result.stderr).not.toContain('missing domain tag @checkout');

  const destination = join(root, 'specs', 'features', 'sales', 'orders', 'checkout.feature');
  mkdirSync(dirname(destination), { recursive: true });
  renameSync(source, destination);
  const migrated = runChecker();
  expect(migrated.status, migrated.stderr).toBe(0);
  expect(migrated.stdout).toContain('2 features');
});

it('matches both feature tags to the path', () => {
  expect(check('@api', '', '@shop @other').stderr).toContain('LSPEC-03');
  expect(check('@api', '', '@other @orders').stderr).toContain('LSPEC-04');
  expect(check('@api', '', '@shop @orders @api').stderr).toContain('LSPEC-07');
});

it('rejects an API scenario without steps', () => {
  const result = check('@api', '@api\n    Scenario: Empty request\n      # Pending');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('"Empty request" has no steps');
  expect(result.stdout).not.toContain('Living spec OK');
});

it('requires a data row below the smoke outline header', () => {
  const outline = `@smoke
    Scenario Outline: View an order
      Then I see <id>
    Examples:
      | id |`;
  const result = check('@api', outline);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('"View an order" has no example data rows');
  expect(result.stdout).not.toContain('Living spec OK');
  expect(check('@api', outline + '\n      | 1 |').status).toBe(0);
});

it('rejects inherited levels on example groups', () => {
  const outline = '@api\n    Scenario Outline: Find another order\n      Then I get <id>\n    @unit\n    Examples:\n      | id |\n      | 1 |';
  expect(check('@api', outline).stderr).toContain('LSPEC-07');
});

it('excludes work-in-progress examples from static smoke selection', () => {
  const outline = 'Scenario Outline: View an order\n      Then I see <id>\n    @wip\n    Examples:\n      | id |\n      | 1 |';
  expect(check('@api', '@smoke\n    ' + outline).stderr).toContain('LSPEC-06');
  const headerOnly = outline + '\n    Examples:\n      | id |';
  expect(check('@api', '@smoke\n    ' + headerOnly).stderr).toContain('missing runnable E2E @smoke');
  const active = outline + '\n    Examples:\n      | id |\n      | 2 |';
  expect(check('@api', '@smoke\n    ' + active).status).toBe(0);
});

it('reports both locations for a repeated automated title across levels', () => {
  write('specs/features/shop/orders/search.feature', '@shop @orders\nFeature: Search\n  @unit\n  Scenario: Find an order\n    Then I get the order');
  const result = check();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('LSPEC-40');
  expect(result.stderr).toContain('find.feature:6');
  expect(result.stderr).toContain('search.feature:4');
});

it('checks the rule name, normative description and scenario count', () => {
  const result = check('@api', 'Rule:');
  expect(result.stderr).toContain('LSPEC-38');
  expect(result.stderr).toContain('missing rule name');
  expect(result.stderr).toContain('MUST');
  expect(result.stderr).toContain('has no scenario');
});

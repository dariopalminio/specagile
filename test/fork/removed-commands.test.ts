import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import { program } from '../../src/cli/index.js';
import { COMMAND_REGISTRY } from '../../src/core/completions/command-registry.js';
import {
  REMOVED_COMMANDS,
  REMOVED_COMMAND_NAMES,
  removedCommandProblem,
  type RemovedCommandName,
} from '../../src/core/fork/removed-commands.js';

const CHANGE_FIXES = [
  'specagile list',
  'specagile show <name> --type change',
  'specagile validate <name> --type change',
];
const SPEC_FIXES = [
  'specagile list --specs',
  'specagile show <id> --type spec',
  'specagile validate <id> --type spec',
];

describe('what a removed command says', () => {
  it('knows the three commands SpecAgile removed', () => {
    expect(REMOVED_COMMAND_NAMES).toEqual(['experimental', 'change', 'spec']);
  });

  it.each<[RemovedCommandName, string[], string, string]>([
    ['experimental', ['--tool', 'claude'], 'experimental', 'Use specagile init --tools <ids>.'],
    [
      'change',
      ['list', '--long'],
      'change list',
      "Use specagile list. For a change's title and number of deltas, use specagile show <name> --type change --json.",
    ],
    ['change', ['show', 'add-login'], 'change show', 'Use specagile show <name> --type change.'],
    ['change', ['validate', 'add-login', '--strict'], 'change validate', 'Use specagile validate <name> --type change.'],
    ['spec', ['list', '--long'], 'spec list', 'Use specagile list --specs.'],
    ['spec', ['show', 'auth', '-r', '1'], 'spec show', 'Use specagile show <id> --type spec.'],
    ['spec', ['validate', 'auth'], 'spec validate', 'Use specagile validate <id> --type spec.'],
  ])('%s %j names its replacement', (name, args, command, fix) => {
    expect(removedCommandProblem(name, args)).toEqual({
      code: 'command_removed',
      message: `specagile ${command} is no longer available. Nothing was read or written.`,
      target: `command.${command.replace(' ', '.')}`,
      fix,
    });
  });

  it.each<[string, string[]]>([
    ['no subcommand', []],
    ['only options', ['--help']],
    ['a subcommand that never existed', ['archive', 'add-login']],
    ['a name every object has', ['constructor']],
  ])('names the three replacements of a group with %s', (_label, args) => {
    for (const [name, fixes] of [['change', CHANGE_FIXES], ['spec', SPEC_FIXES]] as const) {
      const problem = removedCommandProblem(name, args);
      expect(problem.message).toContain(`specagile ${name} is no longer available`);
      expect(problem.target).toBe(`command.${name}`);
      expect(problem.fix).toBe(`Use ${fixes[0]}, ${fixes[1]} or ${fixes[2]}.`);
    }
  });

  it('finds the subcommand after an option', () => {
    expect(removedCommandProblem('change', ['--json', 'list'])).toEqual(removedCommandProblem('change', ['list']));
  });

  it('takes an item named like a subcommand for an item', () => {
    expect(removedCommandProblem('change', ['show', 'list'])).toEqual(removedCommandProblem('change', ['show']));
  });

  it("never repeats the user's arguments", () => {
    const { message, fix } = removedCommandProblem('change', ['show', 'my change; rm']);
    expect(`${message} ${fix}`).not.toContain('my change');
  });
});

/**
 * OpenSpec keeps these commands. The guards fail, and name the command, when a
 * sync brings one back: see "Commands removed by this fork" in FORK.md.
 */
describe('nothing brings a removed command back', () => {
  const repoRoot = path.resolve(__dirname, '..', '..');

  it.each(REMOVED_COMMAND_NAMES)('registers specagile %s only to say what to use instead', (name) => {
    const registered = program.commands.filter((command) => command.name() === name);
    expect(registered.map((command) => command.description()), name).toEqual([
      'Not available: SpecAgile removed this command',
    ]);
    const [command] = registered;
    expect(command.commands.map((child) => `${name} ${child.name()}`)).toEqual([]);
    expect((command as unknown as { _hidden?: boolean })._hidden, `${name} is hidden`).toBe(true);
    expect(command.registeredArguments.map((argument) => [argument.name(), argument.variadic])).toEqual([['args', true]]);
  });

  it('completes none of them, and still completes new change', () => {
    const names = COMMAND_REGISTRY.map((entry) => entry.name);
    expect(names.filter((name) => (REMOVED_COMMAND_NAMES as string[]).includes(name))).toEqual([]);
    const created = COMMAND_REGISTRY.find((entry) => entry.name === 'new')?.subcommands ?? [];
    expect(created.map((entry) => entry.name)).toContain('change');
  });

  /** The seven commands, from the table: `experimental`, `change list`, … */
  const COMMANDS = Object.entries(REMOVED_COMMANDS).flatMap(([name, replacements]) =>
    typeof replacements === 'string' ? [name] : Object.keys(replacements).map((subcommand) => `${name} ${subcommand}`)
  );
  const INVOCATION = new RegExp(`(?<![\\w/.@-])(?:specagile|openspec) (?:${COMMANDS.join('|')})(?![\\w-])`, 'g');
  const isComment = (line: string) => /^\s*(\/\/|\*|\/\*)/.test(line);
  /** The one file that names them. */
  const TABLE = 'src/core/fork/removed-commands.ts';

  function mentions(rel: string, text: string): string[] {
    if (rel === TABLE) return [];
    return text.split(/\r?\n/).flatMap((line, index) => {
      if (rel.endsWith('.ts') && isComment(line)) return [];
      return (line.match(INVOCATION) ?? []).map((command) => `${rel}:${index + 1}: ${command}`);
    });
  }

  function* filesUnder(dir: string): Generator<string> {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) yield* filesUnder(full);
      else yield full;
    }
  }

  it.each(['src', 'skills', 'schemas'])('recommends none of them in %s/', (folder) => {
    const found = [...filesUnder(path.join(repoRoot, folder))].flatMap((file) =>
      mentions(path.relative(repoRoot, file).split(path.sep).join('/'), fs.readFileSync(file, 'utf-8'))
    );
    expect(found, `name the command that replaces it (${TABLE}):\n${found.join('\n')}`).toEqual([]);
  });

  it('catches what a sync could bring back', () => {
    expect(COMMANDS).toHaveLength(7);
    const file = 'src/commands/show.ts';
    expect(mentions(file, "\n  console.error('  specagile change show');")).toEqual([`${file}:2: specagile change show`]);
    expect(mentions(file, "'use: openspec change validate / openspec spec validate'")).toHaveLength(2);
    expect(mentions('skills/sa-propose/SKILL.md', '* Run `specagile experimental`')).toHaveLength(1);
    expect(mentions(file, '  // upstream has openspec change show')).toEqual([]);
    expect(mentions(file, "'specagile new change list-items'")).toEqual([]);
    expect(mentions(file, "'specagile show <name> --type change'")).toEqual([]);
  });

  it('keeps the exception pointing at a file that exists', () => {
    expect(fs.existsSync(path.join(repoRoot, ...TABLE.split('/')))).toBe(true);
  });
});

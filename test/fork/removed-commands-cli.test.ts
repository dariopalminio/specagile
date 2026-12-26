import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { snapshotDirectory } from '../helpers/fs-snapshot.js';
import { getChangesDir, getSpecsDir, getToolDir } from '../helpers/layout.js';
import { runCLI } from '../helpers/run-cli.js';

/**
 * What the real CLI does with the commands SpecAgile removed
 * (src/core/fork/removed-commands.ts), and with the ones that replace them.
 * Nothing here writes to the project, so every case shares it.
 */

const SPEC = `# Authentication

## Purpose
Users prove who they are before they reach anything that is private to them.

## Requirements

### Requirement: Sign in
The system SHALL let a user sign in.

#### Scenario: Valid password
- **WHEN** the user enters a valid password
- **THEN** the system opens a session
`;

const DELTA = `## ADDED Requirements

### Requirement: Sign in by email
The system SHALL send a sign-in link by email.

#### Scenario: Known address
- **WHEN** the user enters a known address
- **THEN** the system sends the link
`;

const proposal = (title: string) =>
  `# Change: ${title}\n\n## Why\nSome users forget their password.\n\n## What Changes\n- Send a link by email\n`;

describe('the commands SpecAgile removed', { timeout: 60_000 }, () => {
  let box: string;
  let project: string;
  let subfolder: string;
  let empty: string;
  let env: NodeJS.ProcessEnv;

  beforeAll(async () => {
    box = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'specagile-removed-commands-')));
    const home = path.join(box, 'home');
    project = path.join(box, 'shop');
    subfolder = path.join(project, 'packages', 'app');
    empty = path.join(box, 'empty');
    env = {
      HOME: home,
      USERPROFILE: home,
      XDG_CONFIG_HOME: path.join(home, '.config'),
      XDG_DATA_HOME: path.join(home, '.local', 'share'),
      XDG_STATE_HOME: path.join(home, '.local', 'state'),
      LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
      APPDATA: path.join(home, 'AppData', 'Roaming'),
    };
    const write = async (file: string, content: string) => {
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, content);
    };
    for (const dir of [home, subfolder, empty, getToolDir(project)]) await fs.mkdir(dir, { recursive: true });
    await write(path.join(getSpecsDir(project), 'auth', 'spec.md'), SPEC);
    await write(path.join(getSpecsDir(project), 'billing', 'spec.md'), SPEC);
    for (const [name, title] of [['auth', 'Rework sign in'], ['add-login', 'Add login by email']]) {
      await write(path.join(getChangesDir(project), name, 'proposal.md'), proposal(title));
      await write(path.join(getChangesDir(project), name, 'specs', 'auth', 'spec.md'), DELTA);
    }
    await write(path.join(getChangesDir(project), 'no-deltas', 'proposal.md'), proposal('No deltas'));
  });

  afterAll(async () => {
    await fs.rm(box, { recursive: true, force: true });
  });

  const run = (cwd: string, ...args: string[]) => runCLI(args, { cwd, env });

  describe('when someone runs one', () => {
    const CHANGE_GROUP = ['specagile list', 'specagile show', 'specagile validate'];

    it.each<[string, string[]]>([
      ['change list', ['Use specagile list.']],
      ['change list --long', ['specagile list', 'specagile show <name> --type change --json', 'title', 'number of deltas']],
      ['change show add-login', ['specagile show <name> --type change']],
      ['change validate add-login --strict', ['specagile validate <name> --type change']],
      ['spec list --long', ['specagile list --specs']],
      ['spec show auth -r 1', ['specagile show <id> --type spec']],
      ['spec validate auth', ['specagile validate <id> --type spec']],
      ['change', CHANGE_GROUP],
      ['change --help', CHANGE_GROUP],
      ['change archive add-login', CHANGE_GROUP],
      ['spec', ['specagile list --specs', 'specagile show', 'specagile validate']],
      ['experimental --tool claude', ['specagile init --tools <ids>']],
    ])('specagile %s fails and names what to use', async (invocation, suggestions) => {
      const before = snapshotDirectory(project);
      const args = invocation.split(' ');

      const text = await run(project, ...args);

      expect(text.exitCode).toBe(1);
      expect(text.stdout).toBe('');
      expect(text.stderr).toContain('is no longer available');
      for (const suggestion of suggestions) expect(text.stderr).toContain(suggestion);

      // JSON.parse fails on anything before or after the one document.
      const json = await run(project, ...args, '--json');
      expect(json.exitCode).toBe(1);
      const { status, ...rest } = JSON.parse(json.stdout);
      expect(rest).toEqual({});
      expect(status).toEqual([expect.objectContaining({ severity: 'error', code: 'command_removed' })]);
      for (const suggestion of suggestions) expect(status[0].fix).toContain(suggestion);

      expect(snapshotDirectory(project)).toEqual(before);
    });

    it.each(['experimental --tool claude', 'change list', 'spec list --json'])(
      'specagile %s answers the same outside a project, and creates nothing',
      async (invocation) => {
        const result = await run(empty, ...invocation.split(' '));

        expect(result.exitCode).toBe(1);
        expect(`${result.stdout}${result.stderr}`).toContain('is no longer available');
        expect(await fs.readdir(empty)).toEqual([]);
      }
    );
  });

  describe('in the help and the completions', () => {
    const REMOVED = ['experimental', 'change', 'spec'];
    const OFFERED = ['list', 'show', 'validate', 'new', 'view', 'templates', 'feedback', 'workset'];

    const expectOnlyOffered = (names: string[]) => {
      expect(names).toEqual(expect.arrayContaining(OFFERED));
      expect(names.filter((name) => REMOVED.includes(name))).toEqual([]);
    };

    it('leaves them out of specagile --help', async () => {
      const { stdout } = await run(project, '--help');
      expectOnlyOffered([...stdout.matchAll(/^ {2}([a-z]+)\b/gm)].map((match) => match[1]));
    });

    /** Where each script lists the first-level commands, one of its entries, and `new change`. */
    const SCRIPTS: Record<string, { list: RegExp; entry: RegExp; newChange: RegExp }> = {
      bash: {
        list: /local commands="([^"]*)"/,
        entry: /(\S+)/g,
        newChange: /^ {4}new\)\r?\n.*\r?\n\s+local subcommands="change"/m,
      },
      zsh: {
        list: /^ {2}commands=\(([\s\S]*?)^ {2}\)/m,
        entry: /^\s+'([a-z]+):/gm,
        newChange: /^_openspec_new_change\(\)/m,
      },
      fish: {
        list: /([\s\S]*)/,
        entry: /-n '__fish_openspec_no_subcommand' -f -a '([a-z]+)'/g,
        newChange: /__fish_openspec_using_command_path new; .*-a 'change'/,
      },
      powershell: {
        list: /\$commands = @\(([\s\S]*?)^ {8}\)/m,
        entry: /@\{Name="([a-z]+)"/g,
        newChange: /^ {8}"new" \{[\s\S]*?@\{Name="change"/m,
      },
    };

    it.each(Object.keys(SCRIPTS))('leaves them out of the %s completions, and keeps new change', async (shell) => {
      const { stdout, exitCode } = await run(project, 'completion', 'generate', shell);
      const { list, entry, newChange } = SCRIPTS[shell];

      expect(exitCode).toBe(0);
      expectOnlyOffered([...stdout.match(list)![1].matchAll(entry)].map((match) => match[1]));
      expect(stdout).toMatch(newChange);
    });
  });

  // From a subfolder: the removed groups only looked in the current folder.
  describe('what replaces them, from a subfolder', () => {
    const json = async (...args: string[]) => {
      const result = await run(subfolder, ...args, '--json');
      expect(result.exitCode, result.stderr).toBe(0);
      return JSON.parse(result.stdout);
    };

    it('lists the changes and the specs of the project', async () => {
      const changes = await json('list');
      expect(changes.changes.map((change: { name: string }) => change.name).sort()).toEqual(['add-login', 'auth', 'no-deltas']);
      expect(changes.root.path).toBe(project);

      const specs = await json('list', '--specs');
      expect(specs.specs.map((spec: { id: string }) => spec.id)).toEqual(['auth', 'billing']);
      expect(specs.root.path).toBe(project);
    });

    it('shows a change and a spec with the same name', async () => {
      const change = await run(subfolder, 'show', 'auth', '--type', 'change');
      expect(change.exitCode, change.stderr).toBe(0);
      expect(change.stdout).toContain('# Change: Rework sign in');

      const spec = await run(subfolder, 'show', 'auth', '--type', 'spec');
      expect(spec.exitCode, spec.stderr).toBe(0);
      expect(spec.stdout).toContain('# Authentication');
    });

    it.each(['change', 'spec'])('validates only the %s of that name', async (type) => {
      const report = await json('validate', 'auth', '--type', type);
      expect(report.items).toEqual([expect.objectContaining({ id: 'auth', type, valid: true })]);
    });

    it('gives the title and the number of deltas of a change', async () => {
      expect(await json('show', 'add-login', '--type', 'change')).toMatchObject({
        id: 'add-login',
        title: 'Add login by email',
        deltaCount: 1,
      });
    });

    it('fails, also with --json, when a change has errors', async () => {
      const result = await run(subfolder, 'validate', 'no-deltas', '--type', 'change', '--json');
      expect(result.exitCode).toBe(1);
      expect(JSON.parse(result.stdout).items[0].valid).toBe(false);
    });
  });

  describe('what the messages suggest', () => {
    const REMOVED_COMMAND = /specagile (experimental|change|spec)\b/;

    it.each(['show', 'validate'])('specagile %s asks for --type when a name is ambiguous', async (command) => {
      const result = await run(project, command, 'auth');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--type change|spec');
      expect(result.stderr).not.toMatch(REMOVED_COMMAND);
    });

    it('specagile show with no name suggests how to find one', async () => {
      const result = await run(project, 'show');
      expect(result.exitCode).toBe(1);
      const lines = result.stderr.split(/\r?\n/).map((line) => line.trim());
      expect(lines).toEqual(
        expect.arrayContaining(['specagile show <item>', 'specagile list', 'specagile list --specs'])
      );
      expect(result.stderr).not.toMatch(REMOVED_COMMAND);
    });

    it('specagile validate suggests how to see the deltas it recognized', async () => {
      const result = await run(project, 'validate', 'no-deltas', '--type', 'change');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('specagile show <change-id> --type change --json --deltas-only');
      expect(result.stderr).not.toMatch(REMOVED_COMMAND);
    });
  });
});

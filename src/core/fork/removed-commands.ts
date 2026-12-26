/**
 * The CLI commands OpenSpec has and SpecAgile removed in 9.0.0: `experimental`
 * and the `change` and `spec` groups. They stay registered, hidden, so whoever
 * runs one is told what to use instead. This table is the one place that names
 * them: src/cli/index.ts registers its keys, the messages come from it, and
 * test/fork/removed-commands.test.ts checks that nothing else recommends one.
 * See "Commands removed by this fork" in FORK.md.
 *
 * The CLI loads this file at startup, so it imports nothing at run time.
 */

export const COMMAND_REMOVED = 'command_removed';

/** What replaces each command. A group has one entry per subcommand it had. */
export const REMOVED_COMMANDS = {
  experimental: 'specagile init --tools <ids>',
  change: {
    list: 'specagile list',
    show: 'specagile show <name> --type change',
    validate: 'specagile validate <name> --type change',
  },
  spec: {
    list: 'specagile list --specs',
    show: 'specagile show <id> --type spec',
    validate: 'specagile validate <id> --type spec',
  },
} as const satisfies Record<string, string | Record<string, string>>;

export type RemovedCommandName = keyof typeof REMOVED_COMMANDS;

export const REMOVED_COMMAND_NAMES = Object.keys(REMOVED_COMMANDS) as RemovedCommandName[];

/** What `change list` showed and `list` does not: the replacement alone would lose it. */
const CHANGE_LIST_NOTE =
  "For a change's title and number of deltas, use specagile show <name> --type change --json.";

/** A message and its fix; the CLI gives them the error type it reports. */
export interface RemovedCommandProblem {
  code: typeof COMMAND_REMOVED;
  message: string;
  target: string;
  fix: string;
}

function problem(command: string, fix: string): RemovedCommandProblem {
  return {
    code: COMMAND_REMOVED,
    message: `specagile ${command} is no longer available. Nothing was read or written.`,
    target: `command.${command.replace(' ', '.')}`,
    fix,
  };
}

/**
 * The problem to report for `specagile <name> <args>`. The subcommand is the
 * first argument that is not an option. The user's own arguments are never
 * repeated: that would mean translating options and quoting for each shell.
 */
export function removedCommandProblem(name: RemovedCommandName, args: readonly string[]): RemovedCommandProblem {
  const replacements: string | Readonly<Record<string, string>> = REMOVED_COMMANDS[name];
  if (typeof replacements === 'string') {
    return problem(name, `Use ${replacements}.`);
  }

  const subcommand = args.find((arg) => !arg.startsWith('-'));
  if (subcommand !== undefined && Object.hasOwn(replacements, subcommand)) {
    const fix = `Use ${replacements[subcommand]}.`;
    return problem(
      `${name} ${subcommand}`,
      name === 'change' && subcommand === 'list' ? `${fix} ${CHANGE_LIST_NOTE}` : fix
    );
  }

  const [list, show, validate] = Object.values(replacements);
  return problem(name, `Use ${list}, ${show} or ${validate}.`);
}

import { Command } from 'commander';
import { COMMAND_REGISTRY } from '../../core/completions/command-registry.js';
import { addRemovedStoreOptions } from '../../core/fork/removed-stores.js';
import type { ContextOptions } from '../../commands/context.js';

export function registerContextCommand(program: Command): void {
  const description =
    COMMAND_REGISTRY.find((entry) => entry.name === 'context')?.description ??
    'Print the working context for the resolved OpenSpec root';

  addRemovedStoreOptions(program.command('context'))
    .description(description)
    .option('--json', 'Output the agent brief as JSON')
    .action(async (options: ContextOptions) => {
      const { contextCommand } = await import('../../commands/context.js');
      await contextCommand(options);
    });
}

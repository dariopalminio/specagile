/**
 * SpecAgile has no stores: a command plans in the nearest root, from the
 * current folder up. This module is the only one in src/ that knows what
 * upstream's stores left behind: `specagile store`, `--store`, `--store-path`,
 * the `store:` and `references:` keys of a project's config, and the global
 * `defaultStore`. Where one of them used to decide where work is written, the
 * command stops with `stores_not_supported`; otherwise the key is ignored with
 * a warning. See "No stores" in FORK.md.
 *
 * The CLI loads this file at startup, so it imports nothing at run time.
 */
import type { Command } from 'commander';

import type { StoreDiagnostic } from './diagnostics.js';

export const STORES_NOT_SUPPORTED = 'stores_not_supported';

/** A message and its fix; callers give them the error type their command reports. */
export interface RemovedStoreProblem {
  code: typeof STORES_NOT_SUPPORTED;
  message: string;
  target: string;
  fix: string;
}

const NO_STORES = 'SpecAgile has no stores';

/** `specagile store ...`, with any subcommand. */
export function storeCommandProblem(): RemovedStoreProblem {
  return {
    code: STORES_NOT_SUPPORTED,
    message: `${NO_STORES}: a repository keeps its own planning, or uses the planning of the repository that contains it.`,
    target: 'store',
    fix: 'To share planning between repositories, run specagile init in a parent repository and clone them inside it. Commands run in any of them use its planning.',
  };
}

/** `--store <id>` or `--store-path <path>` on a command that accepted them. */
export function storeOptionProblem(name: 'store' | 'storePath'): RemovedStoreProblem {
  const option = name === 'store' ? '--store' : '--store-path';
  return {
    code: STORES_NOT_SUPPORTED,
    message: `${NO_STORES}, so ${option} cannot select one. Nothing was read or written.`,
    target: 'store.id',
    fix: `Repeat the command without ${option}, from the repository that has the planning or a folder inside it.`,
  };
}

/** The nearest root has only a config file, and it points at a store. */
export function storePointerProblem(configFile: string, toolDir: string): RemovedStoreProblem {
  return {
    code: STORES_NOT_SUPPORTED,
    message: `${configFile} points to a store with store:, and ${NO_STORES}. Nothing was written.`,
    target: 'store.pointer',
    fix: `To plan in this repository, remove the store: line from ${configFile}. To use the planning of a repository that contains this one, remove ${toolDir}.`,
  };
}

/** No root, and the global config still names a default store. */
export function defaultStoreProblem(): RemovedStoreProblem {
  return {
    code: STORES_NOT_SUPPORTED,
    message: `No project was found here or in a parent folder, and the global defaultStore setting no longer selects one: ${NO_STORES}.`,
    target: 'config.defaultStore',
    fix: 'Run specagile config unset defaultStore, then run the command again in a project, or run specagile init to create one here.',
  };
}

/** A key of a project's config that no longer does anything. */
export type RemovedStoreKey = 'store' | 'references';

/** The removed keys present in a parsed config. Their values are never checked. */
export function findRemovedStoreKeys(config: unknown): RemovedStoreKey[] {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return [];
  const raw = config as Record<string, unknown>;
  return (['store', 'references'] as const).filter((key) => raw[key] !== undefined);
}

/** The warning for a key that is ignored, as `specagile doctor` reports it. */
export function ignoredStoreKeyDiagnostic(key: RemovedStoreKey, configFile: string): StoreDiagnostic {
  return {
    severity: 'warning',
    code: key === 'store' ? 'config_store_ignored' : 'config_references_ignored',
    message: `${configFile} has ${key}:, which is ignored: ${NO_STORES}.`,
    target: `config.${key}`,
    fix: `Remove ${key}: from ${configFile}.`,
  };
}

/** Whether the global config, as read from disk, still has `defaultStore`. */
export function hasDefaultStore(globalConfig: object): boolean {
  const value = (globalConfig as Record<string, unknown>).defaultStore;
  return value !== undefined && value !== null && value !== '';
}

/**
 * Keeps `--store` and `--store-path` registered, and hidden, on a command that
 * accepted them, so they get the explanation above and not Commander's generic
 * unknown-option error. `show` accepts unknown options, so without this it
 * would take the store's id for another argument.
 */
export function addRemovedStoreOptions(command: Command): Command {
  for (const flags of ['--store <id>', '--store-path <path>']) {
    command.addOption(command.createOption(flags, 'Not supported: SpecAgile has no stores').hideHelp());
  }
  return command;
}

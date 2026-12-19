/**
 * Shared OpenSpec root resolution for normal commands.
 *
 * Normal commands (`new change`, `status`, `instructions`, `list`, `show`,
 * `validate`, `archive`) resolve one OpenSpec root through this module. The
 * nearest folder with the layout wins, from the current one up, whatever Git
 * repositories are in between (one with only the former `openspec/` layout
 * fails with `former_layout`). Without one, commands may treat the current
 * folder as an implicit root.
 *
 * SpecAgile has no stores: no option, setting or machine registry takes a
 * command to another root. What stores left behind is handled by
 * src/core/fork/removed-stores.ts. See "No stores" in FORK.md.
 *
 * Diagnostic codes: `former_layout`, `stores_not_supported` and
 * `no_openspec_root`.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import {
  FORMER_TOOL_DIR_NAME,
  RELATIVE_CHANGES_DIR,
  RELATIVE_SPECS_DIR,
  RELATIVE_TOOL_DIR,
  detectFormerLayout,
  getArchiveDir,
  getChangesDir,
  getSpecsDir,
  getToolDir,
  isLayoutRoot,
} from './fork/layout.js';
import {
  defaultStoreProblem,
  hasDefaultStore,
  ignoredStoreKeyDiagnostic,
  storeOptionProblem,
  storePointerProblem,
  type RemovedStoreProblem,
} from './fork/removed-stores.js';
import type { PlanningHome } from './planning-home.js';
import { classifyOpenSpecDir } from './project-config.js';
import { getGlobalConfig } from './global-config.js';
import { isPresetError } from './presets/errors.js';
import { prepareLinkedPresets } from './presets/project.js';
import { FileSystemUtils } from '../utils/file-system.js';

export type OpenSpecRootSource = 'nearest' | 'implicit';

/** The removed `--store` and `--store-path`, still parsed so they can be rejected. */
export interface StoreSelectorOptions {
  store?: string;
  storePath?: string;
}

export interface ResolveOpenSpecRootOptions extends StoreSelectorOptions {
  startPath?: string;
  allowImplicitRoot?: boolean;
}

export interface ResolvedOpenSpecRoot {
  path: string;
  changesDir: string;
  specsDir: string;
  archiveDir: string;
  defaultSchema: 'spec-driven';
  source: OpenSpecRootSource;
}

export interface RootSelectionDiagnostic {
  severity: 'error';
  code: string;
  message: string;
  target?: string;
  fix?: string;
}

export class RootSelectionError extends Error {
  readonly diagnostic: RootSelectionDiagnostic;

  constructor(
    message: string,
    code: string,
    options: { target?: string; fix?: string } = {}
  ) {
    super(message);
    this.name = 'RootSelectionError';
    this.diagnostic = {
      severity: 'error',
      code,
      message,
      ...options,
    };
  }
}

export function isRootSelectionError(error: unknown): error is RootSelectionError {
  return error instanceof RootSelectionError;
}

function removedStoreError(problem: RemovedStoreProblem): RootSelectionError {
  return new RootSelectionError(problem.message, problem.code, {
    target: problem.target,
    fix: problem.fix,
  });
}

function makeRoot(rootPath: string, source: OpenSpecRootSource): ResolvedOpenSpecRoot {
  return {
    path: rootPath,
    changesDir: getChangesDir(rootPath),
    specsDir: getSpecsDir(rootPath),
    archiveDir: getArchiveDir(rootPath),
    defaultSchema: 'spec-driven',
    source,
  };
}

export function canonicalDirectory(startPath: string): string {
  const resolved = path.resolve(startPath);

  try {
    const stats = fs.statSync(resolved);
    const dir = stats.isDirectory() ? resolved : path.dirname(resolved);
    return FileSystemUtils.canonicalizeExistingPath(dir);
  } catch {
    return resolved;
  }
}

/**
 * The nearest-root walk, qualified: an `openspec/` DIRECTORY alone is
 * not a root — it must carry a planning shape or a config file.
 * Without this, a `~/openspec/` that only holds OpenSpec's stores would
 * make $HOME a phantom root that captures every command under the
 * home tree.
 */
export function findQualifyingRootSync(startPath: string): string | null {
  // SpecAgile: each folder on the way is a root when it has the layout of
  // src/core/fork/layout.ts (specagile/ with its config, or beside specs/ or
  // changes/). One with only the former openspec/ layout is the nearest root
  // too, so the walk stops there and asks for the migration: going further up
  // could land the command's writes in another root.
  let candidate = canonicalDirectory(startPath);
  while (true) {
    if (isLayoutRoot(candidate)) {
      return candidate;
    }
    if (detectFormerLayout(candidate)) {
      throw formerLayoutError(candidate);
    }
    const parent = path.dirname(candidate);
    if (parent === candidate) {
      return null;
    }
    candidate = parent;
  }
}

/** The error for a nearest root that still has the former `openspec/` layout. */
export function formerLayoutError(root: string): RootSelectionError {
  return new RootSelectionError(
    `${path.join(root, FORMER_TOOL_DIR_NAME)} has the former layout. Run specagile update in ${root} to move it to ${RELATIVE_SPECS_DIR}/, ${RELATIVE_CHANGES_DIR}/ and ${RELATIVE_TOOL_DIR}/.`,
    'former_layout',
    { target: 'openspec.root', fix: 'Run specagile update' }
  );
}

/**
 * Handles the keys stores left in a root's config. A root with only a config
 * whose `store:` used to send the work elsewhere stops the command, so nothing
 * lands here unnoticed; in any other root the keys are ignored with a warning.
 */
export function checkRemovedStoreKeys(root: string): void {
  const { hasPlanningShape, removedStoreKeys } = classifyOpenSpecDir(root);
  const { filePath, keys } = removedStoreKeys;
  if (filePath === null) {
    return;
  }
  if (!hasPlanningShape && keys.includes('store')) {
    throw removedStoreError(storePointerProblem(filePath, getToolDir(root)));
  }
  for (const key of keys) {
    const { message, fix } = ignoredStoreKeyDiagnostic(key, filePath);
    console.error(`Warning: ${message} ${fix}`);
  }
}

/**
 * Resolve the OpenSpec root for a command: the nearest one, from the start
 * path up, or an implicit one where the command allows it.
 */
export async function resolveOpenSpecRoot(
  options: ResolveOpenSpecRootOptions = {}
): Promise<ResolvedOpenSpecRoot> {
  if (options.store !== undefined) {
    throw removedStoreError(storeOptionProblem('store'));
  }
  if (options.storePath !== undefined) {
    throw removedStoreError(storeOptionProblem('storePath'));
  }

  const startPath = options.startPath ?? process.cwd();
  const nearestRoot = findQualifyingRootSync(startPath);
  if (nearestRoot) {
    checkRemovedStoreKeys(nearestRoot);
    return makeRoot(nearestRoot, 'nearest');
  }

  // A saved defaultStore used to take the command to a store. Going on would
  // create a root here instead, or report a missing one without saying why.
  if (hasDefaultStore(getGlobalConfig())) {
    throw removedStoreError(defaultStoreProblem());
  }

  if (options.allowImplicitRoot === false) {
    throw new RootSelectionError(
      'No OpenSpec root found from the current directory.',
      'no_openspec_root',
      { target: 'openspec.root', fix: 'Run specagile init to create a root here.' }
    );
  }

  return makeRoot(canonicalDirectory(startPath), 'implicit');
}

// -----------------------------------------------------------------------------
// Output helpers
// -----------------------------------------------------------------------------

export interface RootOutput {
  path: string;
  source: OpenSpecRootSource;
}

export function toRootOutput(root: ResolvedOpenSpecRoot): RootOutput {
  return { path: root.path, source: root.source };
}

/**
 * Compatibility bridge for workflow code that still expects a PlanningHome.
 * The planning home is always repo-shaped.
 */
export function toPlanningHome(root: ResolvedOpenSpecRoot): PlanningHome {
  return {
    kind: 'repo',
    root: root.path,
    changesDir: root.changesDir,
    defaultSchema: root.defaultSchema,
  };
}

/** Gets the presets linked from a root ready, and stops if one can't be used. */
export async function preparePresetsForRoot(
  root: ResolvedOpenSpecRoot,
  output: { json?: boolean } = {}
): Promise<void> {
  await prepareLinkedPresets(root.path, (repo) => {
    if (!output.json) {
      console.error(`Downloading the preset collection ${repo}...`);
    }
  });
}

/**
 * CLI adapter shared by the supported commands. In JSON mode a resolution
 * failure is reported as a machine-readable payload on stdout (no human prose
 * or blank lines) with a non-zero exit code; the caller must return when this
 * resolves to null. In human mode the error propagates to the command's
 * standard error handling so message text and exit behavior stay consistent.
 */
export async function resolveRootForCommand(
  selector: StoreSelectorOptions,
  output: {
    json?: boolean;
    failurePayload?: Record<string, unknown>;
    /** Commands that require an existing root set this to false. */
    allowImplicitRoot?: boolean;
    /** Commands that don't use presets, or that fix links to them, set this to false. */
    preparePresets?: boolean;
  } = {}
): Promise<ResolvedOpenSpecRoot | null> {
  let root: ResolvedOpenSpecRoot | undefined;
  try {
    root = await resolveOpenSpecRoot({
      ...(selector.store !== undefined ? { store: selector.store } : {}),
      ...(selector.storePath !== undefined ? { storePath: selector.storePath } : {}),
      ...(output.allowImplicitRoot !== undefined
        ? { allowImplicitRoot: output.allowImplicitRoot }
        : {}),
    });

    if (output.preparePresets !== false) {
      await preparePresetsForRoot(root, output);
    }

    return root;
  } catch (error) {
    if (output.json && (isRootSelectionError(error) || isPresetError(error))) {
      const payload = output.failurePayload ?? {};
      console.log(
        JSON.stringify(
          {
            ...payload,
            // `root: null` tells agents that a project doesn't use OpenSpec,
            // so a preset error must not say it.
            ...(root && 'root' in payload ? { root: toRootOutput(root) } : {}),
            status: [error.diagnostic],
          },
          null,
          2
        )
      );
      process.exitCode = 1;
      return null;
    }

    throw error;
  }
}

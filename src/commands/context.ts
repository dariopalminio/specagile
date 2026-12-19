/**
 * `specagile context`: the root the commands use, as an agent brief (JSON) or
 * for a person. Skills read `root.path` from it. Doctor is the health surface.
 *
 * SpecAgile has no stores, so there are no other members to list: opening
 * several folders together is what `specagile workset` is for.
 */
import * as path from 'node:path';

import {
  resolveRootForCommand,
  toRootOutput,
  type ResolvedOpenSpecRoot,
  type RootOutput,
} from '../core/root-selection.js';
import type { StoreDiagnostic } from '../core/fork/diagnostics.js';
import { emitFailure, printJson } from './shared-output.js';

const FAILURE_PAYLOAD = { root: null };

interface ContextOutput {
  root: RootOutput & { role: 'openspec_root' };
  status: StoreDiagnostic[];
}

function describeContext(root: ResolvedOpenSpecRoot): ContextOutput {
  return { root: { ...toRootOutput(root), role: 'openspec_root' }, status: [] };
}

export interface ContextOptions {
  store?: string;
  storePath?: string;
  json?: boolean;
}

export async function contextCommand(options: ContextOptions): Promise<void> {
  try {
    const root = await resolveRootForCommand(
      { store: options.store, storePath: options.storePath },
      { json: options.json, failurePayload: FAILURE_PAYLOAD, allowImplicitRoot: false }
    );
    if (!root) {
      return;
    }

    const context = describeContext(root);
    if (options.json) {
      printJson(context);
      return;
    }
    console.log(`Working context for ${path.basename(context.root.path)}`);
    console.log('');
    console.log('OpenSpec root');
    console.log(`  ${context.root.path}`);
  } catch (error) {
    emitFailure(options.json, FAILURE_PAYLOAD, error, 'context_failed');
  }
}

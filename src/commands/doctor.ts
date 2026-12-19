/**
 * `specagile doctor`: the health of the root the commands use, and the keys of
 * its config that no longer do anything. Read-only.
 */
import {
  resolveRootForCommand,
  toRootOutput,
  type ResolvedOpenSpecRoot,
  type RootOutput,
} from '../core/root-selection.js';
import { inspectOpenSpecRoot } from '../core/openspec-root.js';
import { readRemovedStoreKeys } from '../core/project-config.js';
import type { StoreDiagnostic } from '../core/fork/diagnostics.js';
import { ignoredStoreKeyDiagnostic } from '../core/fork/removed-stores.js';
import { emitFailure, printJson } from './shared-output.js';

const FAILURE_PAYLOAD = { root: null };

interface RootHealth {
  root: RootOutput & { healthy: boolean; status: StoreDiagnostic[] };
  status: StoreDiagnostic[];
}

async function gatherHealth(root: ResolvedOpenSpecRoot): Promise<RootHealth> {
  const { healthy, diagnostics } = await inspectOpenSpecRoot(root.path);
  const { filePath, keys } = readRemovedStoreKeys(root.path);
  return {
    root: { ...toRootOutput(root), healthy, status: diagnostics },
    status: filePath === null ? [] : keys.map((key) => ignoredStoreKeyDiagnostic(key, filePath)),
  };
}

function printHumanHealth(health: RootHealth): void {
  console.log('Doctor');
  console.log('');
  console.log('Root');
  console.log(`  Location: ${health.root.path}`);
  console.log(`  OpenSpec root: ${health.root.healthy ? 'ok' : 'unhealthy'}`);
  for (const entry of health.root.status) {
    console.log(`  - ${entry.message}`);
    if (entry.fix) {
      console.log(`    Fix: ${entry.fix}`);
    }
  }

  for (const entry of health.status) {
    console.log('');
    console.log(`Note: ${entry.message}`);
    if (entry.fix) {
      console.log(`Fix: ${entry.fix}`);
    }
  }
}

export interface DoctorOptions {
  store?: string;
  storePath?: string;
  json?: boolean;
}

export async function doctorCommand(options: DoctorOptions): Promise<void> {
  try {
    const root = await resolveRootForCommand(
      { store: options.store, storePath: options.storePath },
      {
        json: options.json,
        failurePayload: FAILURE_PAYLOAD,
        allowImplicitRoot: false,
        preparePresets: false,
      }
    );
    if (!root) {
      return;
    }

    const health = await gatherHealth(root);
    if (options.json) {
      printJson(health);
      return;
    }
    printHumanHealth(health);
  } catch (error) {
    emitFailure(options.json, FAILURE_PAYLOAD, error, 'doctor_failed');
  }
}

import * as fs from 'node:fs';
import * as path from 'node:path';

import { createOpenSpecRoot } from './openspec-fixtures.js';

/**
 * A repository as `specagile store setup <id>` of SpecAgile 7.2.0 left it: a
 * project like any other, with the store's metadata beside its planning.
 * SpecAgile has no stores now, and must leave that file alone.
 */
export function createFormerStore(root: string, id: string): string {
  createOpenSpecRoot(root);
  fs.mkdirSync(path.dirname(formerStoreFile(root)), { recursive: true });
  fs.writeFileSync(formerStoreFile(root), formerStoreContent(id));
  return root;
}

export const formerStoreFile = (root: string): string => path.join(root, '.openspec-store', 'store.yaml');
export const formerStoreContent = (id: string): string => `version: 1\nid: ${id}\n`;

/** The registry of stores 7.2.0 kept in SpecAgile's global data folder. */
export function writeFormerRegistry(globalDataDir: string, id: string, root: string): string {
  const registry = path.join(globalDataDir, 'stores', 'registry.yaml');
  fs.mkdirSync(path.dirname(registry), { recursive: true });
  fs.writeFileSync(
    registry,
    `version: 1\nstores:\n  ${id}:\n    backend:\n      type: git\n      local_path: ${JSON.stringify(root)}\n`
  );
  return registry;
}

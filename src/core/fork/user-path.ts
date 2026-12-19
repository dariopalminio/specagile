import * as os from 'node:os';
import * as path from 'node:path';

/**
 * Expands a leading `~` in a path the user typed, with either separator.
 *
 * Moved here from upstream's `src/core/store/operations.ts`, which the fork
 * removed. See "No stores" in `FORK.md`.
 */
export function expandUserPath(inputPath: string): string {
  const trimmed = inputPath.trim();
  if (trimmed === '~') return os.homedir();
  if (trimmed.startsWith('~/') || trimmed.startsWith('~\\')) {
    return path.join(os.homedir(), trimmed.slice(2));
  }

  return trimmed;
}

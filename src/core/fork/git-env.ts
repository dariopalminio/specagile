/**
 * Git helpers the presets use.
 *
 * Moved here from upstream's `src/core/store/git.ts`, which the fork removed.
 * On each upstream sync, check that file for fixes to these functions. See
 * "No stores" in `FORK.md`.
 */

/**
 * Env vars that point git at a repository other than the one `-C` names.
 * Git sets some of them for hooks, so a CLI run from a hook inherits them.
 */
export const GIT_REPO_LOCATION_ENV_VARS = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
] as const;

/** A copy of `env` without {@link GIT_REPO_LOCATION_ENV_VARS}. */
export function envWithoutGitRepoLocation(
  env: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  const clean = { ...env };
  for (const key of GIT_REPO_LOCATION_ENV_VARS) {
    delete clean[key];
  }
  return clean;
}

/**
 * The repository name from an origin URL, with no host or `.git` suffix.
 * Handles the three common remote spellings:
 *
 * - `git@github.com:user/repo.git`
 * - `https://github.com/user/repo.git`
 * - `ssh://git@github.com/user/repo.git`
 *
 * Returns the last path segment, or `null` when the URL has no parseable name.
 */
export function repoNameFromGitUrl(url: string): string | null {
  const cleaned = url.trim().replace(/\.git\/?$/i, '');
  let path: string | null = null;

  // URL-like: scheme://host[/user/repo]. The `://` is required, so scp-like
  // `git@host:user/repo` (no scheme) never matches this branch.
  const urlLike = cleaned.match(/^[a-z][a-z0-9+.-]*:\/\/[^/]+(?:\/(.*))?$/i);
  if (urlLike) {
    path = urlLike[1] ?? null;
  } else {
    // scp-like: git@host:user/repo
    const scpLike = cleaned.match(/^(?:[\w.-]+@)?[\w.-]+:(.+)$/);
    path = scpLike ? scpLike[1] : null;
  }

  if (!path) return null;
  const segments = path.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  return last && last !== '.' && last !== '..' ? last : null;
}

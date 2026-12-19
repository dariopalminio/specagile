import { describe, expect, it } from 'vitest';

import {
  GIT_REPO_LOCATION_ENV_VARS,
  envWithoutGitRepoLocation,
  repoNameFromGitUrl,
} from '../../src/core/fork/git-env.js';
import { isKebabId, toKebabCase } from '../../src/core/id.js';

// Moved from upstream's test/core/store/git-repo-name.test.ts, which the fork
// removed with the stores.
describe('repoNameFromGitUrl', () => {
  it.each([
    ['git@github.com:user/my-repo.git', 'my-repo'],
    ['https://github.com/user/my-repo.git', 'my-repo'],
    ['ssh://git@github.com/user/my-repo.git', 'my-repo'],
    ['git@gitlab.example.com:group/subgroup/repo', 'repo'],
    ['https://host/user/MyRepo', 'MyRepo'],
    ['https://github.com/user/repo', 'repo'],
    ['https://github.com/user/repo/', 'repo'],
    ['https://github.com/user/repo.git/', 'repo'],
    ['git@github.com:user/Repo.GIT', 'Repo'],
    ['  https://github.com/user/repo.git\n', 'repo'],
  ])('extracts the repo name from %s', (url, expected) => {
    expect(repoNameFromGitUrl(url)).toBe(expected);
  });

  it('returns null for an empty or unparseable URL', () => {
    expect(repoNameFromGitUrl('')).toBeNull();
    expect(repoNameFromGitUrl('not a url')).toBeNull();
    expect(repoNameFromGitUrl('https://github.com/')).toBeNull();
  });
});

describe('toKebabCase', () => {
  it.each([
    ['myRepo', 'my-repo'],
    ['MyRepo', 'my-repo'],
    ['my_repo', 'my-repo'],
    ['my.repo', 'my-repo'],
    ['MyRepoName', 'my-repo-name'],
    ['my-repo', 'my-repo'],
    ['HTTPServer', 'http-server'],
  ])('normalizes %s to %s', (input, expected) => {
    const result = toKebabCase(input);
    expect(result).toBe(expected);
    expect(isKebabId(result)).toBe(true);
  });
});

describe('envWithoutGitRepoLocation', () => {
  it('drops the variables that point git at another repository and keeps the rest', () => {
    const env: NodeJS.ProcessEnv = { PATH: 'bin', GIT_AUTHOR_NAME: 'Ana' };
    for (const key of GIT_REPO_LOCATION_ENV_VARS) {
      env[key] = 'elsewhere';
    }

    expect(envWithoutGitRepoLocation(env)).toEqual({ PATH: 'bin', GIT_AUTHOR_NAME: 'Ana' });
    expect(env.GIT_DIR).toBe('elsewhere');
  });
});

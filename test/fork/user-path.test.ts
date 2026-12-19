import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

import { expandUserPath } from '../../src/core/fork/user-path.js';

describe('expandUserPath', () => {
  it('expands ~ to the home folder', () => {
    expect(expandUserPath('~')).toBe(os.homedir());
  });

  it.each(['~/repos', '~\\repos'])('expands %s, with either separator', (input) => {
    expect(expandUserPath(input)).toBe(path.join(os.homedir(), 'repos'));
  });

  it.each([
    'D:\\repos\\shop',
    '/repos/shop',
    path.join('..', 'shop'),
    '~other/shop',
  ])('leaves %s as it is', (input) => {
    expect(expandUserPath(input)).toBe(input);
  });

  it('trims the spaces around the path', () => {
    expect(expandUserPath('  /repos/shop \n')).toBe('/repos/shop');
  });
});

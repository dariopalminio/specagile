import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

import { envWithoutGitRepoLocation } from '../../src/core/fork/git-env.js';
import { runCLI } from '../helpers/run-cli.js';
import { isolatedGitEnv } from '../helpers/store-git.js';
import { createOpenSpecRoot, writeSpec } from '../helpers/openspec-fixtures.js';
import { cleanupTempPath } from '../helpers/temp-cleanup.js';
import { CHANGE_METADATA_FILE_NAME, getArchiveDir, getChangesDir } from '../helpers/layout.js';

const JOURNEY_TIMEOUT_MS = 30_000;

/**
 * Capstone persona journey (6.1) of SpecAgile, which has no stores: the
 * repository that contains the others has the planning (a metarepo).
 */
describe('capstone persona journeys (6.1)', () => {
  let tempDir: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(
      fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-capstone-'))
    );
    env = {
      XDG_DATA_HOME: path.join(tempDir, 'data'),
      XDG_CONFIG_HOME: path.join(tempDir, 'config'),
      SPECAGILE_INTERACTIVE: '0',
      SPECAGILE_TELEMETRY: '0',
    };
  });

  afterEach(() => {
    cleanupTempPath(tempDir);
  });

  it('layered flow: an agent in a code repo reads the rules, and plans and archives in the metarepo', async () => {
    const metarepo = path.join(tempDir, 'team-planning');
    createOpenSpecRoot(metarepo);
    writeSpec(metarepo, 'billing-rules', '## Purpose\n\nAll invoices are immutable after issue.\n');

    // A code repository of its own, with no planning, inside the metarepo.
    const codeRepo = path.join(metarepo, 'services', 'api-server');
    fs.mkdirSync(codeRepo, { recursive: true });
    execFileSync('git', ['init', '-q'], {
      cwd: codeRepo,
      env: { ...envWithoutGitRepoLocation(), ...isolatedGitEnv(tempDir) },
    });

    // Discovery and citation, from the code repo.
    const inventory = await runCLI(['list', '--specs', '--json'], { cwd: codeRepo, env });
    expect(JSON.parse(inventory.stdout).specs.map((spec: { id: string }) => spec.id)).toEqual(['billing-rules']);
    const cited = await runCLI(['show', 'billing-rules', '--type', 'spec'], { cwd: codeRepo, env });
    expect(cited.exitCode).toBe(0);
    expect(cited.stdout).toContain('All invoices are immutable after issue.');

    // The whole lifecycle from the code repo.
    const created = await runCLI(
      ['new', 'change', 'add-rate-limits', '--schema', 'spec-driven', '--json'],
      { cwd: codeRepo, env }
    );
    expect(created.exitCode).toBe(0);
    const changeDir = path.join(getChangesDir(metarepo), 'add-rate-limits');
    expect(fs.existsSync(changeDir)).toBe(true);

    const status = await runCLI(['status', '--change', 'add-rate-limits', '--json'], {
      cwd: codeRepo,
      env,
    });
    expect(status.exitCode).toBe(0);
    expect(JSON.parse(status.stdout).changeName).toBe('add-rate-limits');

    const instructions = await runCLI(
      ['instructions', 'proposal', '--change', 'add-rate-limits', '--json'],
      { cwd: codeRepo, env }
    );
    expect(instructions.exitCode).toBe(0);

    // Work the change: write every artifact the schema requires. The
    // instructions outputPath is change-relative (specs is a glob), so
    // resolve concretely under the change dir.
    const artifacts = JSON.parse(status.stdout).artifacts as Array<{ id: string }>;
    for (const artifact of artifacts) {
      const artifactStatus = await runCLI(
        ['instructions', artifact.id, '--change', 'add-rate-limits', '--json'],
        { cwd: codeRepo, env }
      );
      expect(artifactStatus.exitCode).toBe(0);
      const target =
        artifact.id === 'specs'
          ? path.join(changeDir, 'specs', 'api', 'spec.md')
          : path.join(changeDir, `${artifact.id}.md`);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(
        target,
        artifact.id === 'specs'
          ? '## ADDED Requirements\n\n### Requirement: Rate limits\nThe API SHALL rate-limit.\n\n#### Scenario: Limit hit\n- **WHEN** the limit is exceeded\n- **THEN** requests are rejected\n'
          : `# ${artifact.id}\n\nDone.\n`
      );
    }

    // Everything written landed inside the metarepo's change dir.
    const writtenArtifacts = fs.readdirSync(changeDir).sort();
    expect(writtenArtifacts).toEqual([CHANGE_METADATA_FILE_NAME, 'design.md', 'proposal.md', 'specs', 'tasks.md']);

    // Archive completes the lifecycle.
    const archived = await runCLI(
      ['archive', 'add-rate-limits', '--yes', '--skip-specs', '--json'],
      { cwd: codeRepo, env }
    );
    expect(archived.exitCode).toBe(0);
    expect(fs.existsSync(changeDir)).toBe(false);
    const archiveDir = getArchiveDir(metarepo);
    const archivedNames = fs.readdirSync(archiveDir);
    expect(archivedNames.some((name) => name.endsWith('add-rate-limits'))).toBe(true);

    // The code repo never grew planning state.
    expect(fs.readdirSync(codeRepo)).toEqual(['.git']);
  }, JOURNEY_TIMEOUT_MS);
});

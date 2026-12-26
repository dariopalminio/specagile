import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import { program } from '../../src/cli/index.js';
import {
  CLI_NAME,
  CLI_SUBCOMMANDS,
  CLI_WORDS,
  CURRENT_SKILL_NAMES,
  FORMER_SA_SKILL_NAME_BY_WORKFLOW,
  FORMER_SA_SKILL_NAMES,
  FORMER_SKILL_NAME_BY_WORKFLOW,
  FORMER_SKILL_NAMES,
  KNOWN_SKILL_NAMES,
  PACKAGE_NAME,
  MANAGED_SKILL_NAMES,
  REPOSITORY_URL,
  RETIRED_SKILL_NAMES,
  RETIRED_SKILL_NAME_BY_WORKFLOW,
  SKILL_NAME_BY_WORKFLOW,
  TEMPLATE_ONLY_SKILL_NAME_BY_WORKFLOW,
  applyForkIdentity,
  applyForkNames,
  formerSkillNames,
  ROUTER_SKILL_DIR,
  type RetiredWorkflowId,
} from '../../src/core/fork/identity.js';
import { LAYOUT_TEXT_REPLACEMENTS } from '../../src/core/fork/layout.js';
import { ALL_WORKFLOWS, type WorkflowId } from '../../src/core/profiles.js';
import { OPENSPEC_SKILL_NAMES } from '../../src/core/config.js';
import { getCommandTemplates, getSkillTemplates } from '../../src/core/shared/skill-generation.js';
import { withUpstreamIdentity } from '../helpers/fork-identity.js';

// `former` is undefined only for a workflow the fork added after the rename.
const EXPECTED_SKILL_NAMES: Record<WorkflowId, [former: string | undefined, current: string]> = {
  explore: ['openspec-explore', 'sa-explore'],
  propose: ['openspec-propose', 'sa-propose'],
  specify: ['openspec-specify', 'sa-specify'],
  plan: ['openspec-plan', 'sa-plan'],
  tasks: [undefined, 'sa-tasks'],
  apply: ['openspec-apply-change', 'sa-implement'],
  verify: ['openspec-verify-change', 'sa-audit'],
  archive: ['openspec-archive-change', 'sa-archive'],
  update: ['openspec-update-change', 'sa-update-change'],
  sync: ['openspec-sync-specs', 'sa-sync-specs'],
};

// The workflows SpecAgile retired: nothing installs their skills.
const EXPECTED_RETIRED_SKILL_NAMES: Record<RetiredWorkflowId, [former: string, retired: string]> = {
  new: ['openspec-new-change', 'sa-new-change'],
  continue: ['openspec-continue-change', 'sa-continue-change'],
  ff: ['openspec-ff-change', 'sa-ff-change'],
  'bulk-archive': ['openspec-bulk-archive-change', 'sa-bulk-archive-change'],
  onboard: ['openspec-onboard', 'sa-onboard'],
};

// The sa-* name a workflow had in an earlier SpecAgile release (2.1.1 to 6.0.0).
const FORMER_SA_SKILL_NAMES_BY_WORKFLOW_EXPECTED: Partial<Record<WorkflowId, string>> = {
  verify: 'sa-verify',
};

describe('fork identity tables', () => {
  it('names the CLI specagile', () => {
    expect(CLI_NAME).toBe('specagile');
  });

  it('is published as the specagile package, with only the specagile executable', () => {
    const pkg = JSON.parse(readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf-8')) as {
      name: string;
      bin: Record<string, string>;
      repository: { url: string };
      homepage: string;
    };
    expect(PACKAGE_NAME).toBe('specagile');
    expect(pkg.name).toBe(PACKAGE_NAME);
    expect(pkg.bin).toEqual({ [CLI_NAME]: './bin/specagile.js' });
    expect(pkg.repository.url).toBe(REPOSITORY_URL);
    expect(pkg.homepage).toBe(REPOSITORY_URL);
  });

  it('maps every workflow to the names in the spec', () => {
    // The router installs a skill too, outside the workflows (see the router test below).
    expect(Object.keys(SKILL_NAME_BY_WORKFLOW).sort()).toEqual([...ALL_WORKFLOWS, 'router'].sort());
    for (const workflow of ALL_WORKFLOWS) {
      const [former, current] = EXPECTED_SKILL_NAMES[workflow];
      expect(FORMER_SKILL_NAME_BY_WORKFLOW[workflow]).toBe(former);
      const formerSa = FORMER_SA_SKILL_NAMES_BY_WORKFLOW_EXPECTED[workflow];
      expect(FORMER_SA_SKILL_NAME_BY_WORKFLOW[workflow]).toBe(formerSa);
      expect(formerSkillNames(workflow)).toEqual([former, formerSa].filter((name) => name !== undefined));
      expect(SKILL_NAME_BY_WORKFLOW[workflow]).toBe(current);
    }
  });

  it('keeps the five retired workflows in a table of their own, with their former names', () => {
    expect(RETIRED_SKILL_NAME_BY_WORKFLOW).toEqual({
      new: 'sa-new-change',
      continue: 'sa-continue-change',
      ff: 'sa-ff-change',
      'bulk-archive': 'sa-bulk-archive-change',
      onboard: 'sa-onboard',
    });
    expect(RETIRED_SKILL_NAMES).toEqual(Object.values(RETIRED_SKILL_NAME_BY_WORKFLOW));
    for (const [workflow, [former, retired]] of Object.entries(EXPECTED_RETIRED_SKILL_NAMES)) {
      expect(formerSkillNames(workflow as RetiredWorkflowId), workflow).toEqual([former]);
      expect(RETIRED_SKILL_NAME_BY_WORKFLOW[workflow as RetiredWorkflowId]).toBe(retired);
      expect(ALL_WORKFLOWS, workflow).not.toContain(workflow);
      expect(CURRENT_SKILL_NAMES, retired).not.toContain(retired);
    }
  });

  it('manages the skills it installs and the retired ones, and no other', () => {
    expect(CURRENT_SKILL_NAMES).toHaveLength(11);
    expect(MANAGED_SKILL_NAMES).toEqual([...CURRENT_SKILL_NAMES, ...RETIRED_SKILL_NAMES]);
    expect(OPENSPEC_SKILL_NAMES).toEqual(MANAGED_SKILL_NAMES);
  });

  it('has a former name for every workflow, retired ones included, but tasks, which never had one', () => {
    expect(Object.keys(FORMER_SKILL_NAME_BY_WORKFLOW).sort()).toEqual(
      [...ALL_WORKFLOWS.filter((workflow) => workflow !== 'tasks'), ...Object.keys(RETIRED_SKILL_NAME_BY_WORKFLOW)].sort()
    );
    expect(formerSkillNames('tasks')).toEqual([]);
    // OpenSpec's fourteen, then SpecAgile's own former name.
    expect(Object.values(FORMER_SKILL_NAME_BY_WORKFLOW)).toHaveLength(14);
    expect([...FORMER_SKILL_NAMES].sort()).toEqual([...Object.values(FORMER_SKILL_NAME_BY_WORKFLOW), 'sa-verify'].sort());
    expect(FORMER_SKILL_NAMES).not.toContain('openspec-tasks');
    expect(KNOWN_SKILL_NAMES).not.toContain('openspec-tasks');
  });

  it('knows sa-verify as the former name of verify, and no other former sa-* name', () => {
    expect(formerSkillNames('verify')).toEqual(['openspec-verify-change', 'sa-verify']);
    expect(FORMER_SA_SKILL_NAME_BY_WORKFLOW).toEqual({ verify: 'sa-verify' });
    expect(FORMER_SA_SKILL_NAMES).toEqual(['sa-verify']);
    for (const workflow of ALL_WORKFLOWS.filter((id) => id !== 'verify')) {
      expect(formerSkillNames(workflow).filter((name) => name.startsWith('sa-')), workflow).toEqual([]);
    }
    expect(KNOWN_SKILL_NAMES).toContain('sa-verify');
    expect(CURRENT_SKILL_NAMES).not.toContain('sa-verify');
  });

  it('leaves sa-verify as written: no template says it', () => {
    expect(applyForkNames('sa-verify')).toBe('sa-verify');
    expect(applyForkNames('/sa-verify add-auth')).toBe('/sa-verify add-auth');
    expect(applyForkIdentity('name: sa-verify\n')).toBe('name: sa-verify\n');
    expect(applyForkIdentity('/openspec-verify-change')).toBe('/sa-audit');
  });

  it("translates the tasks template's name without making it a former name", () => {
    expect(TEMPLATE_ONLY_SKILL_NAME_BY_WORKFLOW).toEqual({ tasks: 'openspec-tasks' });
    expect(applyForkIdentity('name: openspec-tasks\n')).toBe('name: sa-tasks\n');
    expect(applyForkIdentity('/openspec-tasks')).toBe('/sa-tasks');
    expect(applyForkIdentity('$openspec-tasks (Codex) or /openspec-tasks (other agents)')).toBe(
      '$sa-tasks (Codex) or /sa-tasks (other agents)'
    );
    expect(applyForkIdentity('"openspec tasks"')).toBe('"specagile tasks"');
  });

  it('installs the router as specagile, with no former name', () => {
    expect(ROUTER_SKILL_DIR).toBe('specagile');
    expect(SKILL_NAME_BY_WORKFLOW.router).toBe('specagile');
    expect(formerSkillNames('router')).toEqual([]);
    // OpenSpec's router is `openspec`: a bare word, never migrated or translated.
    expect(FORMER_SKILL_NAMES).not.toContain('openspec');
    expect(KNOWN_SKILL_NAMES).not.toContain('openspec');
    expect(applyForkNames('the openspec skill')).toBe('the openspec skill');
  });

  it('knows both the current and the former names', () => {
    expect(new Set(KNOWN_SKILL_NAMES)).toEqual(
      new Set([
        ROUTER_SKILL_DIR,
        ...Object.values(EXPECTED_SKILL_NAMES).flat().filter((name) => name !== undefined),
        ...Object.values(EXPECTED_RETIRED_SKILL_NAMES).flat(),
        ...Object.values(FORMER_SA_SKILL_NAMES_BY_WORKFLOW_EXPECTED),
      ])
    );
  });

  it('lists exactly the subcommands the CLI registers', () => {
    const registered = program.commands.map((command) => command.name()).sort();
    expect([...CLI_SUBCOMMANDS].sort()).toEqual(registered);
    for (const subcommand of CLI_SUBCOMMANDS) {
      expect(CLI_WORDS).toContain(subcommand);
    }
  });
});

describe('applyForkIdentity', () => {
  // The retired ones too: migration compares what OpenSpec wrote for them, translated.
  it.each(
    Object.entries({ ...EXPECTED_SKILL_NAMES, ...EXPECTED_RETIRED_SKILL_NAMES }).filter(([, [former]]) => former !== undefined)
  )(
    'renames the %s skill in every reference form',
    (_workflow, [former, current]) => {
      expect(applyForkIdentity(`/${former}`)).toBe(`/${current}`);
      expect(applyForkIdentity(`$${former}`)).toBe(`$${current}`);
      expect(applyForkIdentity(`/skill:${former}`)).toBe(`/skill:${current}`);
      expect(applyForkIdentity(`the ${former} skill`)).toBe(`the ${current} skill`);
      expect(applyForkIdentity(`name: ${former}\n`)).toBe(`name: ${current}\n`);
      expect(applyForkIdentity(`Use \`${former}\`.`)).toBe(`Use \`${current}\`.`);
      expect(applyForkIdentity(`$${former} (Codex) or /${former} (other agents)`)).toBe(
        `$${current} (Codex) or /${current} (other agents)`
      );
    }
  );

  it('translates CLI invocations', () => {
    expect(applyForkIdentity('openspec status --change foo')).toBe('specagile status --change foo');
    expect(applyForkIdentity('`openspec new change "x"`')).toBe('`specagile new change "x"`');
    expect(applyForkIdentity('openspec --version 2>&1')).toBe('specagile --version 2>&1');
    expect(applyForkIdentity('run `openspec init`.')).toBe('run `specagile init`.');
  });

  it('translates trigger phrases', () => {
    expect(applyForkIdentity('"openspec apply"')).toBe('"specagile apply"');
    expect(applyForkIdentity('"openspec implement"')).toBe('"specagile implement"');
    expect(applyForkIdentity('"openspec update change"')).toBe('"specagile update change"');
    expect(applyForkIdentity('"openspec bulk-archive"')).toBe('"specagile bulk-archive"');
  });

  it('translates the frontmatter texts that name the CLI', () => {
    expect(applyForkIdentity('allowed-tools: Bash(openspec:*)')).toBe('allowed-tools: Bash(specagile:*)');
    expect(applyForkIdentity('compatibility: Requires openspec CLI.')).toBe(
      'compatibility: Requires specagile CLI.'
    );
    expect(
      applyForkIdentity('if (Get-Command openspec -ErrorAction SilentlyContinue) { openspec --version }')
    ).toBe('if (Get-Command specagile -ErrorAction SilentlyContinue) { specagile --version }');
  });

  it('leaves paths, internal files, prose and unknown names alone', () => {
    const untouched = [
      'openspec/changes/<name>/',
      'openspec/config.yaml',
      '.agents/skills/openspec-helpers/SKILL.md',
      'openspec-helpers',
      '.agents/skills/.openspec-target',
      '.openspec-store/',
      'An OpenSpec change',
      'the openspec CLI',
      'OpenSpec CLI is not installed',
      'npm install -g @fission-ai/openspec@latest',
      'npx @fission-ai/openspec init',
      'openspec -ErrorAction',
      'author: openspec',
      'my-openspec-propose',
      'openspec-propose-extra',
      'openspec listing',
    ];
    for (const text of untouched) {
      expect(applyForkIdentity(text), text).toBe(text);
    }
  });

  it('is idempotent', () => {
    const text = [
      'name: openspec-propose',
      'allowed-tools: Bash(openspec:*)',
      'compatibility: Requires openspec CLI.',
      'Run `openspec status --change "x" --json`, then /openspec-apply-change.',
      'Also use when the user says "openspec implement".',
      'Files live in openspec/changes/x/.',
    ].join('\n');
    const once = applyForkIdentity(text);
    expect(applyForkIdentity(once)).toBe(once);
    expect(once).not.toMatch(/openspec-propose|openspec-apply-change|openspec status|openspec implement/);
    expect(once).toContain('openspec/changes/x/');
  });
});

// SpecAgile: the layout paths in upstream's text (src/core/fork/layout.ts).
describe('the layout in generated text', () => {
  const templateTexts = (): Array<[string, string]> => [
    ...getSkillTemplates().flatMap(({ template, workflowId }) => [
      [`${workflowId} skill instructions`, template.instructions] as [string, string],
      [`${workflowId} skill description`, template.description] as [string, string],
    ]),
    ...getCommandTemplates().map(({ template, id }) => [`${id} command`, template.content] as [string, string]),
  ];

  it('translates each entry of the table', () => {
    for (const [upstream, fork] of LAYOUT_TEXT_REPLACEMENTS) {
      expect(applyForkIdentity(upstream), upstream).toBe(fork);
      expect(fork, upstream).not.toContain('openspec/');
    }
  });

  it('keeps the names-only translation of SpecAgile 2.1 apart', () => {
    const upstream = 'Read `<root.path>/openspec/config.yaml`, then run `openspec status`.';
    expect(applyForkNames(upstream)).toBe('Read `<root.path>/openspec/config.yaml`, then run `specagile status`.');
    expect(applyForkIdentity(upstream)).toBe('Read `<root.path>/specagile/config.yaml`, then run `specagile status`.');
  });

  it('is idempotent on every template', () => {
    for (const [label, text] of templateTexts()) {
      const once = applyForkIdentity(text);
      expect(applyForkIdentity(once), label).toBe(once);
    }
  });

  it("translates a change's metadata file, and nothing that only resembles it", () => {
    expect(applyForkIdentity('changes/<name>/.openspec.yaml')).toBe('changes/<name>/.specagile.yaml');
    expect(applyForkIdentity("the change's `.openspec.yaml` declares `retire_capabilities: true`")).toBe(
      "the change's `.specagile.yaml` declares `retire_capabilities: true`"
    );
    expect(applyForkIdentity('Preserve .openspec.yaml when moving to archive')).toBe(
      'Preserve .specagile.yaml when moving to archive'
    );
    for (const text of ['.openspec-store/store.yaml', '.agents/skills/.openspec-target', 'openspec.yaml', '.openspec.yml']) {
      expect(applyForkIdentity(text), text).toBe(text);
    }
  });

  it('leaves internal files, the store location and the npm package alone', () => {
    const untouched = [
      '.agents/skills/.openspec-target',
      '<store>/.openspec-store/store.yaml',
      'A store of OpenSpec is often at ~/openspec/team',
      'npm install -g @fission-ai/openspec@latest',
    ];
    for (const text of untouched) {
      expect(applyForkIdentity(text), text).toBe(text);
    }
  });

  it('goes back to the upstream text, exactly, from every template', () => {
    for (const [label, text] of templateTexts()) {
      expect(withUpstreamIdentity(applyForkIdentity(text)), label).toBe(text);
    }
  });
});

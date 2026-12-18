import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  type SkillTemplate,
  getApplyChangeSkillTemplate,
  getArchiveChangeSkillTemplate,
  getBulkArchiveChangeSkillTemplate,
  getContinueChangeSkillTemplate,
  getExploreSkillTemplate,
  getFeedbackSkillTemplate,
  getFfChangeSkillTemplate,
  getNewChangeSkillTemplate,
  getOnboardSkillTemplate,
  getOpsxApplyCommandTemplate,
  getOpsxArchiveCommandTemplate,
  getOpsxBulkArchiveCommandTemplate,
  getOpsxContinueCommandTemplate,
  getOpsxExploreCommandTemplate,
  getOpsxFfCommandTemplate,
  getOpsxNewCommandTemplate,
  getOpsxOnboardCommandTemplate,
  getOpsxSyncCommandTemplate,
  getOpsxProposeCommandTemplate,
  getOpsxProposeSkillTemplate,
  getOpsxUpdateCommandTemplate,
  getRouterSkillTemplate,
  getSpecAgileRouterSkillTemplate,
  getOpsxVerifyCommandTemplate,
  getPlanSkillTemplate,
  getSpecifySkillTemplate,
  getSyncSpecsSkillTemplate,
  getTasksSkillTemplate,
  getUpdateChangeSkillTemplate,
  getVerifyChangeSkillTemplate,
  getAuditSkillTemplate,
} from '../../../src/core/templates/skill-templates.js';
import {
  generateSkillContent as generateDeployedSkillContent,
  generateSkillFiles,
  getSkillTemplates,
} from '../../../src/core/shared/skill-generation.js';
import { withUpstreamIdentity } from '../../helpers/fork-identity.js';
import { STORE_SELECTION_GUIDANCE } from '../../../src/core/templates/workflows/store-selection.js';
import { parseSchema } from '../../../src/core/artifact-graph/schema.js';

/**
 * SpecAgile: generated skills carry the fork's CLI and skill names. The golden
 * hashes pin the file as deployed; the wording checks below read it in
 * upstream's names, so they stay as upstream wrote them (test/fork/ pins the
 * fork's identity).
 */
const generateSkillContent = (...args: Parameters<typeof generateDeployedSkillContent>): string =>
  withUpstreamIdentity(generateDeployedSkillContent(...args));

/**
 * The title `spec-driven` gives each artifact, read from the packaged templates
 * so guidance and template cannot drift apart.
 */
function specDrivenTitles(): Record<string, string> {
  const schemaDir = path.join(__dirname, '..', '..', '..', 'schemas', 'spec-driven');
  const schema = parseSchema(fs.readFileSync(path.join(schemaDir, 'schema.yaml'), 'utf-8'));

  return Object.fromEntries(
    schema.artifacts.map((artifact) => [
      artifact.id,
      fs
        .readFileSync(path.join(schemaDir, 'templates', artifact.template), 'utf-8')
        .replace(/\r\n?/g, '\n')
        .split('\n')[0],
    ])
  );
}

const EXPECTED_FUNCTION_HASHES: Record<string, string> = {
  getExploreSkillTemplate: '9304a5a1f8cf06184d45e1869bb6902bcbf28e94e538d5498225d6341d3baad5',
  getNewChangeSkillTemplate: '3ece7afd31e99476f59bd47b3411126bb087ed6bc3b3bd306b45a0dd909c09f5',
  getContinueChangeSkillTemplate: 'b5e2b34a05ed78c3534a8e79fd5e322db93569e65d78c737778544f156bc9990',
  getApplyChangeSkillTemplate: '47cb4b09516d73ceec3f2580f96b0ec0f64cbb1abfeeebbdbd4f13bd31c8e1c7',
  getFfChangeSkillTemplate: '154803dc1d3e7ed9649d3a00fe84e8960b5706ee59b66831f3668adb3617ff0a',
  getSyncSpecsSkillTemplate: '14b6e7a115bcd0488bed7ffd53cd74c1fb64590dd73d7e005bf36198ac6c239f',
  getOnboardSkillTemplate: '02b2f8072e5cd164ce4126f36db7f74e5d8862d320616d281f13f0e195860369',
  getOpsxExploreCommandTemplate: 'd20510d9fdc98acd1af7cb7adce6ae0145291f62a34766e01b9c39c77b3c2ede',
  getOpsxNewCommandTemplate: '36518dce998c4d66b5077b5482585dc9f10f3b459ee5c5c65683a5ef89414a78',
  getOpsxContinueCommandTemplate: '9e264ac87e2c787d3e0ac74d62b2769598138a796c180aee1cbba712bf3abcd3',
  getOpsxApplyCommandTemplate: '0ce9bb2c2f0fc865a335f97607b5b89745b7fcefee4dd23be6dc70834c5c1bd5',
  getOpsxFfCommandTemplate: 'e4051e66e0777f5fb181ff6162b5fbecc1c22a39c248f2761ef5f1848f70685e',
  getArchiveChangeSkillTemplate: '50c5f5c5d4dbcf51c7eef3c9469c1299ad814124156a1d3f16a97c0d3d5275f1',
  getBulkArchiveChangeSkillTemplate: 'b72588faa23e42f2e78e2d693112fcbcd1144edba1c33f9e7893030a0fb9612a',
  getOpsxSyncCommandTemplate: '239a050da89fe68967a875f20118b49ca0b97e8985949e0085cb71033aa4717c',
  getVerifyChangeSkillTemplate: '9d4f322b7897a958620e087c567604b73ac0ef7c4e771261605f8629ef513a70',
  getOpsxArchiveCommandTemplate: 'd3aac8e3a2ea28d2e18f31aa2f1d1445c97107ea7f48931618eddff329d9698d',
  getOpsxOnboardCommandTemplate: '799132a5d0f8a91d41473f51f1bdee667726707f67b33728708683411c364482',
  getOpsxBulkArchiveCommandTemplate: '3f8e8a94db0ec7b681d299883275ae760b4b18da20bbde6b1c5239bbf43f36ab',
  getOpsxVerifyCommandTemplate: '72ada02ac21cb28a24fa2100085cd7e206ca0c77e57cff022e5f53849a7a55b0',
  getOpsxProposeSkillTemplate: '8b66da1de61661f4098b5d35550a301e4407e83cc27bcf67c3988c8d077d398f',
  getOpsxProposeCommandTemplate: 'b1e8578e652f4840621a7f2bf234ab08fb84272705e8a211122ab4ba88d7249c',
  getFeedbackSkillTemplate: 'dabeb5e825b9349abc8156c3e7b8608f27987912a6d9bf47ef29addde6138133',
  getUpdateChangeSkillTemplate: 'cce4fa3fbde0e8620269c227402b4b2bbb6c47a6b446e28336b3512ff61aaffb',
  getOpsxUpdateCommandTemplate: 'fccf064479b2bd1c6dc91c4293486ce807b5e52012334e8925ca5e7fc27d8822',
  getSpecifySkillTemplate: '5dc986845797705ff47b4eea696f6952672805f27418d8596a71bb1d5aeb436d',
  getPlanSkillTemplate: 'bcc83a18ee63e24f1bbb1f1caa8950d3e13b49b75d9df7051646e2eb13e169d3',
  getTasksSkillTemplate: '5d5a2ba32eb6d71aeb823ad1a73897d346e58e9ccdef566f8d1728ebbfd1dc4c',
  getAuditSkillTemplate: '0ac11b49d84f3953c03dfc4c6dd9d1fc526be1e14d55e2f7a652b7bc2673296e',
};

const EXPECTED_GENERATED_SKILL_CONTENT_HASHES: Record<string, string> = {
  'sa-explore': '397b3a3c93567a51e07722fed6b84940b1eb3118f66e5b41e0896dddcc24456a',
  'sa-new-change': 'cec8a9dba2b137302226119372b05c3b4b869bf903605008f12bf50e2f256bc5',
  'sa-continue-change': '324a62da7cbfed3f39b3c887a2aeadf5057989f093956a8f952843a861589a83',
  'sa-implement': '51d65780e0796b650756cff25326d5121762c4d482152ccdbfb9c1b77e0d6ebd',
  'sa-ff-change': '0309f61fab43a3ac7755839befde1b157452c06b9bc31e4cc75aaa34a006ceb1',
  'sa-sync-specs': 'd7953d17024fd396414bb80417d7a8c90bff04facc7ff538366d471ba0bac58d',
  'sa-archive': 'c323cb2e84192b3ee812a1252f4b264ae6284447b5e237d96e85a86783310cf7',
  'sa-bulk-archive-change': '3da9836a650efad98db9852ab82f7169a0d57684d9cca06b45a5e244da73fc28',
  'sa-audit': 'f5fa839d9113dde2c1e823bd2457d76077d7651920f0acc13be44093f4c8a5a5',
  'sa-onboard': '806f1942fc04d1c1333416f85f2bc6d1c20b4226e2b9feaaf05a8c6092367c06',
  'sa-propose': '92be02cb443ac518cd69d9deb264217c57938903dd84b52e5b83af4b9f76d416',
  'sa-update-change': 'f80c981fdad54d80e18cd39ec65438d7f24df78b987256fd6075b680387d2b2e',
  'sa-specify': '8045cb0f992c242ea64bc5e2e990c0af7ea34deceee520d4b62c89ac19252e9e',
  'sa-plan': '79e274055baf1c5318ca5c968eaec75bfd2e2576b1003419353413e9f8c3cd03',
  'sa-tasks': '8d62ca1505b70486e7aad12e64674b7d6c7a8bcc43674474bfae0d757291c95c',
  'specagile': '57d954744f5b365a5a62ceb50e0253baabf27baad34e5adf43e422f62dcbcf82',
};

// Intentionally excludes getFeedbackSkillTemplate: this list only models templates
// deployed via generateSkillContent, while feedback is covered in function payload parity.
const GENERATED_SKILL_FACTORIES: Array<[string, () => SkillTemplate]> = [
  ['sa-explore', getExploreSkillTemplate],
  ['sa-new-change', getNewChangeSkillTemplate],
  ['sa-continue-change', getContinueChangeSkillTemplate],
  ['sa-implement', getApplyChangeSkillTemplate],
  ['sa-ff-change', getFfChangeSkillTemplate],
  ['sa-sync-specs', getSyncSpecsSkillTemplate],
  ['sa-archive', getArchiveChangeSkillTemplate],
  ['sa-bulk-archive-change', getBulkArchiveChangeSkillTemplate],
  ['sa-audit', getAuditSkillTemplate],
  ['sa-onboard', getOnboardSkillTemplate],
  ['sa-propose', getOpsxProposeSkillTemplate],
  ['sa-update-change', getUpdateChangeSkillTemplate],
  ['sa-specify', getSpecifySkillTemplate],
  ['sa-plan', getPlanSkillTemplate],
  ['sa-tasks', getTasksSkillTemplate],
  ['specagile', getSpecAgileRouterSkillTemplate],
];

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`);

    return `{${entries.join(',')}}`;
  }

  return JSON.stringify(value);
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('skill templates split parity', () => {
  it('preserves all template function payloads exactly', () => {
    const functionFactories: Record<string, () => unknown> = {
      getExploreSkillTemplate,
      getNewChangeSkillTemplate,
      getContinueChangeSkillTemplate,
      getApplyChangeSkillTemplate,
      getFfChangeSkillTemplate,
      getSyncSpecsSkillTemplate,
      getOnboardSkillTemplate,
      getOpsxExploreCommandTemplate,
      getOpsxNewCommandTemplate,
      getOpsxContinueCommandTemplate,
      getOpsxApplyCommandTemplate,
      getOpsxFfCommandTemplate,
      getArchiveChangeSkillTemplate,
      getBulkArchiveChangeSkillTemplate,
      getOpsxSyncCommandTemplate,
      getVerifyChangeSkillTemplate,
      getOpsxArchiveCommandTemplate,
      getOpsxOnboardCommandTemplate,
      getOpsxBulkArchiveCommandTemplate,
      getOpsxVerifyCommandTemplate,
      getOpsxProposeSkillTemplate,
      getOpsxProposeCommandTemplate,
      getFeedbackSkillTemplate,
      getUpdateChangeSkillTemplate,
      getOpsxUpdateCommandTemplate,
      getSpecifySkillTemplate,
      getPlanSkillTemplate,
      getTasksSkillTemplate,
      getAuditSkillTemplate,
    };

    const actualHashes = Object.fromEntries(
      Object.entries(functionFactories).map(([name, fn]) => [name, hash(stableStringify(fn()))])
    );

    expect(actualHashes).toEqual(EXPECTED_FUNCTION_HASHES);
  });

  it('preserves generated skill file content exactly', () => {
    const actualHashes = Object.fromEntries(
      GENERATED_SKILL_FACTORIES.map(([dirName, createTemplate]) => [
        dirName,
        // SKILL.md records a digest of the skill's references, so this covers them too.
        hash(generateSkillFiles(createTemplate(), 'PARITY-BASELINE').get('SKILL.md')!),
      ])
    );

    expect(actualHashes).toEqual(EXPECTED_GENERATED_SKILL_CONTENT_HASHES);
  });

  // The assertion above only compares the skills this file already lists, so a
  // workflow added to getSkillTemplates() but never pinned here would ship with
  // no golden hash and nothing would fail. Pin the registry itself.
  it('pins every skill the production registry deploys', () => {
    const pinned = GENERATED_SKILL_FACTORIES.map(([dirName]) => dirName).sort();
    const deployed = getSkillTemplates().map(({ dirName }) => dirName).sort();

    expect(pinned, 'add the new skill to GENERATED_SKILL_FACTORIES and EXPECTED_GENERATED_SKILL_CONTENT_HASHES').toEqual(deployed);
  });

  // Iterating the production registries (not a local list) means a newly
  // added workflow is covered automatically; the full-constant containment
  // check fails if any template's interpolation drifts.
  it('teaches store selection in every deployed skill template', () => {
    // The router only reads, and names `--store` on the commands it runs.
    for (const { template, dirName } of getSkillTemplates().filter(({ workflowId }) => workflowId !== 'router')) {
      const content = generateSkillContent(template, 'PARITY-BASELINE');
      expect(content, dirName).toContain(STORE_SELECTION_GUIDANCE);
    }
  });

  // Auto-approve the OpenSpec CLI: every generated skill carries
  // `allowed-tools: Bash(openspec:*)` so agents that honor it stop prompting
  // on each `openspec` call. Iterating the registry covers new skills too.
  it('pre-approves the openspec CLI via allowed-tools in every deployed skill', () => {
    for (const { template, dirName } of getSkillTemplates()) {
      const content = generateSkillContent(template, 'PARITY-BASELINE');
      expect(content, dirName).toContain('allowed-tools: Bash(openspec:*)');
    }
  });

  // Guidance that tells an agent to run `openspec archive` has to pass
  // --yes: the agent cannot answer the confirmation prompts from a tool
  // call, so the bare command aborts (#1479). A golden hash proves the
  // generated file matches its source, never that the source is right, so
  // pin the flag itself.
  it('passes --yes wherever it tells an agent to run openspec archive (#1479)', () => {
    // Sweep the whole corpus, not just the one template that has such an
    // invocation today: the point is to catch the next one.
    const corpus: Array<[string, string]> = getSkillTemplates().map(
      ({ dirName, template }) => [dirName, template.instructions] as [string, string]
    );

    // Only runnable invocations count: prose that merely names the command
    // ("same rule as `openspec archive`") has nothing to confirm, and it is
    // always mid-sentence, so requiring the command to open the line
    // separates the two. Everything a runnable line may legitimately carry in
    // front of the command is allowed, because each of these hid an
    // invocation from an earlier, stricter version of this check: indentation,
    // a list marker, a shell prompt, and a global flag between `openspec` and
    // `archive`. Tokenised rather than pattern-matched - the regex this
    // replaces needed nested quantifiers to accept the flags, which is a ReDoS
    // shape even in a test.
    function archiveInvocations(text: string): string[] {
      return text.split('\n').filter((line) => {
        const bare = line
          .trimStart()
          .replace(/^(?:[-*+]|\d+\.)[ \t]+/, '')
          .replace(/^\$[ \t]+/, '');
        const tokens = bare.split(/\s+/).filter(Boolean);
        if (tokens[0] !== 'openspec') return false;
        const archiveAt = tokens.indexOf('archive');
        if (archiveAt < 1) return false;
        // Anything between `openspec` and `archive` has to be a global flag or
        // one's value, or this is a different subcommand that merely mentions
        // the word (`openspec list archive`).
        return tokens
          .slice(1, archiveAt)
          .every((token, i, before) => token.startsWith('-') || !!before[i - 1]?.startsWith('-'));
      });
    }

    let total = 0;
    for (const [id, text] of corpus) {
      const invocations = archiveInvocations(text);
      total += invocations.length;
      for (const invocation of invocations) {
        expect(invocation.trim(), id).toContain('--yes');
      }
    }

    // No template runs `openspec archive`: skills archive through the archive
    // workflow. Check the sweep on a sample so it can't pass vacuously.
    expect(total).toBe(0);
    expect(archiveInvocations('  - $ openspec --no-color archive "x"')).toHaveLength(1);
  });

  // Covers both archive paths, not just the bulk one the fix targeted: the
  // single-change routing has been correct since #1357 (current wording from
  // #1394) but was never pinned, so a stale branch could silently reopen the
  // bug #1381 actually reported.
  it('honors Cancel at every archive confirmation (#1381)', () => {
    const variants: Array<[string, string]> = [
      ['bulk skill', generateSkillContent(getBulkArchiveChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['bulk opsx command', getOpsxBulkArchiveCommandTemplate().content],
      ['single skill', generateSkillContent(getArchiveChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['single opsx command', getOpsxArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      // Offering "Cancel" without routing it let an agent fall straight through
      // to the archive step and move the changes anyway.
      expect(content, variant).toContain('"Cancel" — stop, do not archive');

      // An unrecognized answer must re-prompt; archiving is never the default.
      expect(content, variant).toContain('Anything else — ask again rather than archiving');
    }
  });

  // The bulk confirmation labels are written by the agent and carry an `N`
  // placeholder, so routing must match intent — matching the literal labels
  // would send every legitimate answer down the "ask again" path forever.
  it('routes the bulk archive confirmation by intent, not by literal label (#1381)', () => {
    const variants: Array<[string, string]> = [
      ['bulk skill', generateSkillContent(getBulkArchiveChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['bulk opsx command', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain('Route on the answer by intent, not by exact label');

      // The ready-only route has to name where "ready" is decided, or the agent
      // cannot tell which subset to archive.
      expect(content, variant).toContain('the changes the step 6 table marks');

      // A cancelled batch must archive nothing, reinforced where agents skim.
      expect(content, variant).toContain(
        'Never archive after the user cancels the confirmation'
      );
    }
  });

  it('hands off to apply when continue completes planning, in the skill and the command (#2271)', () => {
    const handoff = 'Planning is complete! The plan is ready for review. When you’re ready, ask me to apply it.';
    expect(generateSkillContent(getContinueChangeSkillTemplate(), 'PARITY-BASELINE')).toContain(handoff);
    expect(getOpsxContinueCommandTemplate().content).toContain(handoff);
  });

  it('makes the schema instruction field authoritative for artifact creation (#777)', () => {
    const variants: Array<[string, string]> = [
      ['propose skill', generateSkillContent(getOpsxProposeSkillTemplate(), 'PARITY-BASELINE')],
      ['propose command', getOpsxProposeCommandTemplate().content],
      ['continue skill', generateSkillContent(getContinueChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['continue command', getOpsxContinueCommandTemplate().content],
      ['ff skill', generateSkillContent(getFfChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['ff command', getOpsxFfCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      // The instruction field wins even for familiar artifact names: the old
      // hard-coded "Common artifact patterns" shortcut is what let agents
      // ignore custom schemas that reuse proposal.md/tasks.md file names.
      expect(content, variant).toContain('the authoritative guidance');
      expect(content, variant).not.toContain('Common artifact patterns');

      // Delegated creation is honored at the creation step itself, held to the
      // output path already chosen and checked (#2099), and the delegated
      // skill's output is verified rather than assumed.
      expect(content, variant).toContain(
        'If the `instruction` field delegates creation to a specific skill or command, invoke it only if it can write the artifact to that output path; otherwise stop and tell the user'
      );
      expect(content, variant).toMatch(
        /(?:Then|Either way,) verify the artifact file exists at that output path/u
      );

      // ...and restated in the artifact-creation guidelines.
      expect(content, variant).toContain(
        'If the `instruction` field directs you to use a specific skill or command to create the artifact, invoke it instead of writing the artifact directly - but only once you have chosen and checked the output path, and only if it can write there'
      );
    }
  });

  // A golden hash proves the generated file matches its source, never that the
  // source is right - so a careless `regen:parity-hashes` over a dropped
  // paragraph passes CI silently. The sync skill is the one place an agent
  // learns that retiring a capability needs the marker; pin the fact, not the
  // hash, so losing the guidance fails here instead of shipping.
  it('tells the sync skill that retirement needs the retire_capabilities marker', () => {
    const sync = getSkillTemplates().find(
      ({ dirName }) => dirName === 'sa-sync-specs'
    );
    expect(sync, 'sa-sync-specs template').toBeTruthy();
    const variants = [
      ['sync skill', sync!.template.instructions],
      ['sync command', getOpsxSyncCommandTemplate().content],
    ] as const;
    for (const [variant, text] of variants) {
      expect(text, variant).toContain('retire_capabilities: true');
      expect(text, variant).toContain('every other nonblank line in the whole file is accounted for');
      expect(text, variant).toContain('resolves inside the real specs root');
      expect(text, variant).toContain('checkout-scoped recovery guidance');
      expect(text, variant).toContain('do not modify the main spec');
      expect(text, variant).toMatch(/Stop\s+the sync for that capability/);
      expect(text, variant).toContain(
        'Never write or leave an empty `## Requirements` section'
      );
      expect(text, variant).not.toContain('any other sections');
      expect(text, variant).not.toContain('Loose prose left under `## Requirements` does NOT block');
    }
  });

  // The explore capture table names spec-driven files; without this caveat an
  // agent on a custom schema offers to write artifacts it never defines (#2084).
  it('scopes the explore capture table to the default schema', () => {
    const variants = [
      ['explore skill', getExploreSkillTemplate().instructions],
      ['explore command', getOpsxExploreCommandTemplate().content],
    ] as const;
    for (const [variant, text] of variants) {
      expect(text, variant).toContain(
        "The files below are the default spec-driven schema's. With another schema, capture each insight in whichever artifact from `artifactPaths` fits it"
      );
    }
  });
});

describe('apply skill/command shared instruction core', () => {
  // The apply skill and command are intentionally distinct surfaces, but they
  // differ only in how they are invoked — the generation transformers rewrite
  // the canonical `/opsx:<id>` tokens per surface downstream (asserted in
  // test/utils/command-references.test.ts). The instruction text itself is
  // shared, so this pins the contract: both surfaces render the one canonical
  // core and cannot silently drift apart at the template level.
  it('renders both apply surfaces from the shared instruction core', () => {
    const core = getApplyInstructions();
    expect(getApplyChangeSkillTemplate().instructions).toBe(core);
    expect(getOpsxApplyCommandTemplate().content).toBe(core);
  });

  it('keeps task completion distinct from archive readiness (#1790)', () => {
    const core = getApplyInstructions();
    expect(core).toContain('All tracked tasks are complete');
    expect(core).toMatch(/Review or verify the change as appropriate\s+before archiving/);
    expect(core).not.toContain('All tasks complete! You can archive');
  });
});

describe('workflow guidance matches the packaged templates (#1138)', () => {
  // Onboard drafts each artifact in the conversation and then saves what it
  // drafted, so a preview missing the template's title writes an untitled file
  // no matter what the template says.
  it('shows every artifact title in the onboarding walkthrough', () => {
    const titles = specDrivenTitles();
    const text = getOnboardSkillTemplate().instructions;

    for (const artifactId of ['proposal', 'specs', 'design', 'tasks']) {
      expect(text, artifactId).toContain(`\n${titles[artifactId]}\n`);
    }
  });
});

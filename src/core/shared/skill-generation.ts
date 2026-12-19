/**
 * Skill Generation Utilities
 *
 * Shared utilities for generating skill and command files.
 */

import {
  getExploreSkillTemplate,
  getNewChangeSkillTemplate,
  getContinueChangeSkillTemplate,
  getApplyChangeSkillTemplate,
  getUpdateChangeSkillTemplate,
  getFfChangeSkillTemplate,
  getSyncSpecsSkillTemplate,
  getArchiveChangeSkillTemplate,
  getBulkArchiveChangeSkillTemplate,
  getOnboardSkillTemplate,
  getOpsxProposeSkillTemplate,
  getSpecifySkillTemplate,
  getPlanSkillTemplate,
  getTasksSkillTemplate,
  getAuditSkillTemplate,
  getSpecAgileRouterSkillTemplate,
  getOpsxExploreCommandTemplate,
  getOpsxNewCommandTemplate,
  getOpsxContinueCommandTemplate,
  getOpsxApplyCommandTemplate,
  getOpsxUpdateCommandTemplate,
  getOpsxFfCommandTemplate,
  getOpsxSyncCommandTemplate,
  getOpsxArchiveCommandTemplate,
  getOpsxBulkArchiveCommandTemplate,
  getOpsxVerifyCommandTemplate,
  getOpsxOnboardCommandTemplate,
  getOpsxProposeCommandTemplate,
  type SkillTemplate,
} from '../templates/skill-templates.js';
import type { CommandContent } from '../command-generation/index.js';
import type { SkillWorkflowId } from '../profiles.js';
import { createHash } from 'node:crypto';
import { OPENSPEC_CLI_ALLOWED_TOOLS } from './allowed-tools.js';
import { SKILL_NAME_BY_WORKFLOW, applyForkIdentity } from '../fork/identity.js';
import { withoutStoreText } from '../fork/store-text.js';

/**
 * Skill template with directory name and workflow ID mapping.
 */
export interface SkillTemplateEntry {
  template: SkillTemplate;
  dirName: string;
  workflowId: string;
}

/**
 * Command template with ID mapping.
 */
export interface CommandTemplateEntry {
  template: ReturnType<typeof getOpsxExploreCommandTemplate>;
  id: string;
}

/**
 * Gets skill templates with their directory names, optionally filtered by workflow IDs.
 *
 * The filter chooses which skills are returned, never what they say: a skill's
 * text is the same for every workflow list.
 *
 * @param workflowFilter - If provided, only return templates whose workflowId is in this array
 */
export function getSkillTemplates(workflowFilter?: readonly string[]): SkillTemplateEntry[] {
  const all = allSkillTemplates();
  if (!workflowFilter) return all;
  const wanted = new Set<string>(workflowFilter);
  return all.filter(entry => wanted.has(entry.workflowId));
}

/**
 * Drops the per-release `generatedBy` frontmatter line. What is left is the
 * published form of a skill: the text in the repository's `skills/` folder,
 * and the text a project's `.agents/skills` holds, which is the same for every
 * release that doesn't change the skill.
 */
export function stripVolatileFrontmatter(content: string): string {
  return content.replace(/^ {2}generatedBy: .*\n/m, '');
}

/** SpecAgile: every skill, without upstream's text about stores (src/core/fork/store-text.ts). */
function allSkillTemplates(): SkillTemplateEntry[] {
  return getSkillTemplatesWithStoreText().map((entry) => ({
    ...entry,
    template: withoutStoreText(entry.template),
  }));
}

/**
 * SpecAgile: the skills as their templates write them, stores included. Never
 * installed: src/core/fork/former-skills.ts recognizes what OpenSpec wrote with
 * them.
 */
export function getSkillTemplatesWithStoreText(): SkillTemplateEntry[] {
  // SpecAgile: folder names come from the fork's identity table (`sa-*`).
  const dir = (workflowId: SkillWorkflowId) => ({ dirName: SKILL_NAME_BY_WORKFLOW[workflowId], workflowId });
  return [
    { template: getExploreSkillTemplate(), ...dir('explore') },
    { template: getNewChangeSkillTemplate(), ...dir('new') },
    { template: getContinueChangeSkillTemplate(), ...dir('continue') },
    { template: getApplyChangeSkillTemplate(), ...dir('apply') },
    { template: getUpdateChangeSkillTemplate(), ...dir('update') },
    { template: getFfChangeSkillTemplate(), ...dir('ff') },
    { template: getSyncSpecsSkillTemplate(), ...dir('sync') },
    { template: getArchiveChangeSkillTemplate(), ...dir('archive') },
    { template: getBulkArchiveChangeSkillTemplate(), ...dir('bulk-archive') },
    // SpecAgile: verify installs as sa-audit, upstream's verify text framed as
    // an audit before the PR (src/core/templates/workflows/audit.ts).
    { template: getAuditSkillTemplate(), ...dir('verify') },
    { template: getOnboardSkillTemplate(), ...dir('onboard') },
    { template: getOpsxProposeSkillTemplate(), ...dir('propose') },
    // SpecAgile's skill-only workflows: no command template (they never had one).
    { template: getSpecifySkillTemplate(), ...dir('specify') },
    { template: getPlanSkillTemplate(), ...dir('plan') },
    { template: getTasksSkillTemplate(), ...dir('tasks') },
    // SpecAgile: the router installs as `specagile`, and knows the fork's
    // workflows (src/core/templates/workflows/router-fork.ts).
    { template: getSpecAgileRouterSkillTemplate(), ...dir('router') },
  ];
}

/**
 * Gets command templates with their IDs, optionally filtered by workflow IDs.
 *
 * @param workflowFilter - If provided, only return templates whose id is in this array
 */
export function getCommandTemplates(workflowFilter?: readonly string[]): CommandTemplateEntry[] {
  const all: CommandTemplateEntry[] = [
    { template: getOpsxExploreCommandTemplate(), id: 'explore' },
    { template: getOpsxNewCommandTemplate(), id: 'new' },
    { template: getOpsxContinueCommandTemplate(), id: 'continue' },
    { template: getOpsxApplyCommandTemplate(), id: 'apply' },
    { template: getOpsxUpdateCommandTemplate(), id: 'update' },
    { template: getOpsxFfCommandTemplate(), id: 'ff' },
    { template: getOpsxSyncCommandTemplate(), id: 'sync' },
    { template: getOpsxArchiveCommandTemplate(), id: 'archive' },
    { template: getOpsxBulkArchiveCommandTemplate(), id: 'bulk-archive' },
    { template: getOpsxVerifyCommandTemplate(), id: 'verify' },
    { template: getOpsxOnboardCommandTemplate(), id: 'onboard' },
    { template: getOpsxProposeCommandTemplate(), id: 'propose' },
  ];

  if (!workflowFilter) return all;
  const wanted = new Set<string>(workflowFilter);
  return all.filter(entry => wanted.has(entry.id));
}

/**
 * Converts command templates to CommandContent array, optionally filtered by workflow IDs.
 *
 * @param workflowFilter - If provided, only return contents whose id is in this array
 */
export function getCommandContents(workflowFilter?: readonly string[]): CommandContent[] {
  const commandTemplates = getCommandTemplates(workflowFilter);
  return commandTemplates.map(({ template, id }) => ({
    id,
    name: template.name,
    description: template.description,
    category: template.category,
    tags: template.tags,
    body: template.content,
  }));
}

/**
 * Generates skill file content with YAML frontmatter.
 *
 * @param template - The skill template
 * @param generatedByVersion - The OpenSpec version to embed in the file
 * @param transformInstructions - Optional callback to transform the instructions content
 */
export function generateSkillContent(
  template: SkillTemplate,
  generatedByVersion: string,
  transformInstructions?: (instructions: string) => string
): string {
  const instructions = transformInstructions
    ? transformInstructions(template.instructions)
    : template.instructions;

  // SpecAgile: the whole file (frontmatter and body) gets the fork's CLI and
  // skill names; upstream templates stay as written (see FORK.md).
  return applyForkIdentity(`---
name: ${template.name}
description: ${template.description}
allowed-tools: ${OPENSPEC_CLI_ALLOWED_TOOLS}
license: ${template.license || 'MIT'}
compatibility: ${template.compatibility || 'Requires openspec CLI.'}
metadata:
  author: ${template.metadata?.author || 'openspec'}
  version: "${template.metadata?.version || '1.0'}"
  generatedBy: "${generatedByVersion}"
${template.metadata?.references ? `  references: "${template.metadata.references}"\n` : ''}---

${instructions}
`);
}

/**
 * Every file of one skill, by path inside the skill's folder: SKILL.md, and
 * `references/<file>` for each reference the template carries.
 *
 * SKILL.md's frontmatter gets `metadata.references`: the first 12 hex digits
 * of a SHA-256 over every reference file. Some checks, such as a tool's
 * version status, compare SKILL.md alone, so this is how a release that
 * changes only a reference still makes the skill look out of date.
 */
export function generateSkillFiles(
  template: SkillTemplate,
  generatedByVersion: string,
  transformInstructions?: (instructions: string) => string
): Map<string, string> {
  const files = new Map<string, string>();
  const references = Object.entries(template.references ?? {});
  if (!references.length) {
    return files.set('SKILL.md', generateSkillContent(template, generatedByVersion, transformInstructions));
  }
  const digest = createHash('sha256');
  for (const [file, text] of references) {
    // SpecAgile: references get the fork's identity too, like SKILL.md.
    const content = applyForkIdentity(transformInstructions ? transformInstructions(text) : text);
    files.set(`references/${file}`, content);
    digest.update(`${file}\n${content}\n`);
  }
  const skill = { ...template, metadata: { ...template.metadata, references: digest.digest('hex').slice(0, 12) } };
  return new Map([['SKILL.md', generateSkillContent(skill, generatedByVersion, transformInstructions)], ...files]);
}

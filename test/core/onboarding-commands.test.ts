import { describe, expect, it } from 'vitest';
import {
  DESCRIPTION_BUDGET,
  formatOptionalWorkflowsNote,
  getOnboardingCommands,
} from '../../src/core/onboarding-commands.js';
import { ALL_WORKFLOWS, CORE_WORKFLOWS } from '../../src/core/profiles.js';
import { RETIRED_WORKFLOWS } from '../../src/core/fork/retired-workflows.js';

describe('getOnboardingCommands', () => {
  it('omits commands the profile does not install', () => {
    const commands = getOnboardingCommands(CORE_WORKFLOWS).map((c) => c.command);

    expect(commands).toEqual(['/opsx:propose', '/opsx:specify', '/opsx:plan', '/opsx:tasks', '/opsx:apply']);
    expect(commands).not.toContain('/opsx:new');
    expect(commands).not.toContain('/opsx:continue');
  });

  it('names the skill for each hint', () => {
    const skills = getOnboardingCommands(CORE_WORKFLOWS).map((c) => c.skill);

    expect(skills).toEqual(['sa-propose', 'sa-specify', 'sa-plan', 'sa-tasks', 'sa-implement']);
  });

  it('places the specify, plan and tasks stages right after propose', () => {
    const commands = getOnboardingCommands(ALL_WORKFLOWS).map((c) => c.command);

    expect(commands).toEqual([
      '/opsx:propose',
      '/opsx:specify',
      '/opsx:plan',
      '/opsx:tasks',
      '/opsx:apply',
    ]);
  });

  it('describes the specify, plan and tasks stages', () => {
    const byWorkflow = new Map(
      getOnboardingCommands(['specify', 'plan', 'tasks']).map((c) => [c.workflow, c.description])
    );

    expect(byWorkflow.get('specify')).toBe('Specify a change');
    expect(byWorkflow.get('plan')).toBe('Design a change');
    expect(byWorkflow.get('tasks')).toBe('Write the tasks');
  });

  it('shows only the stages a custom profile installs', () => {
    const commands = getOnboardingCommands(['specify', 'plan', 'apply']).map((c) => c.command);

    expect(commands).toEqual(['/opsx:specify', '/opsx:plan', '/opsx:apply']);
  });

  it('never hints at a retired workflow', () => {
    expect(getOnboardingCommands(RETIRED_WORKFLOWS)).toEqual([]);
  });

  it('returns lifecycle order regardless of the order workflows are given', () => {
    const commands = getOnboardingCommands(['apply', 'plan', 'propose']).map((c) => c.command);

    expect(commands).toEqual(['/opsx:propose', '/opsx:plan', '/opsx:apply']);
  });

  it('returns nothing when no onboarding workflow is installed', () => {
    expect(getOnboardingCommands(['archive', 'sync'])).toEqual([]);
    expect(getOnboardingCommands([])).toEqual([]);
  });

  it('keeps descriptions within the welcome screen width budget', () => {
    // A longer description wraps the welcome screen at 60 columns, which desyncs
    // its animation. See the width test in test/ui/welcome-screen.test.ts.
    for (const { command, description } of getOnboardingCommands(ALL_WORKFLOWS)) {
      expect(description.length, `${command} description is too long`).toBeLessThanOrEqual(
        DESCRIPTION_BUDGET
      );
    }
  });
});

describe('formatOptionalWorkflowsNote', () => {
  it('says nothing for the core profile, which has every workflow', () => {
    expect(formatOptionalWorkflowsNote(CORE_WORKFLOWS)).toBeNull();
  });

  it('names every workflow a custom profile leaves out', () => {
    const note = formatOptionalWorkflowsNote(['propose', 'explore', 'apply', 'sync', 'archive']);

    expect(note?.[0]).toBe(
      'Note: 5 more workflows are available (specify, plan, tasks, update, verify).'
    );
    expect(note?.[1]).toBe(
      'Add them with `specagile config profile`.'
    );
  });

  it('lists the missing workflows in declaration order, not the order given', () => {
    const installed = ALL_WORKFLOWS.filter(
      (workflow) => workflow !== 'plan' && workflow !== 'verify'
    );

    const note = formatOptionalWorkflowsNote([...installed].reverse());

    expect(note?.[0]).toBe('Note: 2 more workflows are available (plan, verify).');
  });

  it('reads as a singular sentence when exactly one workflow is missing', () => {
    const note = formatOptionalWorkflowsNote(
      ALL_WORKFLOWS.filter((workflow) => workflow !== 'verify')
    );

    expect(note?.[0]).toBe('Note: 1 more workflow is available (verify).');
    expect(note?.[1]).toBe(
      'Add it with `specagile config profile`.'
    );
  });

  it('returns null when every workflow is installed', () => {
    expect(formatOptionalWorkflowsNote(ALL_WORKFLOWS)).toBeNull();
  });

  it('ignores workflow names that are not part of the system', () => {
    expect(formatOptionalWorkflowsNote([...ALL_WORKFLOWS, 'not-a-workflow'])).toBeNull();
  });
});

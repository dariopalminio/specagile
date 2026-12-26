import { describe, it, expect } from 'vitest';

import { RETIRED_WORKFLOWS } from '../../src/core/fork/retired-workflows.js';
import {
  CORE_WORKFLOWS,
  ALL_WORKFLOWS,
  getProfileWorkflows,
  withRouter,
} from '../../src/core/profiles.js';

describe('profiles', () => {
  describe('CORE_WORKFLOWS', () => {
    it('should contain the default core workflows', () => {
      expect(CORE_WORKFLOWS).toEqual([
        'propose', 'explore', 'specify', 'plan', 'tasks', 'apply', 'verify', 'update', 'sync', 'archive',
      ]);
    });

    it('should include the specify, plan and tasks stages next to the one-step propose', () => {
      expect(CORE_WORKFLOWS).toHaveLength(10);
      expect(CORE_WORKFLOWS).toContain('propose');
      expect(CORE_WORKFLOWS).toContain('specify');
      expect(CORE_WORKFLOWS).toContain('plan');
      expect(CORE_WORKFLOWS).toContain('tasks');
      expect(CORE_WORKFLOWS.indexOf('tasks')).toBe(CORE_WORKFLOWS.indexOf('plan') + 1);
    });

    it('should include verify (sa-audit) right after apply, in the order of the long flow', () => {
      expect(CORE_WORKFLOWS.indexOf('verify')).toBe(CORE_WORKFLOWS.indexOf('apply') + 1);
    });

    it('should be a subset of ALL_WORKFLOWS', () => {
      for (const workflow of CORE_WORKFLOWS) {
        expect(ALL_WORKFLOWS).toContain(workflow);
      }
    });
  });

  describe('ALL_WORKFLOWS', () => {
    it('should contain expected workflow IDs', () => {
      const expected = [
        'propose', 'explore', 'specify', 'plan', 'tasks', 'apply', 'update',
        'sync', 'archive', 'verify',
      ];
      expect([...ALL_WORKFLOWS]).toEqual(expected);
    });

    // SpecAgile: the core set is every workflow the fork offers.
    it('should offer exactly the core workflows', () => {
      expect([...ALL_WORKFLOWS].sort()).toEqual([...CORE_WORKFLOWS].sort());
    });
  });

  describe('getProfileWorkflows', () => {
    it('should return core workflows for core profile', () => {
      const result = getProfileWorkflows('core');
      expect(result).toEqual(CORE_WORKFLOWS);
    });

    it('should return core workflows for core profile even if customWorkflows provided', () => {
      const result = getProfileWorkflows('core', ['explore', 'apply']);
      expect(result).toEqual(CORE_WORKFLOWS);
    });

    it('should return custom workflows for custom profile', () => {
      const customWorkflows = ['explore', 'specify', 'apply', 'verify'];
      const result = getProfileWorkflows('custom', customWorkflows);
      expect(result).toEqual(customWorkflows);
    });

    it('should include sync when a custom profile selects archive', () => {
      const result = getProfileWorkflows('custom', ['propose', 'explore', 'apply', 'archive']);
      expect(result).toEqual(['propose', 'explore', 'apply', 'sync', 'archive']);
    });

    it('should not add sync for the retired bulk archive', () => {
      expect(getProfileWorkflows('custom', ['explore', 'bulk-archive'])).toEqual(['explore']);
      expect(getProfileWorkflows('custom', ['explore', 'bulk-archive', 'archive'])).toEqual(['explore', 'sync', 'archive']);
    });

    it('should not duplicate or reorder an existing sync dependency', () => {
      const workflows = ['sync', 'archive', 'verify'];
      const result = getProfileWorkflows('custom', workflows);

      expect(result).toEqual(workflows);
      expect(result).toBe(workflows);
    });

    it('should not mutate the custom workflow selection when adding sync', () => {
      const workflows = ['archive', 'verify'];
      const result = getProfileWorkflows('custom', workflows);

      expect(result).toEqual(['sync', 'archive', 'verify']);
      expect(workflows).toEqual(['archive', 'verify']);
    });

    it('should return empty array for custom profile with no customWorkflows', () => {
      const result = getProfileWorkflows('custom');
      expect(result).toEqual([]);
    });

    it('should return empty array for custom profile with empty customWorkflows', () => {
      const result = getProfileWorkflows('custom', []);
      expect(result).toEqual([]);
    });

    // SpecAgile: a stored profile can still have the workflows the fork retired.
    it('should leave the retired workflows out of a custom profile, and the stored list as it was', () => {
      const workflows = ['explore', 'new', 'apply', 'onboard', 'archive', 'ff'];
      const stored = [...workflows];

      expect(getProfileWorkflows('custom', workflows)).toEqual(['explore', 'apply', 'sync', 'archive']);
      expect(workflows).toEqual(stored);
    });

    it.each([
      ['one', ['new']],
      ['two', ['new', 'continue']],
      ['all', [...RETIRED_WORKFLOWS]],
    ])('should use the core workflows for a custom profile with only retired ones (%s)', (_label, workflows) => {
      const stored = [...workflows];

      expect(getProfileWorkflows('custom', workflows)).toEqual(CORE_WORKFLOWS);
      expect(workflows).toEqual(stored);
    });
  });

  describe('withRouter', () => {
    it('adds the router to any profile that has a workflow', () => {
      expect(withRouter(CORE_WORKFLOWS)).toEqual([...CORE_WORKFLOWS, 'router']);
      expect(withRouter(['apply'])).toEqual(['apply', 'router']);
    });

    it('adds nothing to a profile with no workflows', () => {
      expect(withRouter([])).toEqual([]);
    });

    it('keeps the router out of the workflows a profile can pick', () => {
      expect(ALL_WORKFLOWS).not.toContain('router');
      expect(CORE_WORKFLOWS).not.toContain('router');
    });
  });
});

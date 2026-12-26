import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { getConfigFile, getSpecsDir, getToolDir } from '../helpers/layout.js';

describe('spec command', () => {
  const projectRoot = process.cwd();
  const testDir = path.join(projectRoot, 'test-spec-command-tmp');
  const specsDir = getSpecsDir(testDir);
  const openspecBin = path.join(projectRoot, 'bin', 'specagile.js');
  
  
  beforeEach(async () => {
    await fs.mkdir(getToolDir(testDir), { recursive: true });
    await fs.mkdir(specsDir, { recursive: true });
    
    // Create test spec files
    const testSpec = `## Purpose
This is a test specification for the authentication system.

## Requirements

### Requirement: User Authentication
The system SHALL provide secure user authentication

#### Scenario: Successful login
- **GIVEN** a user with valid credentials
- **WHEN** they submit the login form  
- **THEN** they are authenticated

### Requirement: Password Reset
The system SHALL allow users to reset their password

#### Scenario: Reset via email
- **GIVEN** a user with a registered email
- **WHEN** they request a password reset
- **THEN** they receive a reset link`;

    await fs.mkdir(getToolDir(testDir), { recursive: true });
    await fs.mkdir(path.join(specsDir, 'auth'), { recursive: true });
    await fs.writeFile(path.join(specsDir, 'auth', 'spec.md'), testSpec);
    
    const testSpec2 = `## Purpose
This specification defines the payment processing system.

## Requirements

### Requirement: Process Payments
The system SHALL process credit card payments securely`;

    await fs.mkdir(getToolDir(testDir), { recursive: true });
    await fs.mkdir(path.join(specsDir, 'payment'), { recursive: true });
    await fs.writeFile(path.join(specsDir, 'payment', 'spec.md'), testSpec2);
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  describe('show --type spec', () => {
    it('should display spec in text format', async () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec'], {
          encoding: 'utf-8'
        });
        
        // Raw passthrough should match spec.md content
        const raw = await fs.readFile(path.join(specsDir, 'auth', 'spec.md'), 'utf-8');
        expect(output.trim()).toBe(raw.trim());
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should output spec as JSON with --json flag', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.id).toBe('auth');
        expect(json.title).toBe('auth');
        expect(json.overview).toContain('test specification');
        expect(json.requirements).toHaveLength(2);
        expect(json.metadata.format).toBe('openspec');
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('names each requirement and scenario in show --json', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const json = JSON.parse(execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json'], {
          encoding: 'utf-8'
        }));
        expect(json.requirements.map((r: any) => r.name)).toEqual(['User Authentication', 'Password Reset']);
        expect(json.requirements[0].scenarios[0].name).toBe('Successful login');

        const one = JSON.parse(execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json', '-r', '2'], {
          encoding: 'utf-8'
        }));
        expect(one.requirements[0].name).toBe('Password Reset');

        const bare = JSON.parse(execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json', '--no-scenarios'], {
          encoding: 'utf-8'
        }));
        expect(bare.requirements[1].name).toBe('Password Reset');
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should filter to show only requirements with --requirements flag (JSON only)', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json', '--requirements'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.requirements).toHaveLength(2);
        // Scenarios should be excluded when --requirements is used
        expect(json.requirements.every((r: any) => Array.isArray(r.scenarios) && r.scenarios.length === 0)).toBe(true);
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should exclude scenarios with --no-scenarios flag (JSON only)', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json', '--no-scenarios'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.requirements).toHaveLength(2);
        expect(json.requirements.every((r: any) => Array.isArray(r.scenarios) && r.scenarios.length === 0)).toBe(true);
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should show specific requirement with -r flag (JSON only)', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json', '-r', '1'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.requirements).toHaveLength(1);
        expect(json.requirements[0].text).toContain('The system SHALL provide secure user authentication');
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should return JSON with filtered requirements', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'show', 'auth', '--type', 'spec', '--json', '--no-scenarios'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.requirements).toHaveLength(2);
        expect(json.requirements[0].scenarios).toHaveLength(0);
      } finally {
        process.chdir(originalCwd);
      }
    });
  });

  describe('list --specs', () => {
    it('should list all available specs with their requirement counts', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'list', '--specs'], {
          encoding: 'utf-8'
        });
        
        expect(output).toMatch(/auth\s+requirements 2/);
        expect(output).toMatch(/payment\s+requirements 1/);
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should output spec list as JSON with --json flag', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'list', '--specs', '--json'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.specs).toEqual([
          { id: 'auth', requirementCount: 2 },
          { id: 'payment', requirementCount: 1 },
        ]);
      } finally {
        process.chdir(originalCwd);
      }
    });
  });

  describe('validate --type spec', () => {
    it('should validate a valid spec', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'validate', 'auth', '--type', 'spec'], {
          encoding: 'utf-8'
        });
        
        expect(output).toContain("Specification 'auth' is valid");
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should output validation report as JSON with --json flag', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'validate', 'auth', '--type', 'spec', '--json'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.items).toHaveLength(1);
        expect(json.items[0]).toMatchObject({ id: 'auth', type: 'spec', valid: true });
        expect(Array.isArray(json.items[0].issues)).toBe(true);
        expect(json.summary.totals).toEqual({ items: 1, passed: 1, failed: 0 });
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should validate with strict mode', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'validate', 'auth', '--type', 'spec', '--strict', '--json'], {
          encoding: 'utf-8'
        });
        
        const json = JSON.parse(output);
        expect(json.items[0].valid).toBeDefined();
        // In strict mode, warnings also affect validity
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should detect invalid spec structure', async () => {
      const invalidSpec = `## Purpose

## Requirements
This section has no actual requirements`;

      await fs.mkdir(getToolDir(testDir), { recursive: true });
      await fs.mkdir(path.join(specsDir, 'invalid'), { recursive: true });
      await fs.writeFile(path.join(specsDir, 'invalid', 'spec.md'), invalidSpec);

      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        
        // This should exit with non-zero code
        let exitCode = 0;
        try {
          execFileSync('node', [openspecBin, 'validate', 'invalid', '--type', 'spec'], {
            encoding: 'utf-8'
          });
        } catch (error: any) {
          exitCode = error.status;
        }
        
        expect(exitCode).not.toBe(0);
      } finally {
        process.chdir(originalCwd);
      }
    });
  });

  describe('error handling', () => {
    it('should handle non-existent spec gracefully', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        
        let error: any;
        try {
          execFileSync('node', [openspecBin, 'show', 'nonexistent', '--type', 'spec'], {
            encoding: 'utf-8'
          });
        } catch (e) {
          error = e;
        }
        
        expect(error).toBeDefined();
        expect(error.status).not.toBe(0);
        expect(error.stderr.toString()).toContain('not found');
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should handle missing specs directory gracefully', async () => {
      await fs.rm(specsDir, { recursive: true, force: true });
      // Its config keeps it a project without specs/.
      await fs.writeFile(getConfigFile(testDir), 'schema: spec-driven\n');
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, 'list', '--specs'], { encoding: 'utf-8' });
        expect(output.trim()).toBe('No specs found.');
      } finally {
        process.chdir(originalCwd);
      }
    });

    it('should honor --no-color (no ANSI escapes)', () => {
      const originalCwd = process.cwd();
      try {
        process.chdir(testDir);
        const output = execFileSync('node', [openspecBin, '--no-color', 'list', '--specs'], { encoding: 'utf-8' });
        // Basic ANSI escape pattern
        const hasAnsi = /\u001b\[[0-9;]*m/.test(output);
        expect(hasAnsi).toBe(false);
      } finally {
        process.chdir(originalCwd);
      }
    });
  });
});
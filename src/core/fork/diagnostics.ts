/**
 * The error and diagnostic shapes the CLI reports, in text and in JSON.
 *
 * Moved here from upstream's `src/core/store/errors.ts`, which the fork
 * removed. The names are upstream's and no longer have anything to do with
 * stores: they stay so that each shared file differs from upstream only in its
 * import line. See "No stores" in `FORK.md`.
 */

export type StoreDiagnosticSeverity = 'error' | 'warning' | 'info';

export interface StoreDiagnostic {
  severity: StoreDiagnosticSeverity;
  code: string;
  message: string;
  target?: string;
  fix?: string;
}

export class StoreError extends Error {
  readonly diagnostic: StoreDiagnostic;

  constructor(
    message: string,
    code: string,
    options: { target?: string; fix?: string } = {}
  ) {
    super(message);
    this.name = 'StoreError';
    this.diagnostic = {
      severity: 'error',
      code,
      message,
      ...options,
    };
  }
}

export function makeStoreDiagnostic(
  severity: StoreDiagnosticSeverity,
  code: string,
  message: string,
  options: { target?: string; fix?: string } = {}
): StoreDiagnostic {
  return {
    severity,
    code,
    message,
    ...options,
  };
}

/**
 * Typed fail-closed error hierarchy for sovereign-tax-research.
 */

/** Stable machine-readable error codes for sovereign-tax-research. */
export type TaxResearchErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'RBAC_DENIED'
  | 'STATE_CONFLICT'
  | 'FS_SECURITY'
  | 'STORAGE_CORRUPT'
  | 'IMPORT_FAILED'
  | 'VERIFICATION_FAILED';

/** Structured domain error carrying a stable machine-readable code. */
export class TaxResearchError extends Error {
  readonly code: TaxResearchErrorCode;

  constructor(code: TaxResearchErrorCode, message: string) {
    super(message);
    this.name = 'TaxResearchError';
    this.code = code;
  }
}

/** Throw a typed TaxResearchError. */
export function fail(code: TaxResearchErrorCode, message: string): never {
  throw new TaxResearchError(code, message);
}

/** Fail-closed CLI contract error (unknown flags, missing values, trailing args). */
export class CliUsageError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'CliUsageError';
  }
}

/** Throw a CliUsageError. */
export function failUsage(message: string): never {
  throw new CliUsageError(message);
}

/** True when `err` is a CLI usage error. */
export function isCliUsageError(err: unknown): err is CliUsageError {
  return err instanceof CliUsageError;
}

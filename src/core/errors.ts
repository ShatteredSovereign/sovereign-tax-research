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

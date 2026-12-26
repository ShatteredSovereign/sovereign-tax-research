/**
 * Deterministic citation verifier types.
 */

/** Verification status of a single citation extracted from a memo. */
export type CitationStatus = 'verified' | 'stale_tax_year' | 'unverified';

/** Raw citation match extracted from memo text. */
export interface ExtractedCitation {
  readonly raw: string;
  readonly normalized: string;
  readonly index: number;
}

/** Per-citation verification finding. */
export interface CitationFinding {
  readonly raw: string;
  readonly normalized: string;
  readonly status: CitationStatus;
  readonly authorityId: string | null;
  readonly authoritySha256: string | null;
  readonly authorityTitle: string | null;
  readonly availableYears: readonly number[];
  readonly message: string;
}

/** Fail-closed memo verification report. */
export interface MemoVerificationResult {
  readonly verified: boolean;
  readonly taxYear: number;
  readonly totalCitations: number;
  readonly verifiedCount: number;
  readonly staleCount: number;
  readonly unverifiedCount: number;
  readonly reason: 'ALL_VERIFIED' | 'NO_CITATIONS_FOUND' | 'UNVERIFIED_OR_STALE_CITATIONS';
  readonly findings: readonly CitationFinding[];
}

/**
 * Deterministic citation verifier types.
 */
import type { CitatorStatus } from '../corpus/types.ts';

/** Verification status of a single citation extracted from a memo. */
export type CitationStatus =
  | 'verified'
  | 'stale_tax_year'
  | 'unverified'
  | 'superseded'
  | 'obsoleted'
  | 'citator_flagged';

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
  readonly citatorStatus: CitatorStatus | null;
  readonly supersededBy: string | null;
  readonly citatorNotes: string | null;
  readonly snapshotWarning: string | null;
  readonly label: string | null;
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
  readonly citatorFailCount: number;
  readonly warningCount: number;
  readonly reason: 'ALL_VERIFIED' | 'NO_CITATIONS_FOUND' | 'UNVERIFIED_OR_STALE_CITATIONS';
  readonly findings: readonly CitationFinding[];
}

/**
 * Primary-authority corpus types for sovereign-tax-research.
 */

/** Supported public-domain primary-authority document kinds. */
export type AuthorityKind =
  | 'irc_section'
  | 'treasury_reg'
  | 'irs_pub'
  | 'rev_rul'
  | 'rev_proc'
  | 'tax_court'
  | 'state_statute'
  | 'state_bulletin';

/** Allowed AuthorityKind values for runtime validation (FM-026). */
export const AUTHORITY_KINDS: ReadonlySet<AuthorityKind> = new Set([
  'irc_section',
  'treasury_reg',
  'irs_pub',
  'rev_rul',
  'rev_proc',
  'tax_court',
  'state_statute',
  'state_bulletin',
]);

/** Input payload for adding or importing a primary-authority record. */
export interface AuthorityInput {
  readonly id?: string;
  readonly kind: AuthorityKind;
  readonly citation: string;
  readonly jurisdiction: string;
  readonly taxYear: number;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly title: string;
  readonly body: string;
  readonly crossLinks?: readonly string[];
  readonly formLines?: readonly string[];
}

/** Stored, hash-verified primary-authority record. */
export interface AuthorityRecord {
  readonly id: string;
  readonly kind: AuthorityKind;
  readonly citation: string;
  readonly normalizedCitation: string;
  readonly jurisdiction: string;
  readonly taxYear: number;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly sha256: string;
  readonly title: string;
  readonly body: string;
  readonly crossLinks: readonly string[];
  readonly formLines: readonly string[];
}

/** Search filter options for BM25 corpus queries. */
export interface CorpusSearchOptions {
  readonly taxYear?: number;
  readonly jurisdiction?: string;
  readonly kind?: AuthorityKind;
  readonly limit?: number;
}

/** Ranked BM25 + citation-normalized search hit. */
export interface CorpusSearchResult {
  readonly authority: AuthorityRecord;
  readonly score: number;
  readonly exactCitationMatch: boolean;
  readonly matchedTerms: readonly string[];
}

/** Summary returned by offline JSON/XML corpus pack import. */
export interface CorpusImportReport {
  readonly imported: number;
  readonly updated: number;
  readonly totalAuthorities: number;
  readonly format: 'json' | 'xml';
}

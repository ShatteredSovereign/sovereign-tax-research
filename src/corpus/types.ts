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
  | 'irs_notice'
  | 'plr'
  | 'cca'
  | 'tam'
  | 'circular_230'
  | 'tax_court'
  | 'court_opinion'
  | 'federal_appellate'
  | 'supreme_court'
  | 'gaap_asc'
  | 'aicpa_standard'
  | 'gasb_standard'
  | 'state_statute'
  | 'state_bulletin';

/** Allowed AuthorityKind values for runtime validation (FM-026). */
export const AUTHORITY_KINDS: ReadonlySet<AuthorityKind> = new Set([
  'irc_section',
  'treasury_reg',
  'irs_pub',
  'rev_rul',
  'rev_proc',
  'irs_notice',
  'plr',
  'cca',
  'tam',
  'circular_230',
  'tax_court',
  'court_opinion',
  'federal_appellate',
  'supreme_court',
  'gaap_asc',
  'aicpa_standard',
  'gasb_standard',
  'state_statute',
  'state_bulletin',
]);

/** Citator status for a corpus record. CPA REVIEW ITEM for any non-good-law flag. */
export type CitatorStatus =
  | 'good_law'
  | 'modified'
  | 'superseded'
  | 'obsoleted'
  | 'sunset_scheduled';

/** Allowed citator statuses (FM-026). */
export const CITATOR_STATUSES: ReadonlySet<CitatorStatus> = new Set([
  'good_law',
  'modified',
  'superseded',
  'obsoleted',
  'sunset_scheduled',
]);

/** Distinguishes bundled reference summaries from official imported statutory text. */
export type ContentKind = 'reference_summary' | 'official_text' | 'metadata_only';

/** Allowed content-kind values (FM-026). */
export const CONTENT_KINDS: ReadonlySet<ContentKind> = new Set([
  'reference_summary',
  'official_text',
  'metadata_only',
]);

/** How an authority applies across tax years. */
export type TemporalScope = 'standing' | 'tax_year' | 'range';

/** Allowed temporal-scope values (FM-026). */
export const TEMPORAL_SCOPES: ReadonlySet<TemporalScope> = new Set(['standing', 'tax_year', 'range']);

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
  readonly verifiedSubsections?: readonly string[];
  readonly citatorStatus?: CitatorStatus;
  readonly supersededBy?: string | null;
  readonly citatorNotes?: string | null;
  readonly contentKind?: ContentKind;
  readonly cpaReviewRequired?: boolean;
  readonly temporalScope?: TemporalScope;
  readonly effectiveFromTaxYear?: number | null;
  readonly effectiveToTaxYear?: number | null;
  readonly snapshotDate?: string | null;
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
  readonly verifiedSubsections: readonly string[];
  readonly citatorStatus: CitatorStatus;
  readonly supersededBy: string | null;
  readonly citatorNotes: string | null;
  readonly contentKind: ContentKind;
  readonly cpaReviewRequired: boolean;
  readonly temporalScope: TemporalScope;
  readonly effectiveFromTaxYear: number | null;
  readonly effectiveToTaxYear: number | null;
  readonly snapshotDate: string | null;
  readonly bindingClass: AuthorityBindingClass;
  readonly bindingLabel: string | null;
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
  readonly excerpt: string;
  readonly highlights: readonly string[];
}

/** Per-record import failure; never silently dropped. */
export interface CorpusImportFailure {
  readonly index: number;
  readonly reason: string;
}

/** Summary returned by offline JSON/XML/NDJSON corpus pack import. */
export interface CorpusImportReport {
  readonly imported: number;
  readonly updated: number;
  readonly failed: number;
  readonly truncated: boolean;
  readonly totalAuthorities: number;
  readonly format: 'json' | 'xml' | 'ndjson';
  readonly failures: readonly CorpusImportFailure[];
}

/** Configurable, finite-guarded importer safety bounds (FM-029). */
export interface ImportLimits {
  readonly maxRecords: number;
  readonly maxFileBytes: number;
  readonly maxBodyLen: number;
  readonly maxLineBytes: number;
}

const FAIL_CLOSED_CITATOR: ReadonlySet<CitatorStatus> = new Set(['superseded', 'obsoleted']);
const WARNING_CITATOR: ReadonlySet<CitatorStatus> = new Set(['modified', 'sunset_scheduled']);

/** Default missing citator metadata to good_law for backward-compatible packs. */
export function defaultCitatorStatus(value: CitatorStatus | undefined): CitatorStatus {
  return value ?? 'good_law';
}

/** True when a cited authority must fail closed rather than verify as current. */
export function isFailClosedCitator(status: CitatorStatus): boolean {
  return status === 'superseded' || status === 'obsoleted' || FAIL_CLOSED_CITATOR.has(status);
}

/** True when a cited authority is still locatable but must be flagged. */
export function isCitatorWarning(status: CitatorStatus): boolean {
  return status === 'modified' || status === 'sunset_scheduled' || WARNING_CITATOR.has(status);
}

/** Validate a citator status string against the allowed set. */
export function isCitatorStatus(value: string): value is CitatorStatus {
  return CITATOR_STATUSES.has(value as CitatorStatus);
}

/** Whether a cited authority is binding law or non-binding guidance. */
export type AuthorityBindingClass = 'binding' | 'binding_in_circuit' | 'non_binding';

/** Display label for IRS Publications. */
export const IRS_PUB_NON_BINDING_LABEL = 'Non-binding administrative guidance';

/** Display label for IRC sections and Treasury Regulations. */
export const BINDING_AUTHORITY_LABEL = 'Binding primary authority';

/** Display label for Supreme Court opinions. */
export const BINDING_NATIONWIDE_LABEL = 'Binding nationwide';

/** Display label for Federal Circuit / appellate opinions. */
export const BINDING_IN_CIRCUIT_LABEL = 'Binding in circuit';

/** Display label for proposed Treasury Regulations (Spec B §4.3). */
export const PROPOSED_REG_LABEL = 'Proposed regulation; not final.';

const BINDING_KINDS: ReadonlySet<AuthorityKind> = new Set([
  'irc_section', 'treasury_reg', 'state_statute', 'supreme_court',
]);

function citationOf(rec: { readonly citation?: string; readonly normalizedCitation?: string }): string {
  return rec.normalizedCitation ?? rec.citation ?? '';
}

/** True when a citation is a proposed, non-final Treasury Regulation. */
export function isProposedTreasuryReg(citation: string): boolean {
  return /^Prop\. Treas\. Reg\./i.test(citation.trim());
}

/** Classify an authority kind as binding law or non-binding guidance. */
export function authorityBindingClass(kind: AuthorityKind, citation = ''): AuthorityBindingClass {
  if (kind === 'treasury_reg' && isProposedTreasuryReg(citation)) return 'non_binding';
  if (kind === 'federal_appellate') return 'binding_in_circuit';
  return BINDING_KINDS.has(kind) ? 'binding' : 'non_binding';
}

function treasuryBindingLabel(citation: string): string {
  return isProposedTreasuryReg(citation) ? PROPOSED_REG_LABEL : BINDING_AUTHORITY_LABEL;
}

function courtBindingLabel(kind: AuthorityKind): string | null {
  if (kind === 'supreme_court') return BINDING_NATIONWIDE_LABEL;
  if (kind === 'federal_appellate') return BINDING_IN_CIRCUIT_LABEL;
  return null;
}

/** Human-readable binding label for statutes, regulations, courts, and IRS Publications. */
export function authorityBindingLabel(kind: AuthorityKind, citation = ''): string | null {
  if (kind === 'irs_pub') return IRS_PUB_NON_BINDING_LABEL;
  if (kind === 'irc_section') return BINDING_AUTHORITY_LABEL;
  if (kind === 'treasury_reg') return treasuryBindingLabel(citation);
  return courtBindingLabel(kind);
}

/** Attach derived binding metadata without changing the stored content hash. */
export function withBindingMetadata<T extends {
  readonly kind: AuthorityKind;
  readonly citation?: string;
  readonly normalizedCitation?: string;
}>(
  rec: T,
): T & { readonly bindingClass: AuthorityBindingClass; readonly bindingLabel: string | null } {
  const citation = citationOf(rec);
  return {
    ...rec,
    bindingClass: authorityBindingClass(rec.kind, citation),
    bindingLabel: authorityBindingLabel(rec.kind, citation),
  };
}

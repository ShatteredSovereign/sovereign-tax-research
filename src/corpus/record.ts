/**
 * Normalize and validate an AuthorityInput into a hash-verified AuthorityRecord.
 */
import {
  assertInSet,
  assertIsoDate,
  assertNonEmptyText,
  assertTaxYear,
  sanitizeUnicode,
  sha256Hex,
} from '../core/index.ts';
import { defaultCitatorStatus, TEMPORAL_SCOPES, withBindingMetadata } from './types.ts';
import { legacyScope } from './temporal.ts';
import { assertJurisdiction } from './jurisdictions.ts';
import { DEFAULT_IMPORT_LIMITS } from './limits.ts';
import { normalizeCitation, normalizeFormLine } from './normalize.ts';
import {
  AUTHORITY_KINDS,
  CITATOR_STATUSES,
  CONTENT_KINDS,
  type AuthorityInput,
  type AuthorityRecord,
} from './types.ts';

const MAX_CITATION_LEN = 240;
const MAX_TITLE_LEN = 400;
const MAX_NOTE_LEN = 800;

function optionalNote(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = sanitizeUnicode(value).trim();
  return trimmed.length === 0 ? null : assertNonEmptyText(trimmed, 'citatorNotes', MAX_NOTE_LEN);
}

function optionalCite(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = sanitizeUnicode(value).trim();
  return trimmed.length === 0 ? null : normalizeCitation(assertNonEmptyText(trimmed, 'supersededBy', MAX_CITATION_LEN));
}

function recordExtras(input: AuthorityInput): {
  citatorStatus: AuthorityRecord['citatorStatus'];
  contentKind: AuthorityRecord['contentKind'];
  supersededBy: string | null;
  citatorNotes: string | null;
  crossLinks: string[];
  formLines: string[];
  verifiedSubsections: string[];
  id: string | undefined;
  cpaReviewRequired: boolean;
} {
  const contentKind = assertInSet(input.contentKind ?? 'reference_summary', CONTENT_KINDS, 'content kind');
  const id = input.id !== undefined && input.id.trim().length > 0 ? sanitizeUnicode(input.id).trim() : undefined;
  return {
    citatorStatus: assertInSet(defaultCitatorStatus(input.citatorStatus), CITATOR_STATUSES, 'citator status'),
    contentKind,
    supersededBy: optionalCite(input.supersededBy),
    citatorNotes: optionalNote(input.citatorNotes),
    crossLinks: (input.crossLinks ?? []).map((c) => normalizeCitation(c)).filter((c) => c.length > 0),
    formLines: (input.formLines ?? []).map((f) => normalizeFormLine(f)).filter((f) => f.length > 0),
    verifiedSubsections: (input.verifiedSubsections ?? []).map((c) => normalizeCitation(c)).filter((c) => c.length > 0),
    id,
    cpaReviewRequired: input.cpaReviewRequired ?? contentKind !== 'official_text',
  };
}

function makeDeterministicId(jurisdiction: string, normalizedCitation: string, taxYear: number): string {
  const slug = normalizedCitation.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${jurisdiction.toLowerCase()}-${slug}-${taxYear}`;
}

/** Build a stored authority record, applying citator and content-kind defaults. */
export function buildAuthorityRecord(
  input: AuthorityInput,
  maxBodyLen = DEFAULT_IMPORT_LIMITS.maxBodyLen,
): AuthorityRecord {
  const kind = assertInSet(input.kind, AUTHORITY_KINDS, 'authority kind');
  const citation = assertNonEmptyText(input.citation, 'citation', MAX_CITATION_LEN);
  const normalizedCitation = normalizeCitation(citation);
  const jurisdiction = assertJurisdiction(input.jurisdiction);
  const taxYear = assertTaxYear(input.taxYear, 'taxYear');
  const effectiveFrom = assertIsoDate(input.effectiveFrom, 'effectiveFrom');
  const effectiveTo = input.effectiveTo === null ? null : assertIsoDate(input.effectiveTo, 'effectiveTo');
  const title = assertNonEmptyText(input.title, 'title', MAX_TITLE_LEN);
  const body = assertNonEmptyText(input.body, 'body', maxBodyLen);
  const extras = recordExtras(input);
  const citatorStatus = extras.citatorStatus;
  const contentKind = extras.contentKind;
  const supersededBy = extras.supersededBy;
  const citatorNotes = extras.citatorNotes;
  const crossLinks = extras.crossLinks;
  const formLines = extras.formLines;
  const verifiedSubsections = extras.verifiedSubsections;
  const id = extras.id ?? makeDeterministicId(jurisdiction, normalizedCitation, taxYear);
  const cpaReviewRequired = extras.cpaReviewRequired;
  const temporal = temporalFields(input, { kind, normalizedCitation, effectiveTo, taxYear });
  const sha256 = sha256Hex(
    `${kind}|${normalizedCitation}|${jurisdiction}|${taxYear}|${title}|${body}|${citatorStatus}|${supersededBy ?? ''}|${contentKind}|${temporal.temporalScope}`,
  );
  return withBindingMetadata({
    id, kind, citation, normalizedCitation, jurisdiction, taxYear, effectiveFrom, effectiveTo,
    sha256, title, body, crossLinks, formLines, verifiedSubsections, citatorStatus, supersededBy, citatorNotes,
    contentKind, cpaReviewRequired, ...temporal,
  });
}

function temporalFields(
  input: AuthorityInput,
  ctx: { kind: AuthorityRecord['kind']; normalizedCitation: string; effectiveTo: string | null; taxYear: number },
): Pick<AuthorityRecord, 'temporalScope' | 'effectiveFromTaxYear' | 'effectiveToTaxYear' | 'snapshotDate'> {
  const temporalScope = input.temporalScope !== undefined
    ? assertInSet(input.temporalScope, TEMPORAL_SCOPES, 'temporal scope')
    : legacyScope({ kind: ctx.kind, normalizedCitation: ctx.normalizedCitation, effectiveTo: ctx.effectiveTo });
  const effectiveFromTaxYear = input.effectiveFromTaxYear === undefined
    ? (temporalScope === 'tax_year' ? ctx.taxYear : null)
    : input.effectiveFromTaxYear;
  const effectiveToTaxYear = input.effectiveToTaxYear === undefined
    ? (temporalScope === 'tax_year' ? ctx.taxYear : null)
    : input.effectiveToTaxYear;
  return {
    temporalScope,
    effectiveFromTaxYear,
    effectiveToTaxYear,
    snapshotDate: input.snapshotDate === undefined || input.snapshotDate === null ? null : input.snapshotDate,
  };
}

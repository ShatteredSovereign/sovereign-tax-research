/**
 * Shared JSON/XML authority-item parsers used by in-memory and streaming importers.
 */
import { fail, parseJsonSafe } from '../core/index.ts';
import { buildAuthorityRecord } from './record.ts';
import type { AuthorityInput, AuthorityRecord, CitatorStatus, ContentKind, TemporalScope } from './types.ts';

function optionalCitator(obj: Record<string, unknown>): Partial<AuthorityInput> {
  return { ...optionalCitatorCore(obj), ...optionalTemporal(obj) };
}

function optionalCitatorCore(obj: Record<string, unknown>): Partial<AuthorityInput> {
  const out: {
    citatorStatus?: CitatorStatus;
    supersededBy?: string | null;
    citatorNotes?: string | null;
    contentKind?: ContentKind;
    cpaReviewRequired?: boolean;
  } = {};
  if (typeof obj['citatorStatus'] === 'string') out.citatorStatus = obj['citatorStatus'] as CitatorStatus;
  if (obj['supersededBy'] === null || typeof obj['supersededBy'] === 'string') out.supersededBy = obj['supersededBy'];
  if (obj['citatorNotes'] === null || typeof obj['citatorNotes'] === 'string') out.citatorNotes = obj['citatorNotes'];
  if (typeof obj['contentKind'] === 'string') out.contentKind = obj['contentKind'] as ContentKind;
  if (typeof obj['cpaReviewRequired'] === 'boolean') out.cpaReviewRequired = obj['cpaReviewRequired'];
  return out;
}

function optionalYearBound(value: unknown): number | null | undefined {
  if (value === null || typeof value === 'number') return value;
  return undefined;
}

function optionalTemporal(obj: Record<string, unknown>): Partial<AuthorityInput> {
  const out: {
    temporalScope?: TemporalScope;
    effectiveFromTaxYear?: number | null;
    effectiveToTaxYear?: number | null;
    snapshotDate?: string;
  } = {};
  if (typeof obj['temporalScope'] === 'string') out.temporalScope = obj['temporalScope'] as TemporalScope;
  const from = optionalYearBound(obj['effectiveFromTaxYear']);
  const to = optionalYearBound(obj['effectiveToTaxYear']);
  if (from !== undefined) out.effectiveFromTaxYear = from;
  if (to !== undefined) out.effectiveToTaxYear = to;
  if (typeof obj['snapshotDate'] === 'string') out.snapshotDate = obj['snapshotDate'];
  return out;
}

/** Parse one JSON authority object into a hash-verified record. */
export function parseJsonAuthority(item: unknown, idx: number, maxBodyLen: number): AuthorityRecord {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    fail('IMPORT_FAILED', `Authority entry at index ${idx} must be an object`);
  }
  const obj = item as Record<string, unknown>;
  const input: AuthorityInput = {
    ...(typeof obj['id'] === 'string' ? { id: obj['id'] } : {}),
    kind: requireString(obj, 'kind', idx) as AuthorityInput['kind'],
    citation: requireString(obj, 'citation', idx),
    jurisdiction: requireString(obj, 'jurisdiction', idx),
    taxYear: requireNumber(obj, 'taxYear', idx),
    effectiveFrom: requireString(obj, 'effectiveFrom', idx),
    effectiveTo: obj['effectiveTo'] === null || obj['effectiveTo'] === undefined ? null : requireString(obj, 'effectiveTo', idx),
    title: requireString(obj, 'title', idx),
    body: requireString(obj, 'body', idx),
    crossLinks: optionalStringArray(obj['crossLinks']),
    formLines: optionalStringArray(obj['formLines']),
    verifiedSubsections: optionalStringArray(obj['verifiedSubsections']),
    ...optionalCitator(obj),
  };
  return buildAuthorityRecord(input, maxBodyLen);
}

function requireString(obj: Record<string, unknown>, key: string, idx: number): string {
  const val = obj[key];
  if (typeof val !== 'string') fail('IMPORT_FAILED', `Authority[${idx}].${key} must be a string`);
  return val;
}

function requireNumber(obj: Record<string, unknown>, key: string, idx: number): number {
  const val = obj[key];
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    fail('IMPORT_FAILED', `Authority[${idx}].${key} must be a finite number`);
  }
  return val;
}

function optionalStringArray(val: unknown): readonly string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((x): x is string => typeof x === 'string');
}

/** Parse a JSON pack payload (array or { authorities: [...] }) without applying a record cap. */
export function extractJsonAuthorities(rawJson: string): unknown[] {
  const parsed = parseJsonSafe(rawJson);
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { authorities?: unknown }).authorities)) {
    return (parsed as { authorities: unknown[] }).authorities;
  }
  fail('IMPORT_FAILED', 'JSON corpus pack must be an array or an object with an "authorities" array');
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

function readXmlTag(block: string, tag: string): string | null {
  const open = `<${tag}>`;
  const close = `</${tag}>`;
  const start = block.indexOf(open);
  if (start === -1) return null;
  const end = block.indexOf(close, start + open.length);
  if (end === -1) fail('IMPORT_FAILED', `Unclosed <${tag}> tag in XML authority`);
  return decodeXmlEntities(block.slice(start + open.length, end)).trim();
}

function splitCsvTag(raw: string | null): string[] {
  if (raw === null || raw.length === 0) return [];
  return raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
}

function xmlCitator(block: string): Partial<AuthorityInput> {
  return optionalCitator({
    citatorStatus: readXmlTag(block, 'citatorStatus') ?? undefined,
    supersededBy: emptyToNull(readXmlTag(block, 'supersededBy')),
    citatorNotes: emptyToNull(readXmlTag(block, 'citatorNotes')),
    contentKind: readXmlTag(block, 'contentKind') ?? undefined,
  });
}

function xmlTaxYear(block: string, idx: number): number {
  const yearRaw = readXmlTag(block, 'taxYear');
  const taxYear = yearRaw === null ? Number.NaN : Number(yearRaw);
  if (!Number.isSafeInteger(taxYear)) fail('IMPORT_FAILED', `XML authority[${idx}] has invalid <taxYear>`);
  return taxYear;
}

function xmlId(block: string): { id: string } | Record<string, never> {
  const idVal = readXmlTag(block, 'id');
  return idVal !== null && idVal.length > 0 ? { id: idVal } : {};
}

/** Parse one Sovereign XML <authority> inner block. */
export function parseXmlAuthorityBlock(block: string, idx: number, maxBodyLen: number): AuthorityRecord {
  const input: AuthorityInput = {
    ...xmlId(block),
    kind: (readXmlTag(block, 'kind') ?? '') as AuthorityInput['kind'],
    citation: readXmlTag(block, 'citation') ?? '',
    jurisdiction: readXmlTag(block, 'jurisdiction') ?? '',
    taxYear: xmlTaxYear(block, idx),
    effectiveFrom: readXmlTag(block, 'effectiveFrom') ?? '',
    effectiveTo: emptyToNull(readXmlTag(block, 'effectiveTo')),
    title: readXmlTag(block, 'title') ?? '',
    body: readXmlTag(block, 'body') ?? '',
    crossLinks: splitCsvTag(readXmlTag(block, 'crossLinks')),
    formLines: splitCsvTag(readXmlTag(block, 'formLines')),
    ...xmlCitator(block),
  };
  return buildAuthorityRecord(input, maxBodyLen);
}

function emptyToNull(val: string | null): string | null {
  return val !== null && val.length > 0 ? val : null;
}

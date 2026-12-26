/**
 * Convert a structured IRS Publication / state JSON bundle into Sovereign authority inputs.
 */
import { fail, parseJsonSafe } from '../../core/index.ts';
import type { AuthorityInput } from '../types.ts';

/** Parse a JSON bundle: array or { authorities: [...] } of AuthorityInput-like objects. */
export function parseAuthorityBundle(rawJson: string, taxYear: number): AuthorityInput[] {
  const parsed = parseJsonSafe(rawJson);
  const list = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { authorities?: unknown }).authorities)
      ? (parsed as { authorities: unknown[] }).authorities
      : null;
  if (list === null) fail('IMPORT_FAILED', 'Bundle must be an array or { authorities: [...] }');
  return list.map((item, idx) => bundleItem(item, idx, taxYear));
}

function bundleItem(item: unknown, idx: number, taxYear: number): AuthorityInput {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    fail('IMPORT_FAILED', `Bundle entry ${idx} must be an object`);
  }
  const obj = item as Record<string, unknown>;
  const citation = reqStr(obj, 'citation', idx);
  const body = reqStr(obj, 'body', idx);
  const title = reqStr(obj, 'title', idx);
  const kind = reqStr(obj, 'kind', idx) as AuthorityInput['kind'];
  const jurisdiction = typeof obj['jurisdiction'] === 'string' ? obj['jurisdiction'] : 'US';
  return {
    kind,
    citation,
    jurisdiction,
    taxYear: finiteYear(obj['taxYear'], taxYear),
    effectiveFrom: typeof obj['effectiveFrom'] === 'string' ? obj['effectiveFrom'] : `${taxYear}-01-01`,
    effectiveTo: typeof obj['effectiveTo'] === 'string' ? obj['effectiveTo'] : null,
    title,
    body,
    contentKind: 'official_text',
    cpaReviewRequired: true,
  };
}

function finiteYear(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function reqStr(obj: Record<string, unknown>, key: string, idx: number): string {
  const val = obj[key];
  if (typeof val !== 'string' || val.trim().length === 0) {
    fail('IMPORT_FAILED', `Bundle[${idx}].${key} must be a non-empty string`);
  }
  return val;
}

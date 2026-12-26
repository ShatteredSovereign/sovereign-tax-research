/**
 * Deterministic input validators and invisible-Unicode sanitizer (FM-012, FM-026, FM-029).
 */
import { fail } from './errors.ts';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SAFE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const DEFAULT_MAX_TEXT_LEN = 2000;
const MIN_TAX_YEAR = 1954;
const MAX_TAX_YEAR = 2100;

/**
 * Strip invisible Unicode format/control characters and bidi overrides (FM-012).
 * Preserves ordinary whitespace (space, tab, LF, CR).
 */
export function sanitizeUnicode(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (!isInvisibleOrBidi(code)) {
      out += raw[i] ?? '';
    }
  }
  return out;
}

const INVISIBLE_SINGLES: ReadonlySet<number> = new Set([0xfeff, 0x00ad, 0x034f, 0x061c]);
const INVISIBLE_RANGES: readonly (readonly [number, number])[] = [
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
];

function isInvisibleOrBidi(code: number): boolean {
  if (INVISIBLE_SINGLES.has(code)) return true;
  return INVISIBLE_RANGES.some(([lo, hi]) => code >= lo && code <= hi);
}

/** Validate a non-empty trimmed string within a maximum length. */
export function assertNonEmptyText(value: string, label: string, maxLen = DEFAULT_MAX_TEXT_LEN): string {
  const cleaned = sanitizeUnicode(value).trim();
  if (cleaned.length === 0) {
    fail('INVALID_INPUT', `${label} must not be empty`);
  }
  if (cleaned.length > maxLen) {
    fail('INVALID_INPUT', `${label} exceeds maximum length of ${maxLen}`);
  }
  return cleaned;
}

/** Validate a safe identifier (alphanumeric, dots, underscores, hyphens). */
export function assertSafeId(value: string, label: string): string {
  const trimmed = value.trim();
  if (!SAFE_ID_RE.test(trimmed)) {
    fail('INVALID_INPUT', `${label} must match [a-zA-Z0-9][a-zA-Z0-9._-]{0,63}`);
  }
  return trimmed;
}

/** Validate a real calendar date in YYYY-MM-DD format. */
export function assertIsoDate(value: string, label = 'date'): string {
  const match = ISO_DATE_RE.exec(value);
  if (match === null) {
    fail('INVALID_INPUT', `${label} must be YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  const valid =
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day;
  if (!valid) {
    fail('INVALID_INPUT', `${label} is not a valid calendar date: ${value}`);
  }
  return value;
}

/** Validate a finite integer tax year (1954..2100). */
export function assertTaxYear(value: number, label = 'taxYear'): number {
  if (!Number.isFinite(value) || !Number.isSafeInteger(value) || value < MIN_TAX_YEAR || value > MAX_TAX_YEAR) {
    fail('INVALID_INPUT', `${label} must be an integer between ${MIN_TAX_YEAR} and ${MAX_TAX_YEAR}`);
  }
  return value;
}

/** Validate a positive finite integer within an optional maximum bound (FM-029). */
export function assertPositiveInt(value: number, label: string, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value) || !Number.isSafeInteger(value) || value <= 0 || value > max) {
    fail('INVALID_INPUT', `${label} must be a positive integer <= ${max}`);
  }
  return value;
}

/** Validate that a string belongs to an allowed ReadonlySet of values (FM-026). */
export function assertInSet<T extends string>(value: string, allowed: ReadonlySet<T>, label: string): T {
  if (!allowed.has(value as T)) {
    fail('INVALID_INPUT', `Invalid ${label}: "${value}"`);
  }
  return value as T;
}

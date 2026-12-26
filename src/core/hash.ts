/**
 * Deterministic SHA-256 content hashing for primary authorities and §6694 workpapers.
 */
import { createHash } from 'node:crypto';

/** Compute lowercase hex SHA-256 of UTF-8 text. */
export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** Produce a deterministic canonical JSON string with sorted object keys. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const body = entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',');
  return `{${body}}`;
}

/** Compute SHA-256 of a canonicalized JSON value. */
export function sha256Canonical(value: unknown): string {
  return sha256Hex(canonicalJson(value));
}

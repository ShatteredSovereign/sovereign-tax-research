/**
 * Shared fail-closed readers for sovereign.entity-profile.v1 aliases and text.
 */
import { fail } from '../core/index.ts';
import { ENTITY_PROFILE_SCHEMA } from './types.ts';

const UNSAFE_TEXT = /[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u;
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

/** Narrow an unknown JSON value to a plain object. */
export function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail('INVALID_INPUT', `${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

/** Fail closed on prototype-pollution keys at any depth. */
export function rejectDangerousKeys(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) rejectDangerousKeys(item);
    return;
  }
  if (typeof value !== 'object' || value === null) return;
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) fail('INVALID_INPUT', 'entity-profile.json contains a reserved key.');
    rejectDangerousKeys((value as Record<string, unknown>)[key]);
  }
}

function missingString(key: string, required: boolean): string {
  if (required) fail('INVALID_INPUT', `entity-profile.json missing ${key}.`);
  return '';
}

/** Trim and bound a profile text field. */
export function assertSafeText(value: string, key: string, max: number, required: boolean): string {
  if (required && value.length === 0) fail('INVALID_INPUT', `entity-profile.json ${key} is required.`);
  if (value.length > max || UNSAFE_TEXT.test(value)) {
    fail('INVALID_INPUT', `entity-profile.json ${key} is invalid.`);
  }
  return value;
}

/** Read an optional or required string field. */
export function readString(value: unknown, key: string, max: number, required: boolean): string {
  const rec = asRecord(value, 'entity-profile.json');
  const raw = rec[key];
  if (raw === undefined || raw === null) return missingString(key, required);
  if (typeof raw !== 'string') fail('INVALID_INPUT', `entity-profile.json ${key} must be a string.`);
  return assertSafeText(raw.trim(), key, max, required);
}

function presentString(value: unknown, key: string, max: number): string | undefined {
  const rec = asRecord(value, 'entity-profile.json');
  if (!(key in rec) || rec[key] === undefined || rec[key] === null) return undefined;
  return readString(value, key, max, false);
}

/** Options for reading a canonical field or its alias. */
export interface AliasRead {
  readonly primary: string;
  readonly alias: string;
  readonly max: number;
  readonly required: boolean;
}

/** Read a canonical field or its alias. Conflicting values fail closed. */
export function readAliasedString(value: unknown, spec: AliasRead): string {
  const left = presentString(value, spec.primary, spec.max);
  const right = presentString(value, spec.alias, spec.max);
  if (left !== undefined && right !== undefined && left !== right) {
    fail('INVALID_INPUT', `entity-profile.json ${spec.primary} and ${spec.alias} must match.`);
  }
  const text = left ?? right ?? '';
  if (spec.required && text.length === 0) fail('INVALID_INPUT', `entity-profile.json missing ${spec.primary}.`);
  return text;
}

/** Resolve schemaVersion, accepting the `schema` read alias. */
export function readSchemaVersion(value: unknown): typeof ENTITY_PROFILE_SCHEMA {
  const rec = asRecord(value, 'entity-profile.json');
  const version = rec['schemaVersion'];
  const schema = rec['schema'];
  if (version !== undefined && schema !== undefined && version !== schema) {
    fail('INVALID_INPUT', 'entity-profile.json schema and schemaVersion must match.');
  }
  const tag = version ?? schema;
  if (tag !== ENTITY_PROFILE_SCHEMA) {
    fail('INVALID_INPUT', 'entity-profile.json schemaVersion must be sovereign.entity-profile.v1.');
  }
  return ENTITY_PROFILE_SCHEMA;
}

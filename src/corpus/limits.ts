/**
 * Finite-guarded corpus import and pack-builder safety bounds (FM-029).
 * Caps are configurable; NaN/Infinity/negative values are rejected, never coerced.
 */
import { assertPositiveInt, fail } from '../core/index.ts';
import type { ImportLimits } from './types.ts';

/** Default importer bounds sized for full Title 26 / 26 CFR packs. */
export const DEFAULT_IMPORT_LIMITS: ImportLimits = {
  maxRecords: 250_000,
  maxFileBytes: 512 * 1024 * 1024,
  maxBodyLen: 2_000_000,
  maxLineBytes: 4 * 1024 * 1024,
};

const HARD_MAX_RECORDS = 1_000_000;
const HARD_MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;
const HARD_MAX_BODY_LEN = 8_000_000;
const HARD_MAX_LINE_BYTES = 16 * 1024 * 1024;

function finiteCap(value: number | undefined, fallback: number, hardMax: number, label: string): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value)) {
    fail('INVALID_INPUT', `${label} must be a finite number`);
  }
  return assertPositiveInt(value, label, hardMax);
}

/** Merge caller overrides onto defaults after finite/positive validation. */
export function resolveImportLimits(overrides: Partial<ImportLimits> = {}): ImportLimits {
  return {
    maxRecords: finiteCap(overrides.maxRecords, DEFAULT_IMPORT_LIMITS.maxRecords, HARD_MAX_RECORDS, 'maxRecords'),
    maxFileBytes: finiteCap(overrides.maxFileBytes, DEFAULT_IMPORT_LIMITS.maxFileBytes, HARD_MAX_FILE_BYTES, 'maxFileBytes'),
    maxBodyLen: finiteCap(overrides.maxBodyLen, DEFAULT_IMPORT_LIMITS.maxBodyLen, HARD_MAX_BODY_LEN, 'maxBodyLen'),
    maxLineBytes: finiteCap(overrides.maxLineBytes, DEFAULT_IMPORT_LIMITS.maxLineBytes, HARD_MAX_LINE_BYTES, 'maxLineBytes'),
  };
}

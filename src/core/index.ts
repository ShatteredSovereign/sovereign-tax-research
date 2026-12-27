/**
 * Core utilities barrel export.
 */
export {
  CliUsageError,
  TaxResearchError,
  fail,
  failUsage,
  isCliUsageError,
  type TaxResearchErrorCode,
} from './errors.ts';
export {
  assertInsideRoot,
  ensureSafeDir,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
  writeTextAtomic,
} from './fs-atomic.ts';
export { readUtf8Chunks } from './fs-stream.ts';
export { canonicalJson, sha256Canonical, sha256Hex } from './hash.ts';
export {
  assertInSet,
  assertIsoDate,
  assertNonEmptyText,
  assertPositiveInt,
  assertSafeId,
  assertTaxYear,
  sanitizeUnicode,
} from './validate.ts';

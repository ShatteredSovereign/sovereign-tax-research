/**
 * Built-in public-domain primary-authority seed corpus for everyday CPA research.
 * Entries are multi-paragraph reference summaries covering open audit years TY2022-TY2026.
 * They are not official statutory text. CPA REVIEW ITEM.
 * FASB/AICPA/GASB entries are metadata-only citation records, not copyrighted standard text.
 */
import { fail } from '../core/index.ts';
import { SEED_TEMPLATES } from './seed-catalog.ts';
import { expandSeedTemplates } from './seed-expand.ts';
import type { AuthorityInput } from './types.ts';

const COPYRIGHTED_STANDARD_MARKERS: readonly string[] = [
  'identify the contract',
  'right-of-use asset',
];

function assertMetadataOnly(records: readonly AuthorityInput[]): void {
  for (const rec of records) {
    if (rec.contentKind !== 'metadata_only') continue;
    const body = rec.body.toLowerCase();
    if (COPYRIGHTED_STANDARD_MARKERS.some((marker) => body.includes(marker))) {
      fail('INVALID_INPUT', `Metadata-only seed ${rec.citation} must not include copyrighted standard text`);
    }
  }
}

function materializeSeed(): readonly AuthorityInput[] {
  const records = expandSeedTemplates(SEED_TEMPLATES);
  if (records.length === 0) fail('INVALID_INPUT', 'Built-in seed corpus is empty');
  assertMetadataOnly(records);
  return records;
}

/** Seed primary authorities covering federal, metadata-only standards, Louisiana, and DC. */
export const SEED_AUTHORITIES: readonly AuthorityInput[] = materializeSeed();

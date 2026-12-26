/**
 * Migrate persisted corpus.json v1 installs onto temporal-scope records.
 * Known unmodified seed hashes are replaced; user-edited records are kept.
 */
import { fail, sha256Hex } from '../core/index.ts';
import { normalizeCitation } from './normalize.ts';
import { parseJsonAuthority } from './pack-parse.ts';
import { buildAuthorityRecord } from './record.ts';
import { SEED_AUTHORITIES } from './seed.ts';
import type { AuthorityInput, AuthorityRecord } from './types.ts';

/** SHA-256 of the unmodified main-branch Cohan seed record (legacy hash formula). */
export const LEGACY_COHAN_SHA256 = 'c43993cb73cd61b2be31c4eee6eb4c8b146f6abe97dd96b7aa1c815cfa210383';

/** SHA-256 of the unmodified main-branch Rev. Proc. 2024-40 TY2026 seed record. */
export const LEGACY_REV_PROC_2024_40_SHA256 = 'dad8b7ffc1cefe2645b4bb69a9c8231f92a6e3dc3ac7160a2781e25a3ef99a9c';

const LEGACY_HASHES: ReadonlyMap<string, string> = new Map([
  ['us-tc-cohan-2026', LEGACY_COHAN_SHA256],
  ['us-rev-proc-2024-40-2026', LEGACY_REV_PROC_2024_40_SHA256],
]);

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asYear(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Fields used by the legacy main-branch hash formula. */
export interface LegacyHashInput {
  readonly kind?: unknown;
  readonly citation?: unknown;
  readonly normalizedCitation?: unknown;
  readonly jurisdiction?: unknown;
  readonly taxYear?: unknown;
  readonly title?: unknown;
  readonly body?: unknown;
}

/** Legacy main-branch hash: kind|normalizedCitation|jurisdiction|taxYear|title|body. */
export function legacyRecordSha256(item: LegacyHashInput): string {
  const citation = asString(item.citation);
  const normalized = asString(item.normalizedCitation) || normalizeCitation(citation);
  return sha256Hex(
    `${asString(item.kind)}|${normalized}|${asString(item.jurisdiction)}|${asYear(item.taxYear)}|${asString(item.title)}|${asString(item.body)}`,
  );
}

function replacementFor(id: string): AuthorityInput | null {
  if (id === 'us-tc-cohan-2026') {
    return SEED_AUTHORITIES.find((a) => a.citation === '39 F.2d 540') ?? null;
  }
  if (id === 'us-rev-proc-2024-40-2026') {
    return SEED_AUTHORITIES.find((a) => a.citation === 'Rev. Proc. 2024-40') ?? null;
  }
  return null;
}

function storedHash(item: Record<string, unknown>): string {
  return typeof item['sha256'] === 'string' ? item['sha256'] : legacyRecordSha256({
    kind: item['kind'],
    citation: item['citation'],
    normalizedCitation: item['normalizedCitation'],
    jurisdiction: item['jurisdiction'],
    taxYear: item['taxYear'],
    title: item['title'],
    body: item['body'],
  });
}

/** Rebuild one persisted authority object, replacing unmodified obsolete seed ids. */
export function migratePersistedAuthority(item: unknown, idx: number, maxBodyLen: number): AuthorityRecord {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    fail('IMPORT_FAILED', `Authority entry at index ${idx} must be an object`);
  }
  const obj = item as Record<string, unknown>;
  const id = asString(obj['id']);
  const expected = LEGACY_HASHES.get(id);
  if (expected !== undefined && storedHash(obj) === expected) {
    const replacement = replacementFor(id);
    if (replacement !== null) return buildAuthorityRecord(replacement, maxBodyLen);
  }
  return parseJsonAuthority(item, idx, maxBodyLen);
}

/** True when a persisted payload is the pre-temporal version 1 format. */
export function isLegacyCorpusVersion(version: unknown): boolean {
  return version === undefined || version === 1;
}

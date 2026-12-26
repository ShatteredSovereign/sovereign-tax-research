/**
 * Persistent BM25 index cache with atomic writes and checksum verification.
 */
import { existsSync } from 'node:fs';
import { parseJsonSafe, readBoundedUtf8, sha256Canonical, writeJsonAtomic } from '../core/index.ts';
import { Bm25Index, type SerializedBm25 } from './bm25.ts';
import type { AuthorityRecord } from './types.ts';

const INDEX_FILE = 'corpus-index.json';
const INDEX_MAX_BYTES = 256 * 1024 * 1024;

interface IndexCacheFile {
  readonly version: number;
  readonly corpusDigest: string;
  readonly checksum: string;
  readonly snapshot: SerializedBm25;
}

/** Digest of corpus identity used to invalidate a stale index. */
export function corpusDigest(records: readonly AuthorityRecord[]): string {
  return sha256Canonical(records.map((r) => r.sha256).sort());
}

/** Load a checksum-verified index cache, or null if missing/stale/corrupt. */
export function loadIndexCache(dir: string, records: readonly AuthorityRecord[]): Bm25Index | null {
  const path = `${dir}/${INDEX_FILE}`;
  if (!existsSync(path)) return null;
  try {
    const parsed = parseJsonSafe(readBoundedUtf8(path, INDEX_MAX_BYTES)) as IndexCacheFile;
    if (parsed.version !== 1) return null;
    if (parsed.corpusDigest !== corpusDigest(records)) return null;
    const expected = sha256Canonical({ corpusDigest: parsed.corpusDigest, snapshot: parsed.snapshot });
    if (parsed.checksum !== expected) return null;
    return Bm25Index.fromSerialized(records, parsed.snapshot);
  } catch {
    return null;
  }
}

/** Persist a BM25 snapshot with corpus digest and payload checksum. */
export function saveIndexCache(dir: string, records: readonly AuthorityRecord[], index: Bm25Index): void {
  const snapshot = index.serialize();
  const digest = corpusDigest(records);
  const checksum = sha256Canonical({ corpusDigest: digest, snapshot });
  const payload: IndexCacheFile = { version: 1, corpusDigest: digest, checksum, snapshot };
  writeJsonAtomic(`${dir}/${INDEX_FILE}`, payload);
}

export { INDEX_FILE };

/**
 * Write a SHA-256-verified Sovereign NDJSON corpus pack plus sidecar manifest.
 */
import { sha256Hex, writeTextAtomic } from '../../core/index.ts';
import { buildAuthorityRecord } from '../record.ts';
import type { AuthorityInput, AuthorityRecord } from '../types.ts';

/** Manifest written next to a built pack. */
export interface PackManifest {
  readonly format: 'sovereign.corpus.ndjson.v1';
  readonly recordCount: number;
  readonly packSha256: string;
  readonly sourceSha256: string;
  readonly sourceKind: string;
  readonly taxYear: number;
  readonly builtAt: string;
}

/** Serialize records as NDJSON (one authority per line). */
export function recordsToNdjson(records: readonly AuthorityRecord[]): string {
  return records.map((r) => JSON.stringify(r)).join('\n') + (records.length > 0 ? '\n' : '');
}

/** Build hash-verified records, write NDJSON + manifest, and return the manifest. */
export function writeVerifiedPack(
  outPath: string,
  inputs: readonly AuthorityInput[],
  meta: { sourceText?: string; sourceSha256?: string; sourceKind: string; taxYear: number },
): PackManifest {
  const records = inputs.map((item) => buildAuthorityRecord(item));
  const ndjson = recordsToNdjson(records);
  writeTextAtomic(outPath, ndjson);
  const manifest: PackManifest = {
    format: 'sovereign.corpus.ndjson.v1',
    recordCount: records.length,
    packSha256: sha256Hex(ndjson),
    sourceSha256: meta.sourceSha256 ?? sha256Hex(meta.sourceText ?? ''),
    sourceKind: meta.sourceKind,
    taxYear: meta.taxYear,
    builtAt: 'deterministic',
  };
  writeTextAtomic(`${outPath}.manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

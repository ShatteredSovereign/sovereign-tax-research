/**
 * Offline OLRC / eCFR / bundle corpus pack-builder (zero network calls).
 * Official Title 26 XML is streamed so 55.9 MB USLM and 87.8 MB eCFR sources fit.
 * OLRC download page: https://uscode.house.gov/download.html
 */
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readBoundedUtf8 } from '../../core/index.ts';
import { readUtf8Chunks } from '../../core/fs-stream.ts';
import { resolveImportLimits } from '../limits.ts';
import { writeDirectoryPack, type DirectoryPackManifest } from '../pack-dir.ts';
import { parseAuthorityBundle } from './bundle.ts';
import { streamOfficialXml } from './stream-official.ts';
import { writeVerifiedPack, type PackManifest } from './write-pack.ts';

/** Supported official source kinds for the pack builder. */
export type PackSourceKind = 'uslm' | 'ecfr' | 'bundle';

/** OLRC United States Code download page (download.shtml returns 404). */
export const OLRC_DOWNLOAD_URL = 'https://uscode.house.gov/download.html';

function hashFileSync(filePath: string): string {
  const hash = createHash('sha256');
  const limits = resolveImportLimits();
  readUtf8Chunks(filePath, limits.maxFileBytes, (chunk) => {
    hash.update(chunk, 'utf8');
  });
  return hash.digest('hex');
}

/** Build a SHA-256-verified pack from an official source file. */
export function buildCorpusPack(opts: {
  readonly source: PackSourceKind;
  readonly filePath: string;
  readonly outPath: string;
  readonly taxYear: number;
}): PackManifest | DirectoryPackManifest {
  const limits = resolveImportLimits();
  const inputs = opts.source === 'bundle'
    ? parseAuthorityBundle(readBoundedUtf8(opts.filePath, limits.maxFileBytes), opts.taxYear)
    : streamOfficialXml(opts.filePath, opts.source, opts.taxYear);
  if (opts.outPath.toLowerCase().endsWith('.ndjson')) {
    return writeVerifiedPack(opts.outPath, inputs, {
      sourceSha256: hashFileSync(opts.filePath),
      sourceKind: opts.source,
      taxYear: opts.taxYear,
    });
  }
  mkdirSync(opts.outPath, { recursive: true });
  return writeDirectoryPack(opts.outPath, inputs, {
    packId: `us-${opts.source}-t26`,
    license: 'US-Gov-Public-Domain',
    redistributable: true,
  });
}

export { parseAuthorityBundle } from './bundle.ts';
export { parseEcfrTitle26 } from './ecfr.ts';
export { parseUslmTitle26 } from './uslm.ts';
export { recordsToNdjson, writeVerifiedPack, type PackManifest } from './write-pack.ts';
export type { DirectoryPackManifest } from '../pack-dir.ts';

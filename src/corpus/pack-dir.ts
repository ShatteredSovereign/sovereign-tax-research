/**
 * Spec B directory packs: chunked NDJSON plus a SHA-256 manifest.
 * All chunks are verified before any record is imported.
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fail, parseJsonSafe, readBoundedUtf8, writeTextAtomic } from '../core/index.ts';
import { readUtf8Chunks } from '../core/fs-stream.ts';
import { chunkAuthorityInput, DIRECTORY_PACK_BODY_CAP } from './chunk-body.ts';
import { parseJsonAuthority } from './pack-parse.ts';
import { buildAuthorityRecord } from './record.ts';
import type { AuthorityInput, AuthorityRecord } from './types.ts';

const CHUNK_RECORD_CAP = 5_000;
const BYTES_PER_MIB = 1_048_576;
const CHUNK_BYTE_CAP = 8 * BYTES_PER_MIB;
const MANIFEST_MAX_BYTES = BYTES_PER_MIB;
const LINE_MAX_BYTES = BYTES_PER_MIB;
const CHUNK_FILE_MAX_BYTES = 16 * BYTES_PER_MIB;

/** Directory-pack manifest (schemaVersion 1). */
export interface DirectoryPackManifest {
  readonly schemaVersion: 1;
  readonly packFormat: 'sovereign.corpus.ndjson.v1';
  readonly packId: string;
  readonly packVersion: string;
  readonly recordCount: number;
  readonly chunks: readonly { file: string; records: number; bytes: number; sha256: string }[];
  readonly contentSha256: string;
  readonly license: string;
  readonly redistributable: boolean;
}

function sha256File(path: string): { sha256: string; bytes: number } {
  const hash = createHash('sha256');
  let bytes = 0;
  readUtf8Chunks(path, CHUNK_FILE_MAX_BYTES, (chunk) => {
    hash.update(chunk, 'utf8');
    bytes += Buffer.byteLength(chunk, 'utf8');
  });
  return { sha256: hash.digest('hex'), bytes };
}

function assertNotSymlink(path: string): void {
  const st = lstatSync(path);
  if (st.isSymbolicLink()) fail('FS_SECURITY', `Refusing symlink: ${path}`);
}

/** Write a directory pack from authority inputs, chunking oversized bodies. */
export function writeDirectoryPack(
  dir: string,
  inputs: readonly AuthorityInput[],
  meta: { packId: string; license: string; redistributable: boolean },
): DirectoryPackManifest {
  const records = inputs.flatMap((item) => chunkAuthorityInput(item).map((chunk) => buildAuthorityRecord(chunk, DIRECTORY_PACK_BODY_CAP)));
  const chunks = writeRecordChunks(dir, records);
  const contentSha256 = createHash('sha256').update(chunks.map((c) => c.sha256).join('\n'), 'utf8').digest('hex');
  const manifest: DirectoryPackManifest = {
    schemaVersion: 1, packFormat: 'sovereign.corpus.ndjson.v1', packId: meta.packId,
    packVersion: '2026.12.1', recordCount: records.length, chunks, contentSha256,
    license: meta.license, redistributable: meta.redistributable,
  };
  writeTextAtomic(join(dir, 'pack.manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeTextAtomic(join(dir, 'SHA256SUMS'), `${chunks.map((c) => `${c.sha256}  ${c.file}`).join('\n')}\n`);
  writeTextAtomic(join(dir, 'LICENSE-NOTICE.txt'), `${meta.license}\n`);
  return manifest;
}

function writeRecordChunks(
  dir: string,
  records: readonly AuthorityRecord[],
): { file: string; records: number; bytes: number; sha256: string }[] {
  const chunks: { file: string; records: number; bytes: number; sha256: string }[] = [];
  let buf = '';
  let count = 0;
  let index = 1;
  const flush = (): void => {
    if (count === 0) return;
    const file = `records-${String(index).padStart(5, '0')}.ndjson`;
    writeTextAtomic(join(dir, file), buf);
    const hashed = sha256File(join(dir, file));
    chunks.push({ file, records: count, bytes: hashed.bytes, sha256: hashed.sha256 });
    index += 1;
    buf = '';
    count = 0;
  };
  for (const rec of records) {
    const line = `${JSON.stringify(rec)}\n`;
    if (count >= CHUNK_RECORD_CAP || Buffer.byteLength(buf, 'utf8') + Buffer.byteLength(line, 'utf8') > CHUNK_BYTE_CAP) flush();
    buf += line;
    count += 1;
  }
  flush();
  return chunks;
}

/** Read and validate a directory-pack manifest. */
export function readPackManifest(dir: string): DirectoryPackManifest {
  assertNotSymlink(dir);
  const raw = readBoundedUtf8(join(dir, 'pack.manifest.json'), MANIFEST_MAX_BYTES);
  const parsed = parseJsonSafe(raw) as { schemaVersion?: unknown; packFormat?: unknown; chunks?: unknown };
  if (parsed.schemaVersion !== 1) fail('IMPORT_FAILED', `Unsupported pack schemaVersion ${String(parsed.schemaVersion)}`);
  if (parsed.packFormat !== 'sovereign.corpus.ndjson.v1') fail('IMPORT_FAILED', 'Unsupported packFormat');
  if (!Array.isArray(parsed.chunks)) fail('IMPORT_FAILED', 'pack.manifest.json missing chunks');
  return parsed as DirectoryPackManifest;
}

/** Verify every chunk checksum before import. */
export function verifyPackChunks(dir: string, manifest: DirectoryPackManifest): void {
  for (const chunk of manifest.chunks) {
    const path = join(dir, chunk.file);
    if (!existsSync(path)) fail('IMPORT_FAILED', `Missing pack chunk ${chunk.file}`);
    assertNotSymlink(path);
    const hashed = sha256File(path);
    if (hashed.sha256 !== chunk.sha256) fail('IMPORT_FAILED', `Checksum mismatch for ${chunk.file}`);
  }
}

function appendNdjsonLine(records: AuthorityRecord[], line: string, lineNo: number, path: string): void {
  if (line.length > LINE_MAX_BYTES) fail('IMPORT_FAILED', `NDJSON line exceeds 1 MiB in ${path}`);
  if (line.trim().length === 0) return;
  records.push(parseJsonAuthority(parseJsonSafe(line), lineNo, DIRECTORY_PACK_BODY_CAP));
}

function drainCompleteLines(
  buf: string,
  records: AuthorityRecord[],
  lineNo: number,
  path: string,
): { buf: string; lineNo: number } {
  let nl = buf.indexOf('\n');
  while (nl !== -1) {
    appendNdjsonLine(records, buf.slice(0, nl), lineNo, path);
    buf = buf.slice(nl + 1);
    lineNo += 1;
    nl = buf.indexOf('\n');
  }
  return { buf, lineNo };
}

function readChunkRecords(path: string): AuthorityRecord[] {
  const records: AuthorityRecord[] = [];
  let buf = '';
  let lineNo = 0;
  readUtf8Chunks(path, CHUNK_FILE_MAX_BYTES, (piece) => {
    const drained = drainCompleteLines(`${buf}${piece}`, records, lineNo, path);
    buf = drained.buf;
    lineNo = drained.lineNo;
  });
  if (buf.trim().length > 0) appendNdjsonLine(records, buf, lineNo, path);
  return records;
}

/** Verify a directory pack and return its records. Imports zero records on checksum failure. */
export function loadDirectoryPack(dir: string): AuthorityRecord[] {
  const manifest = readPackManifest(dir);
  verifyPackChunks(dir, manifest);
  const records: AuthorityRecord[] = [];
  for (const chunk of manifest.chunks) records.push(...readChunkRecords(join(dir, chunk.file)));
  if (records.length !== manifest.recordCount) {
    fail('IMPORT_FAILED', `Pack recordCount ${manifest.recordCount} does not match imported ${records.length}`);
  }
  return records;
}

/** True when a path is a directory pack. */
export function isDirectoryPack(path: string): boolean {
  try {
    return lstatSync(path).isDirectory() && existsSync(join(path, 'pack.manifest.json'));
  } catch {
    return false;
  }
}

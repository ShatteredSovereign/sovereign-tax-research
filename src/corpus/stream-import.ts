/**
 * Streaming NDJSON and XML corpus pack ingestion.
 * Records are yielded incrementally; truncation and oversize fail closed with counts.
 */
import { fail, parseJsonSafe } from '../core/index.ts';
import { readUtf8Chunks } from '../core/fs-stream.ts';
import { resolveImportLimits } from './limits.ts';
import { parseJsonAuthority, parseXmlAuthorityBlock } from './pack-parse.ts';
import type { AuthorityRecord, ImportLimits } from './types.ts';

/** Incremental import accounting; failures are never silent. */
export interface StreamImportStats {
  readonly records: AuthorityRecord[];
  readonly failed: number;
  readonly truncated: boolean;
}

function pushRecord(
  records: AuthorityRecord[],
  rec: AuthorityRecord,
  limits: ImportLimits,
): void {
  if (records.length >= limits.maxRecords) {
    fail('IMPORT_FAILED', `Corpus pack exceeds maximum record cap of ${limits.maxRecords} after ${records.length} accepted records`);
  }
  records.push(rec);
}

/** Stream-parse an NDJSON/JSONL pack file. Blank lines are ignored; malformed lines fail closed. */
export function streamNdjsonPack(filePath: string, limits?: Partial<ImportLimits>): StreamImportStats {
  const resolved = resolveImportLimits(limits);
  const records: AuthorityRecord[] = [];
  let buf = '';
  let lineNo = 0;
  readUtf8Chunks(filePath, resolved.maxFileBytes, (chunk) => {
    buf += chunk;
    const drained = drainNdjsonLines(buf, lineNo, records, resolved);
    buf = drained.rest;
    lineNo = drained.lineNo;
    if (buf.length > resolved.maxLineBytes) {
      fail('IMPORT_FAILED', `NDJSON line exceeds maxLineBytes ${resolved.maxLineBytes}`);
    }
  });
  const tail = buf.trim();
  if (tail.length > 0) consumeNdjsonLine(tail, lineNo, records, resolved);
  if (records.length === 0) fail('IMPORT_FAILED', 'NDJSON corpus pack contains no authority records');
  return { records, failed: 0, truncated: false };
}

function drainNdjsonLines(
  buf: string,
  lineNo: number,
  records: AuthorityRecord[],
  limits: ImportLimits,
): { rest: string; lineNo: number } {
  let rest = buf;
  let nextLine = lineNo;
  let nl = rest.indexOf('\n');
  while (nl !== -1) {
    const line = rest.slice(0, nl).trim();
    rest = rest.slice(nl + 1);
    if (line.length > 0) consumeNdjsonLine(line, nextLine, records, limits);
    nextLine += 1;
    nl = rest.indexOf('\n');
  }
  return { rest, lineNo: nextLine };
}

function consumeNdjsonLine(line: string, idx: number, records: AuthorityRecord[], limits: ImportLimits): void {
  if (line.length > limits.maxLineBytes) {
    fail('IMPORT_FAILED', `NDJSON line ${idx} exceeds maxLineBytes ${limits.maxLineBytes}`);
  }
  let parsed: unknown;
  try {
    parsed = parseJsonSafe(line);
  } catch (err) {
    fail('IMPORT_FAILED', `Malformed NDJSON at line ${idx}: ${err instanceof Error ? err.message : 'parse error'}`);
  }
  pushRecord(records, parseJsonAuthority(parsed, idx, limits.maxBodyLen), limits);
}

/** Stream-parse a Sovereign XML pack, extracting <authority> blocks across chunk boundaries. */
export function streamXmlPack(filePath: string, limits?: Partial<ImportLimits>): StreamImportStats {
  const resolved = resolveImportLimits(limits);
  const records: AuthorityRecord[] = [];
  let buf = '';
  readUtf8Chunks(filePath, resolved.maxFileBytes, (chunk) => {
    buf += chunk;
    buf = drainXmlAuthorities(buf, records, resolved, false);
  });
  drainXmlAuthorities(buf, records, resolved, true);
  if (records.length === 0) fail('IMPORT_FAILED', 'XML corpus pack contains no <authority> elements');
  return { records, failed: 0, truncated: false };
}

function leftoverXml(xml: string, start: number, eof: boolean, recordCount: number): string {
  if (start === -1) return eof ? '' : xml.slice(Math.max(0, xml.length - 16));
  if (eof) fail('IMPORT_FAILED', `Truncated XML corpus pack: unclosed <authority> after ${recordCount} records`);
  return xml.slice(start);
}

function nextXmlAuthority(xml: string, cursor: number): { start: number; inner: string; next: number } | null {
  const start = xml.indexOf('<authority', cursor);
  if (start === -1) return null;
  const openEnd = xml.indexOf('>', start);
  if (openEnd === -1) return null;
  const close = xml.indexOf('</authority>', openEnd + 1);
  if (close === -1) return null;
  return { start, inner: xml.slice(openEnd + 1, close), next: close + 12 };
}

function drainXmlAuthorities(
  xml: string,
  records: AuthorityRecord[],
  limits: ImportLimits,
  eof: boolean,
): string {
  let cursor = 0;
  for (;;) {
    const block = nextXmlAuthority(xml, cursor);
    if (block === null) {
      const start = xml.indexOf('<authority', cursor);
      return leftoverXml(xml, start, eof && start !== -1, records.length);
    }
    pushRecord(records, parseXmlAuthorityBlock(block.inner, records.length, limits.maxBodyLen), limits);
    cursor = block.next;
  }
}

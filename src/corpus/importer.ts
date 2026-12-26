/**
 * Offline JSON and XML primary-authority corpus pack importer (zero network calls).
 * Enforces finite-guarded sizes, prototype-pollution blocking, and Unicode sanitization.
 */
import { fail, readBoundedUtf8 } from '../core/index.ts';
import { resolveImportLimits } from './limits.ts';
import { extractJsonAuthorities, parseJsonAuthority, parseXmlAuthorityBlock } from './pack-parse.ts';
import { extractXmlBlocks } from './xml-blocks.ts';
import type { AuthorityRecord, ImportLimits } from './types.ts';

export { buildAuthorityRecord } from './record.ts';

function capRecords(count: number, limits: ImportLimits): void {
  if (count > limits.maxRecords) {
    fail('IMPORT_FAILED', `Corpus pack exceeds maximum record cap of ${limits.maxRecords} (saw ${count}); no records were dropped silently`);
  }
}

/** Parse a local JSON corpus pack (either an array or { authorities: [...] }). */
export function parseCorpusPackJson(rawJson: string, limits?: Partial<ImportLimits>): AuthorityRecord[] {
  const resolved = resolveImportLimits(limits);
  if (rawJson.length > resolved.maxFileBytes) {
    fail('IMPORT_FAILED', `JSON corpus pack exceeds maximum size of ${resolved.maxFileBytes} bytes`);
  }
  const list = extractJsonAuthorities(rawJson);
  capRecords(list.length, resolved);
  return list.map((item, idx) => parseJsonAuthority(item, idx, resolved.maxBodyLen));
}

/** Parse a Sovereign XML corpus pack (<corpus><authority>...</authority></corpus>). */
export function parseCorpusPackXml(rawXml: string, limits?: Partial<ImportLimits>): AuthorityRecord[] {
  const resolved = resolveImportLimits(limits);
  if (rawXml.length > resolved.maxFileBytes) {
    fail('IMPORT_FAILED', `XML corpus pack exceeds maximum size of ${resolved.maxFileBytes} bytes`);
  }
  const blocks = extractXmlBlocks(rawXml, 'authority');
  if (blocks.length === 0) fail('IMPORT_FAILED', 'XML corpus pack contains no <authority> elements');
  capRecords(blocks.length, resolved);
  return blocks.map((block, idx) => parseXmlAuthorityBlock(block, idx, resolved.maxBodyLen));
}

/** Detect pack format from a file path and leading content. */
export function detectPackFormat(filePath: string, sample: string): 'json' | 'xml' | 'ndjson' {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.ndjson') || lower.endsWith('.jsonl')) return 'ndjson';
  if (lower.endsWith('.xml')) return 'xml';
  const trimmed = sample.trimStart();
  if (trimmed.startsWith('<')) return 'xml';
  if (trimmed.startsWith('{') && sample.includes('\n{')) return 'ndjson';
  return 'json';
}

/** Read and parse a local JSON or XML corpus pack file safely (bounded in-memory path). */
export function loadCorpusPackFile(
  filePath: string,
  limits?: Partial<ImportLimits>,
): { format: 'json' | 'xml'; records: AuthorityRecord[] } {
  const resolved = resolveImportLimits(limits);
  const raw = readBoundedUtf8(filePath, resolved.maxFileBytes);
  const format = detectPackFormat(filePath, raw);
  if (format === 'xml') return { format: 'xml', records: parseCorpusPackXml(raw, resolved) };
  if (format === 'ndjson') {
    fail('IMPORT_FAILED', 'NDJSON packs must be imported through the streaming importer');
  }
  return { format: 'json', records: parseCorpusPackJson(raw, resolved) };
}

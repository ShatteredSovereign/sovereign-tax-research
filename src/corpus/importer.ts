/**
 * Offline JSON and XML primary-authority corpus pack importer (zero network calls).
 * Enforces bounded sizes, record caps, prototype-pollution blocking, and Unicode sanitization (FM-012, FM-014, FM-028).
 */
import {
  assertInSet,
  assertIsoDate,
  assertNonEmptyText,
  assertTaxYear,
  fail,
  parseJsonSafe,
  readBoundedUtf8,
  sanitizeUnicode,
  sha256Hex,
} from '../core/index.ts';
import { normalizeCitation, normalizeFormLine } from './normalize.ts';
import { AUTHORITY_KINDS, type AuthorityInput, type AuthorityRecord } from './types.ts';

const MAX_PACK_RECORDS = 20_000;
const MAX_BODY_LEN = 120_000;
const MAX_XML_BYTES = 16 * 1024 * 1024;
const MAX_CITATION_LEN = 200;
const MAX_JURISDICTION_LEN = 8;
const MAX_TITLE_LEN = 400;
const JURISDICTION_RE = /^[A-Z]{2}$/;

/** Normalize and validate an AuthorityInput into a hash-verified AuthorityRecord. */
export function buildAuthorityRecord(input: AuthorityInput): AuthorityRecord {
  const kind = assertInSet(input.kind, AUTHORITY_KINDS, 'authority kind');
  const citation = assertNonEmptyText(input.citation, 'citation', MAX_CITATION_LEN);
  const normalizedCitation = normalizeCitation(citation);
  const jurisdiction = assertNonEmptyText(input.jurisdiction, 'jurisdiction', MAX_JURISDICTION_LEN).toUpperCase();
  if (!JURISDICTION_RE.test(jurisdiction)) {
    fail('INVALID_INPUT', `jurisdiction must be a 2-letter code (e.g. US, LA): "${jurisdiction}"`);
  }
  const taxYear = assertTaxYear(input.taxYear, 'taxYear');
  const effectiveFrom = assertIsoDate(input.effectiveFrom, 'effectiveFrom');
  const effectiveTo = input.effectiveTo === null ? null : assertIsoDate(input.effectiveTo, 'effectiveTo');
  const title = assertNonEmptyText(input.title, 'title', MAX_TITLE_LEN);
  const body = assertNonEmptyText(input.body, 'body', MAX_BODY_LEN);
  const crossLinks = (input.crossLinks ?? []).map((c) => normalizeCitation(c)).filter((c) => c.length > 0);
  const formLines = (input.formLines ?? []).map((f) => normalizeFormLine(f)).filter((f) => f.length > 0);
  const id = input.id !== undefined && input.id.trim().length > 0
    ? sanitizeUnicode(input.id).trim()
    : makeDeterministicId(jurisdiction, normalizedCitation, taxYear);
  const sha256 = sha256Hex(`${kind}|${normalizedCitation}|${jurisdiction}|${taxYear}|${title}|${body}`);
  return {
    id,
    kind,
    citation,
    normalizedCitation,
    jurisdiction,
    taxYear,
    effectiveFrom,
    effectiveTo,
    sha256,
    title,
    body,
    crossLinks,
    formLines,
  };
}

function makeDeterministicId(jurisdiction: string, normalizedCitation: string, taxYear: number): string {
  const slug = normalizedCitation.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${jurisdiction.toLowerCase()}-${slug}-${taxYear}`;
}

/** Parse a local JSON corpus pack (either an array or { authorities: [...] }). */
export function parseCorpusPackJson(rawJson: string): AuthorityRecord[] {
  const parsed = parseJsonSafe(rawJson);
  const list = extractJsonList(parsed);
  if (list.length > MAX_PACK_RECORDS) {
    fail('IMPORT_FAILED', `Corpus pack exceeds maximum record cap of ${MAX_PACK_RECORDS}`);
  }
  return list.map((item, idx) => validateJsonItem(item, idx));
}

function extractJsonList(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { authorities?: unknown }).authorities)) {
    return (parsed as { authorities: unknown[] }).authorities;
  }
  fail('IMPORT_FAILED', 'JSON corpus pack must be an array or an object with an "authorities" array');
}

function validateJsonItem(item: unknown, idx: number): AuthorityRecord {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    fail('IMPORT_FAILED', `Authority entry at index ${idx} must be an object`);
  }
  const obj = item as Record<string, unknown>;
  const input: AuthorityInput = {
    ...(typeof obj['id'] === 'string' ? { id: obj['id'] } : {}),
    kind: requireString(obj, 'kind', idx) as AuthorityInput['kind'],
    citation: requireString(obj, 'citation', idx),
    jurisdiction: requireString(obj, 'jurisdiction', idx),
    taxYear: requireNumber(obj, 'taxYear', idx),
    effectiveFrom: requireString(obj, 'effectiveFrom', idx),
    effectiveTo: obj['effectiveTo'] === null || obj['effectiveTo'] === undefined ? null : requireString(obj, 'effectiveTo', idx),
    title: requireString(obj, 'title', idx),
    body: requireString(obj, 'body', idx),
    crossLinks: optionalStringArray(obj['crossLinks']),
    formLines: optionalStringArray(obj['formLines']),
  };
  return buildAuthorityRecord(input);
}

function requireString(obj: Record<string, unknown>, key: string, idx: number): string {
  const val = obj[key];
  if (typeof val !== 'string') {
    fail('IMPORT_FAILED', `Authority[${idx}].${key} must be a string`);
  }
  return val;
}

function requireNumber(obj: Record<string, unknown>, key: string, idx: number): number {
  const val = obj[key];
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    fail('IMPORT_FAILED', `Authority[${idx}].${key} must be a finite number`);
  }
  return val;
}

function optionalStringArray(val: unknown): readonly string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((x): x is string => typeof x === 'string');
}

/**
 * Parse a simple offline XML corpus pack (<corpus><authority>...</authority></corpus>).
 * Uses bounded linear scanning with zero external XML dependencies (FM-013, FM-028).
 */
export function parseCorpusPackXml(rawXml: string): AuthorityRecord[] {
  if (rawXml.length > MAX_XML_BYTES) {
    fail('IMPORT_FAILED', `XML corpus pack exceeds maximum size of ${MAX_XML_BYTES} bytes`);
  }
  const blocks = extractXmlBlocks(rawXml, 'authority');
  if (blocks.length === 0) {
    fail('IMPORT_FAILED', 'XML corpus pack contains no <authority> elements');
  }
  if (blocks.length > MAX_PACK_RECORDS) {
    fail('IMPORT_FAILED', `XML corpus pack exceeds maximum record cap of ${MAX_PACK_RECORDS}`);
  }
  return blocks.map((block, idx) => parseXmlAuthorityBlock(block, idx));
}

function extractXmlBlocks(xml: string, tag: string): string[] {
  const open = `<${tag}>`;
  const close = `</${tag}>`;
  const out: string[] = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = xml.indexOf(open, cursor);
    if (start === -1) break;
    const end = xml.indexOf(close, start + open.length);
    if (end === -1) fail('IMPORT_FAILED', `Unclosed <${tag}> element in XML corpus pack`);
    out.push(xml.slice(start + open.length, end));
    cursor = end + close.length;
  }
  return out;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

function readXmlTag(block: string, tag: string): string | null {
  const open = `<${tag}>`;
  const close = `</${tag}>`;
  const start = block.indexOf(open);
  if (start === -1) return null;
  const end = block.indexOf(close, start + open.length);
  if (end === -1) fail('IMPORT_FAILED', `Unclosed <${tag}> tag in XML authority`);
  return decodeXmlEntities(block.slice(start + open.length, end)).trim();
}

function reqXmlTag(block: string, tag: string): string {
  return readXmlTag(block, tag) ?? '';
}

function optNonEmptyTag(block: string, tag: string): string | null {
  const val = readXmlTag(block, tag);
  return val !== null && val.length > 0 ? val : null;
}

function parseXmlAuthorityBlock(block: string, idx: number): AuthorityRecord {
  const yearRaw = readXmlTag(block, 'taxYear');
  const taxYear = yearRaw === null ? Number.NaN : Number(yearRaw);
  if (!Number.isSafeInteger(taxYear)) {
    fail('IMPORT_FAILED', `XML authority[${idx}] has invalid <taxYear>`);
  }
  const idVal = optNonEmptyTag(block, 'id');
  const input: AuthorityInput = {
    ...(idVal !== null ? { id: idVal } : {}),
    kind: reqXmlTag(block, 'kind') as AuthorityInput['kind'],
    citation: reqXmlTag(block, 'citation'),
    jurisdiction: reqXmlTag(block, 'jurisdiction'),
    taxYear,
    effectiveFrom: reqXmlTag(block, 'effectiveFrom'),
    effectiveTo: optNonEmptyTag(block, 'effectiveTo'),
    title: reqXmlTag(block, 'title'),
    body: reqXmlTag(block, 'body'),
    crossLinks: splitCsvTag(readXmlTag(block, 'crossLinks')),
    formLines: splitCsvTag(readXmlTag(block, 'formLines')),
  };
  return buildAuthorityRecord(input);
}

function splitCsvTag(raw: string | null): string[] {
  if (raw === null || raw.length === 0) return [];
  return raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
}

/** Read and parse a local JSON or XML corpus pack file safely. */
export function loadCorpusPackFile(filePath: string): { format: 'json' | 'xml'; records: AuthorityRecord[] } {
  const raw = readBoundedUtf8(filePath, MAX_XML_BYTES);
  const trimmed = raw.trimStart();
  if (trimmed.startsWith('<')) {
    return { format: 'xml', records: parseCorpusPackXml(raw) };
  }
  return { format: 'json', records: parseCorpusPackJson(raw) };
}

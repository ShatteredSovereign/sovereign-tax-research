/**
 * Stream OLRC USLM and eCFR Title 26 XML without buffering the full 55-88 MB source.
 */
import { fail } from '../../core/index.ts';
import { readUtf8Chunks } from '../../core/fs-stream.ts';
import { resolveImportLimits } from '../limits.ts';
import type { AuthorityInput } from '../types.ts';
import { ecfrSectionToAuthority } from './ecfr.ts';
import { uslmSectionToAuthority } from './uslm.ts';

const USLM_CLOSE = '</section>';
const ECFR_CLOSE = '</DIV8>';
const HEADER_SCAN_CHARS = 4096;

interface DrainSpec {
  readonly open: string;
  readonly close: string;
  readonly eof: boolean;
  readonly onBlock: (openTag: string, inner: string) => void;
}

function incompleteTail(buf: string, start: number, eof: boolean, tag: string): string {
  if (eof) failTruncated(tag);
  return buf.slice(start);
}

function nextTaggedBlock(buf: string, spec: DrainSpec, cursor: number): { openTag: string; inner: string; next: number } | string {
  const start = buf.indexOf(spec.open, cursor);
  if (start === -1) return spec.eof ? '' : buf.slice(Math.max(0, buf.length - spec.open.length));
  const openEnd = buf.indexOf('>', start);
  if (openEnd === -1) return incompleteTail(buf, start, spec.eof, spec.open);
  const end = buf.indexOf(spec.close, openEnd + 1);
  if (end === -1) return incompleteTail(buf, start, spec.eof, spec.close);
  return { openTag: buf.slice(start, openEnd + 1), inner: buf.slice(openEnd + 1, end), next: end + spec.close.length };
}

function drainTagged(buf: string, spec: DrainSpec): string {
  let cursor = 0;
  for (;;) {
    const block = nextTaggedBlock(buf, spec, cursor);
    if (typeof block === 'string') return block;
    spec.onBlock(block.openTag, block.inner);
    cursor = block.next;
  }
}

function failTruncated(tag: string): never {
  fail('IMPORT_FAILED', `Truncated official XML: missing ${tag}`);
}

/** Stream-convert a local official XML file into authority inputs. */
export function streamOfficialXml(
  filePath: string,
  source: 'uslm' | 'ecfr',
  taxYear: number,
): AuthorityInput[] {
  const inputs: AuthorityInput[] = [];
  const header = streamSections(filePath, source, taxYear, inputs);
  assertOfficialSource(header, source, inputs.length);
  return inputs;
}

function streamSections(
  filePath: string,
  source: 'uslm' | 'ecfr',
  taxYear: number,
  inputs: AuthorityInput[],
): string {
  const limits = resolveImportLimits();
  let buf = '';
  let header = '';
  const spec = sourceTags(source);
  const onBlock = (openTag: string, inner: string): void => {
    pushOfficialSection(inputs, { source, taxYear, openTag, inner });
  };
  readUtf8Chunks(filePath, limits.maxFileBytes, (chunk) => {
    if (header.length < HEADER_SCAN_CHARS) header = `${header}${chunk}`.slice(0, HEADER_SCAN_CHARS);
    buf += chunk;
    buf = drainTagged(buf, { ...spec, eof: false, onBlock });
  });
  drainTagged(buf, { ...spec, eof: true, onBlock });
  return header;
}

function sourceTags(source: 'uslm' | 'ecfr'): { open: string; close: string } {
  return source === 'uslm' ? { open: '<section', close: USLM_CLOSE } : { open: '<DIV8', close: ECFR_CLOSE };
}

function pushOfficialSection(
  inputs: AuthorityInput[],
  block: { source: 'uslm' | 'ecfr'; taxYear: number; openTag: string; inner: string },
): void {
  if (block.source === 'ecfr' && !block.openTag.toUpperCase().includes('SECTION')) return;
  const sec = { openTag: block.openTag, inner: block.inner };
  inputs.push(block.source === 'uslm' ? uslmSectionToAuthority(sec, block.taxYear) : ecfrSectionToAuthority(sec, block.taxYear));
}

function assertOfficialSource(header: string, source: 'uslm' | 'ecfr', count: number): void {
  if (!looksLikeTitle26(header, source)) {
    fail('IMPORT_FAILED', source === 'uslm' ? 'USLM source does not appear to be Title 26 USLM XML' : 'eCFR source does not appear to be Title 26 CFR XML');
  }
  if (count === 0) fail('IMPORT_FAILED', 'Official XML contains no convertible sections');
}

function looksLikeTitle26(buf: string, source: 'uslm' | 'ecfr'): boolean {
  if (source === 'uslm') return buf.includes('/us/usc/t26') || buf.includes('uscDoc');
  return buf.includes('DIV8') || buf.includes('TYPE="SECTION"');
}

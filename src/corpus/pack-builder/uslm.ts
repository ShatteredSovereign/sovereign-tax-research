/**
 * Convert OLRC USLM Title 26 XML into Sovereign authority inputs (streaming-friendly block parse).
 */
import { fail } from '../../core/index.ts';
import { extractXmlBlocks, readXmlAttr } from '../xml-blocks.ts';
import type { AuthorityInput } from '../types.ts';
import { firstTagText, xmlToPlainText } from './xml-text.ts';

const SECTION_ID_RE = /\/us\/usc\/t26\/s([0-9]+[A-Za-z]?)/i;

/** Parse USLM Title 26 XML text into IRC section authority inputs for a tax year. */
export function parseUslmTitle26(xml: string, taxYear: number): AuthorityInput[] {
  if (!xml.includes('uscDoc') && !xml.includes('/us/usc/t26')) {
    fail('IMPORT_FAILED', 'USLM source does not appear to be Title 26 USLM XML');
  }
  const sections = extractUslmSections(xml);
  if (sections.length === 0) fail('IMPORT_FAILED', 'USLM Title 26 XML contains no <section> elements');
  return sections.map((sec) => uslmSectionToAuthority(sec, taxYear));
}

function extractUslmSections(xml: string): { openTag: string; inner: string }[] {
  const out: { openTag: string; inner: string }[] = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = xml.indexOf('<section', cursor);
    if (start === -1) break;
    const openEnd = xml.indexOf('>', start);
    if (openEnd === -1) fail('IMPORT_FAILED', 'Truncated USLM XML: unclosed <section> tag');
    const close = xml.indexOf('</section>', openEnd + 1);
    if (close === -1) fail('IMPORT_FAILED', 'Truncated USLM XML: missing </section>');
    out.push({ openTag: xml.slice(start, openEnd + 1), inner: xml.slice(openEnd + 1, close) });
    cursor = close + 10;
  }
  return out;
}

/** Convert one extracted USLM section block into an authority input. */
export function uslmSectionToAuthority(sec: { openTag: string; inner: string }, taxYear: number): AuthorityInput {
  const ident = readXmlAttr(sec.openTag, 'identifier') ?? '';
  const fromIdent = SECTION_ID_RE.exec(ident);
  const num = (fromIdent?.[1] ?? firstTagText(sec.inner, 'num').replace(/[^0-9A-Za-z]/g, '')).toUpperCase();
  if (num.length === 0) fail('IMPORT_FAILED', `USLM section missing number near identifier "${ident}"`);
  const heading = firstTagText(sec.inner, 'heading') || `IRC section ${num}`;
  const body = xmlToPlainText(sec.inner);
  if (body.length === 0) fail('IMPORT_FAILED', `USLM section ${num} has empty body`);
  return {
    id: `us-usc-t26-s${num.toLowerCase()}-${taxYear}`,
    kind: 'irc_section',
    citation: `IRC §${num}`,
    jurisdiction: 'US',
    taxYear,
    effectiveFrom: `${taxYear}-01-01`,
    effectiveTo: null,
    title: heading.slice(0, 400),
    body,
    contentKind: 'official_text',
    cpaReviewRequired: true,
    citatorStatus: 'good_law',
    temporalScope: 'standing',
    snapshotDate: `${taxYear}-12-31`,
  };
}

/** Count USLM sections without building full records (used by streaming builder). */
export function countUslmSections(xml: string): number {
  return extractXmlBlocks(xml, 'section').length;
}

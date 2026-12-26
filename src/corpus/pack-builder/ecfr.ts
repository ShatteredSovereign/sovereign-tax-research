/**
 * Convert eCFR / GPO Title 26 XML into Sovereign Treasury Regulation authority inputs.
 * Accepts both versioner N="1.162-1" and bulk N="§ 1.162-1" dialects.
 */
import { fail } from '../../core/index.ts';
import { readXmlAttr } from '../xml-blocks.ts';
import type { AuthorityInput } from '../types.ts';
import { firstTagText, xmlToPlainText } from './xml-text.ts';

const SECTION_NUM_RE = /([0-9]+\.[0-9A-Za-z()]+-[0-9A-Za-z]+)/;

/** Parse eCFR Title 26 XML text into Treasury Regulation authority inputs. */
export function parseEcfrTitle26(xml: string, taxYear: number): AuthorityInput[] {
  if (!xml.includes('DIV8') && !xml.includes('TYPE="SECTION"')) {
    fail('IMPORT_FAILED', 'eCFR source does not appear to be Title 26 CFR XML');
  }
  const sections = extractDiv8Sections(xml);
  if (sections.length === 0) fail('IMPORT_FAILED', 'eCFR Title 26 XML contains no DIV8 SECTION elements');
  return sections.map((sec) => ecfrSectionToAuthority(sec, taxYear));
}

function extractDiv8Sections(xml: string): { openTag: string; inner: string }[] {
  const out: { openTag: string; inner: string }[] = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = xml.indexOf('<DIV8', cursor);
    if (start === -1) break;
    const openEnd = xml.indexOf('>', start);
    if (openEnd === -1) fail('IMPORT_FAILED', 'Truncated eCFR XML: unclosed <DIV8> tag');
    const openTag = xml.slice(start, openEnd + 1);
    const close = xml.indexOf('</DIV8>', openEnd + 1);
    if (close === -1) fail('IMPORT_FAILED', 'Truncated eCFR XML: missing </DIV8>');
    if ((readXmlAttr(openTag, 'TYPE') ?? '').toUpperCase() === 'SECTION') {
      out.push({ openTag, inner: xml.slice(openEnd + 1, close) });
    }
    cursor = close + 7;
  }
  return out;
}

/** Convert one extracted eCFR DIV8 section block into an authority input. */
export function ecfrSectionToAuthority(sec: { openTag: string; inner: string }, taxYear: number): AuthorityInput {
  const nAttr = readXmlAttr(sec.openTag, 'N') ?? '';
  const head = firstTagText(sec.inner, 'HEAD');
  const numMatch = SECTION_NUM_RE.exec(nAttr) ?? SECTION_NUM_RE.exec(head);
  if (numMatch === null) fail('IMPORT_FAILED', `eCFR section missing number near N="${nAttr}"`);
  const num = numMatch[1] ?? '';
  const title = (head.replace(/^§\s*[0-9.]+\s*/, '').replace(/\.$/, '') || `Treasury Regulation ${num}`).slice(0, 400);
  const body = xmlToPlainText(sec.inner);
  if (body.length === 0) fail('IMPORT_FAILED', `eCFR section ${num} has empty body`);
  return {
    id: `us-cfr-26-${num.replace(/[^0-9A-Za-z]+/g, '-').toLowerCase()}-${taxYear}`,
    kind: 'treasury_reg',
    citation: `Treas. Reg. §${num}`,
    jurisdiction: 'US',
    taxYear,
    effectiveFrom: `${taxYear}-01-01`,
    effectiveTo: null,
    title,
    body,
    contentKind: 'official_text',
    cpaReviewRequired: true,
    citatorStatus: 'good_law',
    temporalScope: 'standing',
    snapshotDate: `${taxYear}-12-31`,
  };
}

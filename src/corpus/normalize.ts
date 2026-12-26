/**
 * Deterministic tax citation normalizer (linear-time regexes, FM-013).
 * Maps equivalent forms (IRC 179, §179, 26 U.S.C. 179, Sec. 179) to a canonical key.
 */
import { sanitizeUnicode } from '../core/index.ts';

const IRC_PREFIX_RE = /^(?:26\s*u\.?s\.?c\.?a?\.?|i\.?r\.?c\.?|internal\s+revenue\s+code|sec(?:tion)?\.?)\s*§?\s*([0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const BARE_SECTION_RE = /^§\s*([0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const TREAS_REG_RE = /^(?:26\s*c\.?f\.?r\.?|treas(?:ury)?\.?\s*reg(?:s|ulation)?\.?)\s*§?\s*([0-9]+\.[0-9]+[a-z]?-[0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const REV_RUL_RE = /^rev(?:enue)?\.?\s*rul(?:ing)?\.?\s*([0-9]{2,4}-[0-9]+)$/i;
const REV_PROC_RE = /^rev(?:enue)?\.?\s*proc(?:edure)?\.?\s*([0-9]{2,4}-[0-9]+)$/i;
const IRS_PUB_RE = /^(?:irs\s+)?pub(?:lication)?\.?\s*([0-9]+[a-z]?)$/i;
const LA_STATUTE_RE = /^(?:la\.?\s*)?r\.?s\.?\s*([0-9]+:[0-9]+(?:\.[0-9]+)?(?:\([a-z0-9]+\))*)$/i;
const LA_BULLETIN_RE = /^(?:la\.?|ldr)\s*(?:bulletin|rib|it-?540b)\s*([a-z0-9.-]+)?$/i;
const TC_MEMO_RE = /^(?:t\.?c\.?\s*memo\.?|tax\s+court\s+memo\.?)\s*([0-9]{4}-[0-9]+)$/i;

function upperSectionSuffix(code: string): string {
  const match = /^([0-9]+)([a-z])(.*)$/i.exec(code);
  if (match === null) return code;
  return `${match[1]}${(match[2] ?? '').toUpperCase()}${match[3] ?? ''}`;
}

function collapseSpaces(raw: string): string {
  return sanitizeUnicode(raw).replace(/\s+/g, ' ').trim();
}

function matchFederalCitation(clean: string): string | null {
  const reg = TREAS_REG_RE.exec(clean);
  if (reg !== null) return `Treas. Reg. §${reg[1]}`;
  const irc = IRC_PREFIX_RE.exec(clean) ?? BARE_SECTION_RE.exec(clean);
  if (irc !== null) return `IRC §${upperSectionSuffix(irc[1] ?? '')}`;
  const rul = REV_RUL_RE.exec(clean);
  if (rul !== null) return `Rev. Rul. ${rul[1]}`;
  const proc = REV_PROC_RE.exec(clean);
  if (proc !== null) return `Rev. Proc. ${proc[1]}`;
  return null;
}

function matchOtherCitation(clean: string): string | null {
  const pub = IRS_PUB_RE.exec(clean);
  if (pub !== null) return `IRS Pub. ${(pub[1] ?? '').toUpperCase()}`;
  const la = LA_STATUTE_RE.exec(clean);
  if (la !== null) return `LA R.S. ${la[1]}`;
  const tc = TC_MEMO_RE.exec(clean);
  if (tc !== null) return `T.C. Memo. ${tc[1]}`;
  const bul = LA_BULLETIN_RE.exec(clean);
  if (bul !== null) {
    const suffix = (bul[1] ?? '').trim().toUpperCase();
    return suffix.length > 0 ? `LA LDR ${suffix}` : 'LA LDR IT-540B';
  }
  return null;
}

/** Normalize a tax citation string to its canonical form. */
export function normalizeCitation(raw: string): string {
  const clean = collapseSpaces(raw);
  if (clean.length === 0) return '';
  return matchFederalCitation(clean) ?? matchOtherCitation(clean) ?? clean;
}

/** Strip parenthetical subsections to obtain the base section citation (e.g. IRC §179(b)(1) -> IRC §179). */
export function baseCitation(normalized: string): string {
  const idx = normalized.indexOf('(');
  return idx === -1 ? normalized : normalized.slice(0, idx).trim();
}

/** Normalize a tax form line identifier (e.g. "1040:L13", "LA-IT540:L10"). */
export function normalizeFormLine(raw: string): string {
  return collapseSpaces(raw).toUpperCase().replace(/\s+/g, '');
}

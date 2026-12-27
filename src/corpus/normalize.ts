/**
 * Deterministic tax citation normalizer (linear-time regexes, FM-013).
 * Maps equivalent forms (IRC 179, §179, 26 U.S.C. 179, Sec. 179) to a canonical key.
 */
import { sanitizeUnicode } from '../core/index.ts';
import type { AuthorityRecord } from './types.ts';

const IRC_PREFIX_RE = /^(?:26\s*u\.?s\.?c\.?a?\.?|i\.?r\.?c\.?|internal\s+revenue\s+code|sec(?:tion)?\.?)\s*§?\s*([0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const BARE_SECTION_RE = /^§\s*([0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const PROP_TREAS_REG_RE = /^(?:prop(?:osed)?\.?)\s+(?:26\s*c\.?f\.?r\.?|treas(?:ury)?\.?\s*reg(?:s|ulation)?\.?)\s*§?\s*([0-9]+\.[0-9]+[a-z0-9()]*-[0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const TREAS_REG_RE = /^(?:26\s*c\.?f\.?r\.?|treas(?:ury)?\.?\s*reg(?:s|ulation)?\.?)\s*§?\s*([0-9]+\.[0-9]+[a-z0-9()]*-[0-9]+[a-z]?(?:\([a-z0-9]+\))*)$/i;
const REV_RUL_RE = /^rev(?:enue)?\.?\s*rul(?:ing)?\.?\s*([0-9]{2,4}-[0-9]+)$/i;
const REV_PROC_RE = /^rev(?:enue)?\.?\s*proc(?:edure)?\.?\s*([0-9]{2,4}-[0-9]+)$/i;
const IRS_PUB_RE = /^(?:irs\s+)?pub(?:lication)?\.?\s*([0-9]+(?:-[0-9A-Za-z]+)?[A-Za-z]?)$/i;
const NOTICE_RE = /^(?:irs\s+)?notice\s+([0-9]{4}-[0-9]{1,3})$/i;
const PLR_RE = /^(?:plr|priv(?:ate)?\.?\s*ltr\.?\s*rul(?:ing)?\.?)\s*([0-9]{7,10})$/i;
const CCA_RE = /^(?:cca|chief\s+counsel\s+advice)\s*([0-9]{7,10})$/i;
const TAM_RE = /^(?:tam|t\.?a\.?m\.?|technical\s+advice(?:\s+memorandum)?)\s*([0-9]{6,10})$/i;
const CIRC_RE = /^(?:(?:irs\s+)?circular\s*230|31\s*c\.?f\.?r\.?)\s*§?\s*(10\.[0-9]{1,2})$/i;
const LA_STATUTE_RE = /^(?:la\.?\s*)?r\.?s\.?\s*([0-9]+:[0-9]+(?:\.[0-9]+)?(?:\([a-z0-9]+\))*)$/i;
const LA_BULLETIN_RE = /^(?:la\.?|ldr)\s*(?:bulletin|rib|it-?540b)\s*([a-z0-9.-]+)?$/i;
const TC_MEMO_RE = /^(?:t\.?c\.?\s*memo\.?|tax\s+court\s+memo\.?)\s*([0-9]{4}-[0-9]+)$/i;
const TC_REG_RE = /^([0-9]{1,3})\s*t\.?c\.?\s*([0-9]{1,4})$/i;
const CASE_RE = /^([0-9]{1,4})\s*(u\.s\.|s\.\s*ct\.|f\.2d|f\.3d|f\.4th)\s*([0-9]{1,4})$/i;
const ASC_RE = /^(?:fasb\s+)?asc\s*([0-9]{3}(?:-[0-9]{2}){0,3})$/i;
const AUC_RE = /^au-?c\s*§?\s*([0-9]{3})$/i;
const ARC_RE = /^ar-?c\s*§?\s*([0-9]{2,3})$/i;
const DC_CODE_RE = /^d\.?c\.?\s*code\s*§?\s*([0-9]+-[0-9]+(?:\.[0-9]+)*)$/i;
const STATE_RE = /^(?:([a-z]{2})|([a-z][a-z.]{1,14}))\s+(?:rev\.?\s*&\s*tax\.?\s*code|tax\s+law|tax\s+code|compiled\s+stat(?:utes)?\.?|stat(?:utes)?\.?|code)\s*§?\s*([0-9]+(?:-[0-9]+)?(?:\.[0-9]+)*(?::[0-9]+)?(?:\([a-z0-9]+\))*)$/i;

function upperSectionSuffix(code: string): string {
  const match = /^([0-9]+)([a-z])(.*)$/i.exec(code);
  if (match === null) return code;
  return `${match[1]}${(match[2] ?? '').toUpperCase()}${match[3] ?? ''}`;
}

function collapseSpaces(raw: string): string {
  return sanitizeUnicode(raw).replace(/\s+/g, ' ').trim();
}

function canonReporter(raw: string): string {
  const compact = raw.replace(/\s+/g, '').toLowerCase();
  if (compact === 'u.s.' || compact === 'us') return 'U.S.';
  if (compact === 's.ct.' || compact === 's.ct') return 'S. Ct.';
  if (compact === 'f.2d') return 'F.2d';
  if (compact === 'f.3d') return 'F.3d';
  return 'F.4th';
}

function matchTreasuryReg(clean: string): string | null {
  const proposed = PROP_TREAS_REG_RE.exec(clean);
  if (proposed !== null) return `Prop. Treas. Reg. §${proposed[1]}`;
  const reg = TREAS_REG_RE.exec(clean);
  if (reg !== null) return `Treas. Reg. §${reg[1]}`;
  return null;
}

function matchFederalCitation(clean: string): string | null {
  const treas = matchTreasuryReg(clean);
  if (treas !== null) return treas;
  const circ = CIRC_RE.exec(clean);
  if (circ !== null) return `Circular 230 §${circ[1]}`;
  const irc = IRC_PREFIX_RE.exec(clean) ?? BARE_SECTION_RE.exec(clean);
  if (irc !== null) return `IRC §${upperSectionSuffix(irc[1] ?? '')}`;
  const rul = REV_RUL_RE.exec(clean);
  if (rul !== null) return `Rev. Rul. ${rul[1]}`;
  const proc = REV_PROC_RE.exec(clean);
  if (proc !== null) return `Rev. Proc. ${proc[1]}`;
  return matchIrsAdmin(clean);
}

function matchIrsAdmin(clean: string): string | null {
  const notice = NOTICE_RE.exec(clean);
  if (notice !== null) return `Notice ${notice[1]}`;
  const plr = PLR_RE.exec(clean);
  if (plr !== null) return `PLR ${plr[1]}`;
  const cca = CCA_RE.exec(clean);
  if (cca !== null) return `CCA ${cca[1]}`;
  const tam = TAM_RE.exec(clean);
  if (tam !== null) return `TAM ${tam[1]}`;
  const pub = IRS_PUB_RE.exec(clean);
  if (pub !== null) return `IRS Pub. ${(pub[1] ?? '').toUpperCase()}`;
  return null;
}

function matchCourtsAndStandards(clean: string): string | null {
  const memo = TC_MEMO_RE.exec(clean);
  if (memo !== null) return `T.C. Memo. ${memo[1]}`;
  const tc = TC_REG_RE.exec(clean);
  if (tc !== null) return `${tc[1]} T.C. ${tc[2]}`;
  const cse = CASE_RE.exec(clean);
  if (cse !== null) return `${cse[1]} ${canonReporter(cse[2] ?? '')} ${cse[3]}`;
  const asc = ASC_RE.exec(clean);
  if (asc !== null) return `ASC ${asc[1]}`;
  const auc = AUC_RE.exec(clean);
  if (auc !== null) return `AU-C §${auc[1]}`;
  const arc = ARC_RE.exec(clean);
  if (arc !== null) return `AR-C §${arc[1]}`;
  return null;
}

function matchLouisianaCitation(clean: string): string | null {
  const la = LA_STATUTE_RE.exec(clean);
  if (la !== null) return `LA R.S. ${la[1]}`;
  const bul = LA_BULLETIN_RE.exec(clean);
  if (bul === null) return null;
  const suffix = (bul[1] ?? '').trim().toUpperCase();
  return suffix.length > 0 ? `LA LDR ${suffix}` : 'LA LDR IT-540B';
}

function matchStateCitation(clean: string): string | null {
  const louisiana = matchLouisianaCitation(clean);
  if (louisiana !== null) return louisiana;
  const dc = DC_CODE_RE.exec(clean);
  if (dc !== null) return `DC Code §${dc[1]}`;
  const st = STATE_RE.exec(clean);
  if (st === null) return null;
  const code = (st[1] ?? st[2] ?? '').replace(/\./g, '').slice(0, 2).toUpperCase();
  return `${code} Stat. §${st[3]}`;
}

/** Normalize a tax citation string to its canonical form. */
export function normalizeCitation(raw: string): string {
  const clean = collapseSpaces(raw);
  if (clean.length === 0) return '';
  return matchFederalCitation(clean) ?? matchCourtsAndStandards(clean) ?? matchStateCitation(clean) ?? clean;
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

const SUBSECTION_RE = /\([a-z0-9]+\)/i;

function listedSubsection(parent: AuthorityRecord, citedNorm: string): boolean {
  const listed: readonly string[] = Array.isArray(parent.verifiedSubsections) ? parent.verifiedSubsections : [];
  if (listed.length === 0) return false;
  return listed.some((item) => normalizeCitation(item) === citedNorm || item === citedNorm);
}

/**
 * Fail-closed subsection matching. A cited subsection verifies only when an
 * exact record exists or the parent record lists that subsection as verified.
 */
export function recordMatchesCitation(rec: AuthorityRecord, citedNorm: string): boolean {
  if (rec.normalizedCitation === citedNorm) return true;
  if (!SUBSECTION_RE.test(citedNorm)) return false;
  if (rec.normalizedCitation !== baseCitation(citedNorm)) return false;
  return listedSubsection(rec, citedNorm);
}

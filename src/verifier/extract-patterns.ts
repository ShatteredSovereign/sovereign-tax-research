/**
 * Linear-time, ReDoS-safe citation pattern table (FM-013).
 * Quantifiers are bounded; nested unbounded repeats are forbidden.
 */

/** One compiled extractor pattern. */
export interface PatternSpec {
  readonly re: RegExp;
}

/** Ordered citation patterns; earlier patterns win overlapping spans. */
export const CITATION_PATTERNS: readonly PatternSpec[] = [
  { re: /\b(?:Prop(?:osed)?\.?)\s+(?:26\s*C\.?F\.?R\.?|Treas(?:ury)?\.?\s*Reg(?:s|ulation)?\.?)\s*§?\s*[0-9]{1,3}\.[0-9]{1,4}[a-z0-9()]{0,12}-[0-9]{1,3}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/gi },
  { re: /\b(?:26\s*C\.?F\.?R\.?|Treas(?:ury)?\.?\s*Reg(?:s|ulation)?\.?)\s*§?\s*[0-9]{1,3}\.[0-9]{1,4}[a-z0-9()]{0,12}-[0-9]{1,3}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/gi },
  { re: /\b(?:Circular\s*230|31\s*C\.?F\.?R\.?)\s*§?\s*10\.[0-9]{1,2}\b/gi },
  { re: /\b(?:26\s*U\.?S\.?C\.?A?\.?|I\.?R\.?C\.?|Sec(?:tion)?\.?)\s*§?\s*[0-9]{1,5}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/gi },
  { re: /\bRev(?:enue)?\.?\s*(?:Rul(?:ing)?|Proc(?:edure)?)\.?\s*[0-9]{2,4}-[0-9]{1,4}/gi },
  { re: /\b(?:IRS\s+)?Notice\s+[0-9]{4}-[0-9]{1,3}\b/gi },
  { re: /\b(?:PLR|Priv(?:ate)?\.?\s*Ltr\.?\s*Rul(?:ing)?\.?)\s*[0-9]{7,10}\b/gi },
  { re: /\b(?:CCA|Chief\s+Counsel\s+Advice)\s*[0-9]{7,10}\b/gi },
  { re: /\b(?:TAM|T\.A\.M\.|Technical\s+Advice(?:\s+Memorandum)?)\s*[0-9]{6,10}\b/gi },
  { re: /\b(?:IRS\s+)?Pub(?:lication)?\.?\s*[0-9]{1,4}(?:-[A-Za-z0-9]+|[A-Za-z])?\b/gi },
  { re: /\bT\.?C\.?\s*Memo\.?\s*[0-9]{4}-[0-9]{1,4}/gi },
  { re: /\b[0-9]{1,3}\s+T\.C\.\s+[0-9]{1,4}\b/g },
  { re: /\b[0-9]{1,4}\s+(?:U\.S\.|S\.\s*Ct\.|F\.2d|F\.3d|F\.4th)\s+[0-9]{1,4}\b/g },
  { re: /\b(?:FASB\s+)?ASC\s+[0-9]{3}(?:-[0-9]{2}){0,3}\b/gi },
  { re: /\bAU-?C\s*§?\s*[0-9]{3}\b/gi },
  { re: /\bAR-?C\s*§?\s*[0-9]{2,3}\b/gi },
  { re: /\b(?:LA\.?\s*)?R\.?S\.?\s*[0-9]{1,3}:[0-9]{1,4}(?:\.[0-9]{1,3})?(?:\([a-z0-9]{1,6}\)){0,3}/gi },
  { re: /\b(?:LA\.?|LDR)\s+(?:LDR\s+)?IT-?540B\b/gi },
  { re: /\bD\.?C\.?\s*Code\s*§?\s*[0-9]{1,3}-[0-9]{1,4}(?:\.[0-9]{1,4}){0,3}\b/gi },
  { re: /\b(?:[A-Z]{2}|[A-Z][A-Za-z.]{1,14})\s+(?:Rev\.?\s*&\s*Tax\.?\s*Code|Tax\s+Law|Tax\s+Code|Stat(?:utes)?\.?|Code)\s*§?\s*[0-9]{1,5}(?:-[0-9]{1,4})?(?:\.[0-9]{1,4}){0,3}(?::[0-9]{1,4})?(?:\([a-z0-9]{1,6}\)){0,3}/g },
  { re: /§\s*[0-9]{1,5}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/g },
];

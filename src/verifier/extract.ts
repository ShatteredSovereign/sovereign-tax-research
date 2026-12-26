/**
 * Linear-time, ReDoS-safe tax citation extractor (FM-013).
 */
import { sanitizeUnicode } from '../core/index.ts';
import { normalizeCitation } from '../corpus/index.ts';
import type { ExtractedCitation } from './types.ts';

const MAX_MEMO_CHARS = 500_000;

interface PatternSpec {
  readonly re: RegExp;
}

const CITATION_PATTERNS: readonly PatternSpec[] = [
  { re: /\b(?:26\s*C\.?F\.?R\.?|Treas(?:ury)?\.?\s*Reg(?:s|ulation)?\.?)\s*§?\s*[0-9]{1,3}\.[0-9]{1,4}[a-z]?-[0-9]{1,3}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/gi },
  { re: /\b(?:26\s*U\.?S\.?C\.?A?\.?|I\.?R\.?C\.?|Sec(?:tion)?\.?)\s*§?\s*[0-9]{1,5}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/gi },
  { re: /§\s*[0-9]{1,5}[a-z]?(?:\([a-z0-9]{1,6}\)){0,4}/g },
  { re: /\bRev(?:enue)?\.?\s*(?:Rul(?:ing)?|Proc(?:edure)?)\.?\s*[0-9]{2,4}-[0-9]{1,4}/gi },
  { re: /\b(?:IRS\s+)?Pub(?:lication)?\.?\s*[0-9]{1,4}[a-z]?/gi },
  { re: /\bT\.?C\.?\s*Memo\.?\s*[0-9]{4}-[0-9]{1,4}/gi },
  { re: /\b(?:LA\.?\s*)?R\.?S\.?\s*[0-9]{1,3}:[0-9]{1,4}(?:\.[0-9]{1,3})?(?:\([a-z0-9]{1,6}\)){0,3}/gi },
  { re: /\b(?:LA\.?|LDR)\s+(?:LDR\s+)?IT-?540B\b/gi },
];

interface Span {
  readonly start: number;
  readonly end: number;
  readonly raw: string;
}

function overlapsExisting(spans: readonly Span[], start: number, end: number): boolean {
  for (const s of spans) {
    if (start < s.end && end > s.start) return true;
  }
  return false;
}

function collectPatternSpans(text: string, re: RegExp, spans: Span[]): void {
  re.lastIndex = 0;
  let match = re.exec(text);
  while (match !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;
    if (!overlapsExisting(spans, start, end)) {
      spans.push({ start, end, raw });
    }
    match = re.exec(text);
  }
}

/** Extract all primary-authority citations from draft memo text in document order. */
export function extractCitations(memoText: string): ExtractedCitation[] {
  const clean = sanitizeUnicode(memoText).slice(0, MAX_MEMO_CHARS);
  const spans: Span[] = [];
  for (const spec of CITATION_PATTERNS) {
    collectPatternSpans(clean, spec.re, spans);
  }
  spans.sort((a, b) => a.start - b.start);
  const seen = new Set<string>();
  const out: ExtractedCitation[] = [];
  for (const s of spans) {
    const normalized = normalizeCitation(s.raw);
    if (normalized.length === 0 || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push({ raw: s.raw.trim(), normalized, index: s.start });
  }
  return out;
}

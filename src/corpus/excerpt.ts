/**
 * Deterministic highlighted match excerpts for BM25 hits.
 */
const EXCERPT_RADIUS = 80;
const MAX_HIGHLIGHTS = 6;

function firstMatchIndex(lower: string, matchedTerms: readonly string[]): number {
  let at = -1;
  for (const term of matchedTerms) {
    const idx = lower.indexOf(term.toLowerCase());
    if (idx === -1) continue;
    if (at === -1 || idx < at) at = idx;
  }
  return at;
}

/** Build a short excerpt around the first matched term and collect highlight tokens. */
export function buildExcerpt(body: string, matchedTerms: readonly string[]): { excerpt: string; highlights: readonly string[] } {
  const at = firstMatchIndex(body.toLowerCase(), matchedTerms);
  const start = at === -1 ? 0 : Math.max(0, at - EXCERPT_RADIUS);
  const end = Math.min(body.length, (at === -1 ? 0 : at) + EXCERPT_RADIUS);
  const excerpt = `${start > 0 ? '...' : ''}${body.slice(start, end)}${end < body.length ? '...' : ''}`;
  const highlights = matchedTerms.slice(0, MAX_HIGHLIGHTS);
  return { excerpt, highlights };
}

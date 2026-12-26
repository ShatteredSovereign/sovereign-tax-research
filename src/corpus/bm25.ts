/**
 * Deterministic BM25 index and tax-citation-aware search over primary authorities.
 */
import { sanitizeUnicode } from '../core/index.ts';
import { baseCitation, normalizeCitation, normalizeFormLine } from './normalize.ts';
import type { AuthorityRecord, CorpusSearchOptions, CorpusSearchResult } from './types.ts';

const BM25_K1 = 1.5;
const BM25_B = 0.75;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const EXACT_CITATION_BOOST = 25;

const STOP_WORDS: ReadonlySet<string> = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'under', 'into', 'are', 'was', 'were',
]);

const WORD_SPLIT_RE = /[^a-z0-9:]+/;

/** Tokenize text deterministically into lowercase terms. */
export function tokenizeText(raw: string): string[] {
  const clean = sanitizeUnicode(raw).toLowerCase();
  return clean.split(WORD_SPLIT_RE).filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

interface IndexedDoc {
  readonly record: AuthorityRecord;
  readonly tf: ReadonlyMap<string, number>;
  readonly length: number;
}

function buildDocStats(record: AuthorityRecord): IndexedDoc {
  const combined = [
    record.citation,
    record.normalizedCitation,
    record.title,
    record.title,
    record.body,
    record.formLines.join(' '),
  ].join(' ');
  const terms = tokenizeText(combined);
  const tf = new Map<string, number>();
  for (const t of terms) {
    tf.set(t, (tf.get(t) ?? 0) + 1);
  }
  return { record, tf, length: terms.length };
}

function matchesFilter(record: AuthorityRecord, opts: CorpusSearchOptions): boolean {
  if (opts.taxYear !== undefined && record.taxYear !== opts.taxYear) return false;
  if (opts.jurisdiction !== undefined && record.jurisdiction !== opts.jurisdiction.toUpperCase()) return false;
  if (opts.kind !== undefined && record.kind !== opts.kind) return false;
  return true;
}

/** Deterministic in-memory BM25 index over primary authorities. */
export class Bm25Index {
  private readonly docs: IndexedDoc[];
  private readonly df: ReadonlyMap<string, number>;
  private readonly avgLen: number;

  constructor(records: readonly AuthorityRecord[]) {
    this.docs = records.map(buildDocStats);
    const df = new Map<string, number>();
    let totalLen = 0;
    for (const d of this.docs) {
      totalLen += d.length;
      for (const term of d.tf.keys()) {
        df.set(term, (df.get(term) ?? 0) + 1);
      }
    }
    this.df = df;
    this.avgLen = this.docs.length === 0 ? 1 : totalLen / this.docs.length;
  }

  /** Execute a BM25 + normalized-citation query. */
  search(query: string, opts: CorpusSearchOptions = {}): CorpusSearchResult[] {
    const normQuery = normalizeCitation(query);
    const baseQuery = baseCitation(normQuery);
    const qTerms = Array.from(new Set(tokenizeText(`${query} ${normQuery}`)));
    const limit = clampLimit(opts.limit);
    const results: CorpusSearchResult[] = [];
    for (const doc of this.docs) {
      if (!matchesFilter(doc.record, opts)) continue;
      const scored = this.scoreDoc(doc, qTerms, normQuery, baseQuery);
      if (scored !== null) results.push(scored);
    }
    results.sort(compareResults);
    return results.slice(0, limit);
  }

  private scoreDoc(
    doc: IndexedDoc,
    qTerms: readonly string[],
    normQuery: string,
    baseQuery: string,
  ): CorpusSearchResult | null {
    const exact =
      normQuery.length > 0 &&
      (doc.record.normalizedCitation === normQuery || doc.record.normalizedCitation === baseQuery);
    let score = exact ? EXACT_CITATION_BOOST : 0;
    const matchedTerms: string[] = [];
    for (const term of qTerms) {
      const freq = doc.tf.get(term);
      if (freq === undefined) continue;
      matchedTerms.push(term);
      score += this.termBm25(term, freq, doc.length);
    }
    if (score <= 0) return null;
    return { authority: doc.record, score: Number(score.toFixed(4)), exactCitationMatch: exact, matchedTerms };
  }

  private termBm25(term: string, freq: number, docLen: number): number {
    const n = this.docs.length;
    const dfVal = this.df.get(term) ?? 0;
    const idf = Math.log(1 + (n - dfVal + 0.5) / (dfVal + 0.5));
    const denom = freq + BM25_K1 * (1 - BM25_B + BM25_B * (docLen / this.avgLen));
    return idf * ((freq * (BM25_K1 + 1)) / denom);
  }
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.max(1, Math.min(MAX_LIMIT, Math.floor(limit)));
}

function compareResults(a: CorpusSearchResult, b: CorpusSearchResult): number {
  if (a.exactCitationMatch !== b.exactCitationMatch) return a.exactCitationMatch ? -1 : 1;
  if (b.score !== a.score) return b.score - a.score;
  return a.authority.id.localeCompare(b.authority.id);
}

/** Find all authorities mapped to a given tax form line (e.g. "1040:L13", "LA-IT540:L10"). */
export function findAuthoritiesForFormLine(
  records: readonly AuthorityRecord[],
  formLine: string,
  taxYear?: number,
): AuthorityRecord[] {
  const target = normalizeFormLine(formLine);
  if (target.length === 0) return [];
  return records
    .filter((r) => (taxYear === undefined || r.taxYear === taxYear) && r.formLines.includes(target))
    .sort((a, b) => a.normalizedCitation.localeCompare(b.normalizedCitation));
}

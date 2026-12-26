/**
 * Fail-closed deterministic citation verifier against a local CorpusStore (FM-020).
 */
import { assertTaxYear } from '../core/index.ts';
import type { AuthorityRecord, CorpusStore } from '../corpus/index.ts';
import { extractCitations } from './extract.ts';
import type { CitationFinding, ExtractedCitation, MemoVerificationResult } from './types.ts';

function isEffectiveForYear(rec: AuthorityRecord, taxYear: number): boolean {
  if (rec.effectiveTo === null) return true;
  return rec.effectiveTo >= `${taxYear}-01-01`;
}

function makeStaleFinding(cite: ExtractedCitation, exact: AuthorityRecord | null, taxYear: number, years: readonly number[]): CitationFinding {
  const uniqueYears = Array.from(new Set(years)).sort((a, b) => a - b);
  return {
    raw: cite.raw,
    normalized: cite.normalized,
    status: 'stale_tax_year',
    authorityId: exact !== null ? exact.id : null,
    authoritySha256: exact !== null ? exact.sha256 : null,
    authorityTitle: exact !== null ? exact.title : null,
    availableYears: uniqueYears,
    message: `Citation ${cite.normalized} is stale or superseded for TY ${taxYear} (corpus years: ${uniqueYears.join(', ')})`,
  };
}

function verifyOne(cite: ExtractedCitation, corpus: CorpusStore, taxYear: number): CitationFinding {
  const exact = corpus.findByCitation(cite.normalized, taxYear);
  if (exact !== null && isEffectiveForYear(exact, taxYear)) {
    return {
      raw: cite.raw,
      normalized: cite.normalized,
      status: 'verified',
      authorityId: exact.id,
      authoritySha256: exact.sha256,
      authorityTitle: exact.title,
      availableYears: [exact.taxYear],
      message: `Verified verbatim against ${exact.id} (TY ${taxYear})`,
    };
  }
  const otherYears = corpus.findAllYearsForCitation(cite.normalized).map((r) => r.taxYear);
  if (otherYears.length > 0) return makeStaleFinding(cite, exact, taxYear, otherYears);
  return {
    raw: cite.raw,
    normalized: cite.normalized,
    status: 'unverified',
    authorityId: null,
    authoritySha256: null,
    authorityTitle: null,
    availableYears: [],
    message: `Unverified citation: ${cite.normalized} not found in local primary-authority corpus`,
  };
}

/**
 * Verify every citation in a draft memo or BYOK AI synthesis against the local corpus.
 * Fails closed (verified: false) when any citation is missing/stale or when no citations are present.
 */
export function verifyMemoCitations(
  memoText: string,
  corpus: CorpusStore,
  taxYear: number,
): MemoVerificationResult {
  const year = assertTaxYear(taxYear, 'taxYear');
  const extracted = extractCitations(memoText);
  if (extracted.length === 0) {
    return {
      verified: false,
      taxYear: year,
      totalCitations: 0,
      verifiedCount: 0,
      staleCount: 0,
      unverifiedCount: 0,
      reason: 'NO_CITATIONS_FOUND',
      findings: [],
    };
  }
  const findings = extracted.map((c) => verifyOne(c, corpus, year));
  const verifiedCount = findings.filter((f) => f.status === 'verified').length;
  const staleCount = findings.filter((f) => f.status === 'stale_tax_year').length;
  const unverifiedCount = findings.filter((f) => f.status === 'unverified').length;
  const verified = staleCount === 0 && unverifiedCount === 0;
  return {
    verified,
    taxYear: year,
    totalCitations: findings.length,
    verifiedCount,
    staleCount,
    unverifiedCount,
    reason: verified ? 'ALL_VERIFIED' : 'UNVERIFIED_OR_STALE_CITATIONS',
    findings,
  };
}

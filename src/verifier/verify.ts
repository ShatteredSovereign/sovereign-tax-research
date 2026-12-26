/**
 * Fail-closed deterministic citation verifier against a local CorpusStore (FM-020).
 * Citator status and multi-year tax-year resolution produce structured diagnostics.
 */
import { assertTaxYear } from '../core/index.ts';
import type { AuthorityRecord, CorpusStore } from '../corpus/index.ts';
import { IRS_PUB_NON_BINDING_LABEL } from '../corpus/types.ts';
import { appliesToTaxYear, snapshotWarning } from '../corpus/temporal.ts';
import { isCitatorWarning, isFailClosedCitator } from '../corpus/types.ts';
import { extractCitations } from './extract.ts';
import type { CitationFinding, ExtractedCitation, MemoVerificationResult } from './types.ts';

function recField<T>(rec: AuthorityRecord | null, pick: (r: AuthorityRecord) => T): T | null {
  return rec === null ? null : pick(rec);
}

function findingLabel(rec: AuthorityRecord | null): string | null {
  if (rec === null) return null;
  if (rec.contentKind === 'metadata_only') return 'Reference index only; full text not in corpus.';
  if (rec.kind === 'irs_pub') return IRS_PUB_NON_BINDING_LABEL;
  return rec.bindingLabel;
}

function findingBase(cite: ExtractedCitation, rec: AuthorityRecord | null, years: readonly number[]): Omit<CitationFinding, 'status' | 'message'> {
  return {
    raw: cite.raw,
    normalized: cite.normalized,
    authorityId: recField(rec, (r) => r.id),
    authoritySha256: recField(rec, (r) => r.sha256),
    authorityTitle: recField(rec, (r) => r.title),
    availableYears: Array.from(new Set(years)).sort((a, b) => a - b),
    citatorStatus: recField(rec, (r) => r.citatorStatus),
    supersededBy: recField(rec, (r) => r.supersededBy),
    citatorNotes: recField(rec, (r) => r.citatorNotes),
    snapshotWarning: null,
    label: findingLabel(rec),
  };
}

function citatorAwareFinding(
  cite: ExtractedCitation,
  exact: AuthorityRecord,
  years: readonly number[],
  taxYear: number,
): CitationFinding {
  if (isFailClosedCitator(exact.citatorStatus)) {
    const status = exact.citatorStatus === 'obsoleted' ? 'obsoleted' : 'superseded';
    const extra = exact.supersededBy !== null ? `; superseded by ${exact.supersededBy}` : '';
    return {
      ...findingBase(cite, exact, years),
      status,
      message: `Citation ${cite.normalized} is ${exact.citatorStatus} for TY ${taxYear}${extra}`,
    };
  }
  if (isCitatorWarning(exact.citatorStatus)) {
    const extra = exact.citatorNotes !== null ? `: ${exact.citatorNotes}` : '';
    return {
      ...findingBase(cite, exact, years),
      status: 'citator_flagged',
      message: `Citation ${cite.normalized} verified for TY ${taxYear} with citator flag ${exact.citatorStatus}${extra}`,
    };
  }
  const warn = snapshotWarning(exact, taxYear);
  return {
    ...findingBase(cite, exact, [exact.taxYear]),
    snapshotWarning: warn,
    status: 'verified',
    message: warn === null
      ? `Verified verbatim against ${exact.id} (TY ${taxYear})`
      : `Verified verbatim against ${exact.id} (TY ${taxYear}). ${warn}`,
  };
}

function verifyOne(cite: ExtractedCitation, corpus: CorpusStore, taxYear: number): CitationFinding {
  const exact = corpus.findByCitation(cite.normalized, taxYear);
  const years = corpus.findAllYearsForCitation(cite.normalized).map((r) => r.taxYear);
  if (exact !== null && appliesToTaxYear(exact, taxYear)) {
    return citatorAwareFinding(cite, exact, years, taxYear);
  }
  if (years.length > 0) {
    const successor = cite.normalized === 'Rev. Proc. 2024-40' && taxYear === 2026
      ? '; TY 2026 inflation adjustments are in Rev. Proc. 2025-32'
      : '';
    return {
      ...findingBase(cite, exact, years),
      status: 'stale_tax_year',
      message: `Citation ${cite.normalized} is stale or missing for TY ${taxYear} (corpus years: ${Array.from(new Set(years)).sort((a, b) => a - b).join(', ')})${successor}`,
    };
  }
  return {
    ...findingBase(cite, null, []),
    status: 'unverified',
    message: `Unverified citation: ${cite.normalized} not found in local primary-authority corpus`,
  };
}

function countStatus(findings: readonly CitationFinding[], status: CitationFinding['status']): number {
  return findings.filter((f) => f.status === status).length;
}

/**
 * Verify every citation in a draft memo or BYOK AI synthesis against the local corpus.
 * Fails closed when any citation is missing, stale, superseded, or obsoleted, or when none are present.
 * Modified / sunset authorities verify with citator_flagged warnings.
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
      verified: false, taxYear: year, totalCitations: 0, verifiedCount: 0, staleCount: 0,
      unverifiedCount: 0, citatorFailCount: 0, warningCount: 0, reason: 'NO_CITATIONS_FOUND', findings: [],
    };
  }
  const findings = extracted.map((c) => verifyOne(c, corpus, year));
  const verifiedCount = countStatus(findings, 'verified') + countStatus(findings, 'citator_flagged');
  const staleCount = countStatus(findings, 'stale_tax_year');
  const unverifiedCount = countStatus(findings, 'unverified');
  const citatorFailCount = countStatus(findings, 'superseded') + countStatus(findings, 'obsoleted');
  const warningCount = countStatus(findings, 'citator_flagged');
  const verified = staleCount === 0 && unverifiedCount === 0 && citatorFailCount === 0;
  return {
    verified, taxYear: year, totalCitations: findings.length, verifiedCount, staleCount,
    unverifiedCount, citatorFailCount, warningCount,
    reason: verified ? 'ALL_VERIFIED' : 'UNVERIFIED_OR_STALE_CITATIONS',
    findings,
  };
}

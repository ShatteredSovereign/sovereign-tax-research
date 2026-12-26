import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CorpusStore } from '../src/corpus/index.ts';
import { extractCitations, verifyMemoCitations } from '../src/verifier/index.ts';

describe('deterministic citation verifier (fail-closed)', () => {
  it('verifies valid memos referencing federal, reg, ruling, and Louisiana citations', () => {
    const corpus = new CorpusStore(undefined, true);
    const memo = [
      'Under 26 U.S.C. 179(b)(1) and Treas. Reg. §1.162-1, the equipment qualifies.',
      'For Louisiana purposes, LA R.S. 47:32 imposes the Act 11 flat rate, and Rev. Proc. 2025-32 sets thresholds.',
    ].join(' ');
    const extracted = extractCitations(memo);
    assert.equal(extracted.length, 4);

    const res = verifyMemoCitations(memo, corpus, 2026);
    assert.equal(res.verified, true);
    assert.equal(res.reason, 'ALL_VERIFIED');
    assert.equal(res.verifiedCount, 4);
    assert.equal(res.unverifiedCount, 0);
    assert.equal(res.staleCount, 0);
  });

  it('fails closed on hallucinated or unverified citations', () => {
    const corpus = new CorpusStore(undefined, true);
    const memo = 'Client relies on IRC §162 and fabricated IRC §99999 for a 100% yacht deduction.';
    const res = verifyMemoCitations(memo, corpus, 2026);
    assert.equal(res.verified, false);
    assert.equal(res.reason, 'UNVERIFIED_OR_STALE_CITATIONS');
    assert.equal(res.verifiedCount, 1);
    assert.equal(res.unverifiedCount, 1);
    const bad = res.findings.find((f) => f.normalized === 'IRC §99999');
    assert.equal(bad?.status, 'unverified');
  });

  it('fails closed on stale/superseded tax-year citations and expired effectiveTo', () => {
    const corpus = new CorpusStore(undefined, true);
    const isolated = new CorpusStore(undefined, false);
    isolated.upsert({
      id: 'us-irc-179-2024',
      kind: 'irc_section',
      citation: 'IRC §179',
      jurisdiction: 'US',
      taxYear: 2024,
      effectiveFrom: '2024-01-01',
      effectiveTo: '2024-12-31',
      title: 'Section 179 (2024)',
      body: 'Prior-year 2024 dollar limits.',
    });
    const resStale = verifyMemoCitations('Applying IRC §179 limits.', isolated, 2025);
    assert.equal(resStale.verified, false);
    assert.equal(resStale.staleCount, 1);
    assert.deepEqual(resStale.findings[0]!.availableYears, [2024]);

    const rpStale = verifyMemoCitations('Thresholds per Rev. Proc. 2024-40.', corpus, 2026);
    assert.equal(rpStale.verified, false);
    assert.equal(rpStale.findings[0]!.status, 'stale_tax_year');
    assert.ok(rpStale.findings[0]!.message.includes('Rev. Proc. 2025-32'));

    corpus.upsert({
      id: 'us-irc-999-2026',
      kind: 'irc_section',
      citation: 'IRC §999',
      jurisdiction: 'US',
      taxYear: 2026,
      effectiveFrom: '2020-01-01',
      effectiveTo: '2025-12-31',
      title: 'Expired section',
      body: 'Repealed before 2026.',
    });
    const resExpired = verifyMemoCitations('Citing IRC §999.', corpus, 2026);
    assert.equal(resExpired.verified, false);
    assert.equal(resExpired.staleCount, 1);
  });

  it('fails closed when a memo contains zero citations', () => {
    const corpus = new CorpusStore(undefined, true);
    const res = verifyMemoCitations('Trust me, this deduction is totally fine.', corpus, 2026);
    assert.equal(res.verified, false);
    assert.equal(res.reason, 'NO_CITATIONS_FOUND');
    assert.equal(res.totalCitations, 0);
  });
});

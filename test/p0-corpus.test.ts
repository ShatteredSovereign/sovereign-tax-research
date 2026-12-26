import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CorpusStore, SEED_AUTHORITIES, normalizeCitation } from '../src/corpus/index.ts';
import { verifyMemoCitations } from '../src/verifier/index.ts';

describe('P0 seed corpus factual fixes and multi-year coverage', () => {
  it('corrects Cohan to the Second Circuit reporter cite and drops the fabricated T.C. Memo cite', () => {
    const corpus = new CorpusStore(undefined, true);
    const cohan = corpus.findByCitation('39 F.2d 540', 2026);
    assert.ok(cohan !== null);
    assert.equal(cohan.kind, 'federal_appellate');
    assert.equal(cohan.normalizedCitation, '39 F.2d 540');
    assert.ok(cohan.title.includes('Cohan v. Commissioner'));
    assert.ok(cohan.body.includes('Second Circuit'));
    assert.equal(corpus.findByCitation('T.C. Memo. 1930-1', 2026), null);
    assert.equal(SEED_AUTHORITIES.some((a) => a.citation === 'T.C. Memo. 1930-1'), false);
  });

  it('tags Rev. Proc. 2024-40 to TY2025 and ships Rev. Proc. 2025-32 for TY2026', () => {
    const corpus = new CorpusStore(undefined, true);
    const rp2025 = corpus.findByCitation('Rev. Proc. 2024-40', 2025);
    const rp2026wrong = corpus.findByCitation('Rev. Proc. 2024-40', 2026);
    const rp2026 = corpus.findByCitation('Rev. Proc. 2025-32', 2026);
    assert.ok(rp2025 !== null);
    assert.equal(rp2025.taxYear, 2025);
    assert.equal(rp2026wrong, null);
    assert.ok(rp2026 !== null);
    assert.equal(rp2026.taxYear, 2026);
    const stale = verifyMemoCitations('Thresholds from Rev. Proc. 2024-40.', corpus, 2026);
    assert.equal(stale.verified, false);
    assert.equal(stale.staleCount, 1);
    const ok = verifyMemoCitations('Thresholds from Rev. Proc. 2025-32.', corpus, 2026);
    assert.equal(ok.verified, true);
  });

  it('verifies TY2022-TY2025 memos against multi-year IRC seed records without stale_tax_year', () => {
    const corpus = new CorpusStore(undefined, true);
    for (const year of [2022, 2023, 2024, 2025, 2026]) {
      const res = verifyMemoCitations('Ordinary expenses under IRC §162 and IRC §199A.', corpus, year);
      assert.equal(res.verified, true, `TY${year} should verify, got ${res.reason}`);
      assert.equal(res.staleCount, 0);
    }
  });

  it('ships substantive multi-paragraph reference summaries rather than one-sentence paraphrases', () => {
    const corpus = new CorpusStore(undefined, true);
    const rec = corpus.findByCitation('IRC §199A', 2024);
    assert.ok(rec !== null);
    assert.ok(rec.body.length > 400);
    assert.ok(rec.body.includes('CPA REVIEW ITEM'));
    assert.ok(rec.body.includes('not official statutory'));
    assert.equal(rec.contentKind, 'reference_summary');
    assert.ok(corpus.listAll().length > 80);
    assert.ok(corpus.findByCitation('IRC §163(j)', 2023) !== null);
    assert.ok(corpus.findByCitation('ASC 842', 2026) !== null);
    assert.ok(corpus.findByCitation('AU-C §315', 2022) !== null);
    assert.ok(corpus.findByCitation('Circular 230 §10.37', 2025) !== null);
    assert.ok(corpus.findByCitation('DC Code §47-1806.03', 2026) !== null);
    assert.ok(corpus.findByCitation('IRC §1363', 2024) !== null);
    assert.ok(corpus.findByCitation('IRC §1364', 2024) !== null);
    assert.ok(corpus.findByCitation('IRC §1365', 2024) !== null);
    const groetzinger = corpus.findByCitation('480 U.S. 23', 2026);
    assert.ok(groetzinger !== null);
    assert.ok(groetzinger.body.includes('offering goods or services to others is not indispensable'));
    const dcMemo = verifyMemoCitations('District rates follow DC Code §47-1806.03.', corpus, 2025);
    assert.equal(dcMemo.verified, true);
  });

  it('normalizes the corrected Cohan reporter cite', () => {
    assert.equal(normalizeCitation('39 F.2d 540'), '39 F.2d 540');
    assert.equal(normalizeCitation('39 f.2d 540'), '39 F.2d 540');
  });
});

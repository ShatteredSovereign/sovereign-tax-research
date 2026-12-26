import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CorpusStore } from '../src/corpus/index.ts';
import { verifyMemoCitations } from '../src/verifier/index.ts';

describe('citator status in the fail-closed verifier', () => {
  it('fails closed when a memo cites an obsoleted publication', () => {
    const corpus = new CorpusStore(undefined, true);
    const res = verifyMemoCitations('Business expenses are summarized in IRS Pub. 535.', corpus, 2026);
    assert.equal(res.verified, false);
    assert.equal(res.citatorFailCount, 1);
    assert.equal(res.findings[0]!.status, 'obsoleted');
    assert.equal(res.findings[0]!.supersededBy, 'IRS Pub. 334');
  });

  it('flags modified authorities without treating them as silent good law', () => {
    const corpus = new CorpusStore(undefined, true);
    const res = verifyMemoCitations('Estimation under 39 F.2d 540.', corpus, 2025);
    assert.equal(res.verified, true);
    assert.equal(res.warningCount, 1);
    assert.equal(res.findings[0]!.status, 'citator_flagged');
    assert.equal(res.findings[0]!.citatorStatus, 'modified');
  });

  it('fails closed on an explicitly superseded imported authority', () => {
    const corpus = new CorpusStore(undefined, false);
    corpus.upsert({
      kind: 'rev_rul',
      citation: 'Rev. Rul. 70-1',
      jurisdiction: 'US',
      taxYear: 2026,
      effectiveFrom: '1970-01-01',
      effectiveTo: null,
      title: 'Superseded ruling fixture',
      body: 'Fixture ruling used only to test citator fail-closed behavior.',
      citatorStatus: 'superseded',
      supersededBy: 'Rev. Rul. 99-5',
    });
    const res = verifyMemoCitations('Relying on Rev. Rul. 70-1.', corpus, 2026);
    assert.equal(res.verified, false);
    assert.equal(res.findings[0]!.status, 'superseded');
  });
});

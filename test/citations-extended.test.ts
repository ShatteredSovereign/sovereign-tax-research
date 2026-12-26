import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeCitation } from '../src/corpus/index.ts';
import { extractCitations } from '../src/verifier/index.ts';

describe('extended citation extractor and normalizer', () => {
  it('extracts Tax Court, Circuit, SCOTUS, IRS admin, Circular 230, ASC, AU-C, AR-C, and state cites', () => {
    const memo = [
      'See 158 T.C. 1 and T.C. Memo. 2024-12.',
      'Compare 39 F.2d 540, 503 U.S. 79, and 480 U.S. 23.',
      'Notice 2018-76, PLR 202401001, CCA 201901001, TAM 200001001.',
      'Circular 230 §10.34 and 31 C.F.R. §10.22.',
      'ASC 606 and ASC 842-10, AU-C §200, AR-C §80.',
      'Cal. Rev. & Tax. Code §17041, N.Y. Tax Law §601, and DC Code §47-1806.03.',
      'Rev. Proc. 2025-32 and IRS Pub. 15-T.',
    ].join(' ');
    const extracted = extractCitations(memo);
    const norms = extracted.map((c) => c.normalized);
    for (const expected of [
      '158 T.C. 1', 'T.C. Memo. 2024-12', '39 F.2d 540', '503 U.S. 79', '480 U.S. 23',
      'Notice 2018-76', 'PLR 202401001', 'CCA 201901001', 'TAM 200001001',
      'Circular 230 §10.34', 'Circular 230 §10.22', 'ASC 606', 'ASC 842-10',
      'AU-C §200', 'AR-C §80', 'Rev. Proc. 2025-32', 'IRS Pub. 15-T',
      'DC Code §47-1806.03',
    ]) {
      assert.ok(norms.includes(expected), `missing ${expected} in ${norms.join(', ')}`);
    }
    assert.ok(norms.some((n) => n.includes('17041')));
    assert.ok(norms.some((n) => n.includes('601')));
  });

  it('normalizes new citation families to canonical keys', () => {
    assert.equal(normalizeCitation('158 T.C. 1'), '158 T.C. 1');
    assert.equal(normalizeCitation('Notice 2018-76'), 'Notice 2018-76');
    assert.equal(normalizeCitation('Circular 230 §10.35'), 'Circular 230 §10.35');
    assert.equal(normalizeCitation('ASC 740'), 'ASC 740');
    assert.equal(normalizeCitation('AU-C 330'), 'AU-C §330');
    assert.equal(normalizeCitation('AR-C §90'), 'AR-C §90');
    assert.equal(normalizeCitation('IRS Pub. 590-A'), 'IRS Pub. 590-A');
    assert.equal(normalizeCitation('D.C. Code §47-1806.03'), 'DC Code §47-1806.03');
  });
});

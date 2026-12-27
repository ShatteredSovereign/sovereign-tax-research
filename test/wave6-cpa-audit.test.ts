/**
 * Wave 6 CPA audit regressions: fabricated subsections, proposed regs,
 * missing statutory seeds, and court binding classes.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  BINDING_IN_CIRCUIT_LABEL,
  BINDING_NATIONWIDE_LABEL,
  CorpusStore,
  PROPOSED_REG_LABEL,
  SEED_AUTHORITIES,
  normalizeCitation,
} from '../src/corpus/index.ts';
import { extractCitations, verifyMemoCitations } from '../src/verifier/index.ts';
import { legacyRecordSha256 } from '../src/corpus/corpus-migrate.ts';
import { removeTempDir } from './temp-dir.ts';

describe('W6-TR-1 fabricated IRC subsections fail closed', () => {
  it('does not verify unknown subsections and still verifies listed real subsections', () => {
    const corpus = new CorpusStore(undefined, true);
    for (const cite of ['IRC §179(z)(99)', 'IRC §162(q)(9)', 'IRC §199A(z)']) {
      const res = verifyMemoCitations(`The memo relies on ${cite}.`, corpus, 2026);
      assert.equal(res.verified, false, cite);
      assert.equal(res.findings[0]?.status, 'unverified', cite);
      assert.equal(res.findings[0]?.message.includes('Verified verbatim'), false, cite);
    }
    const real = verifyMemoCitations('SSTB status follows IRC §199A(d)(2).', corpus, 2026);
    assert.equal(real.verified, true);
    assert.equal(real.findings[0]?.status, 'verified');
    const listed = verifyMemoCitations('The dollar cap is in 26 U.S.C. 179(b)(1).', corpus, 2026);
    assert.equal(listed.verified, true);
  });
});

describe('W6-TR-2 proposed Treasury Regulations stay non-binding', () => {
  it('preserves Prop. and Proposed prefixes and labels them not final', () => {
    assert.equal(normalizeCitation('Prop. Treas. Reg. §1.199A-1'), 'Prop. Treas. Reg. §1.199A-1');
    assert.equal(normalizeCitation('Proposed Treas. Reg. §1.199A-1'), 'Prop. Treas. Reg. §1.199A-1');
    const extracted = extractCitations('See Prop. Treas. Reg. §1.199A-1 and Proposed Treas. Reg. §1.199A-1.');
    assert.equal(extracted.length, 1);
    assert.equal(extracted[0]?.normalized, 'Prop. Treas. Reg. §1.199A-1');
    const corpus = new CorpusStore(undefined, true);
    const prop = corpus.findByCitation('Prop. Treas. Reg. §1.199A-1', 2026);
    assert.ok(prop !== null);
    assert.equal(prop.bindingClass, 'non_binding');
    assert.equal(prop.bindingLabel, PROPOSED_REG_LABEL);
    const finalReg = corpus.findByCitation('Treas. Reg. §1.199A-1', 2026);
    assert.equal(finalReg?.bindingClass, 'binding');
    const res = verifyMemoCitations('Apply Prop. Treas. Reg. §1.199A-1.', corpus, 2026);
    assert.equal(res.findings[0]?.label, PROPOSED_REG_LABEL);
    assert.notEqual(res.findings[0]?.label, 'Binding primary authority');
    const proposed = verifyMemoCitations('Apply Proposed Treas. Reg. §1.199A-1.', corpus, 2026);
    assert.equal(proposed.findings[0]?.normalized, 'Prop. Treas. Reg. §1.199A-1');
    assert.equal(proposed.findings[0]?.label, PROPOSED_REG_LABEL);
  });
});

describe('W6-TR-3 missing statutory seed coverage', () => {
  it('ships Spec A figures and merges new seed ids into upgraded v1 installs', () => {
    const corpus = new CorpusStore(undefined, true);
    const checks: readonly [string, string][] = [
      ['IRC §151(d)(5)(C)', '$6,000'],
      ['IRC §168(k)', 'January 19, 2025'],
      ['IRC §179', '$2,500,000'],
      ['IRC §179', '$2,560,000'],
      ['IRC §280F', '$20,200'],
      ['IRC §280F', '$20,300'],
      ['IRC §6041', '$2,000'],
      ['IRC §6041A', '$600'],
      ['IRC §6050W', '$20,000'],
      ['IRC §3121', '$176,100'],
      ['IRC §3121', '$184,500'],
      ['IRC §24', '$2,200'],
      ['IRC §24', '$1,700'],
      ['LA R.S. 47:302', '5.00%'],
      ['LA R.S. 47:306', '$750'],
      ['LA R.S. 47:112', '3.09%'],
      ['IRS Pub. 15', '$176,100'],
    ];
    for (const [cite, needle] of checks) {
      const rec = corpus.findByCitation(cite, 2026);
      assert.ok(rec !== null, cite);
      assert.ok(rec.body.includes(needle), `${cite} missing ${needle}`);
    }
    assert.ok(SEED_AUTHORITIES.some((a) => a.citation === 'IRC §151(d)(5)(C)'));
    const dir = mkdtempSync(join(tmpdir(), 'str-w6-merge-'));
    try {
      const legacy162 = {
        id: 'us-irc-162-2026', kind: 'irc_section', citation: 'IRC §162',
        normalizedCitation: 'IRC §162', jurisdiction: 'US', taxYear: 2026,
        effectiveFrom: '2026-01-01', effectiveTo: null,
        title: 'Trade or business expenses',
        body: 'Allows as a deduction all the ordinary and necessary expenses paid or incurred during the taxable year in carrying on any trade or business.',
      };
      writeFileSync(join(dir, 'corpus.json'), JSON.stringify({
        version: 1,
        authorities: [{ ...legacy162, sha256: legacyRecordSha256(legacy162) }],
      }));
      const upgraded = new CorpusStore(dir, true);
      try {
        assert.ok(upgraded.findByCitation('IRC §151(d)(5)(C)', 2026) !== null);
        assert.ok(upgraded.findByCitation('LA R.S. 47:302', 2026) !== null);
        assert.ok(upgraded.findByCitation('IRC §24', 2026) !== null);
        assert.ok(upgraded.listAll().length >= SEED_AUTHORITIES.length);
      } finally {
        upgraded.close();
      }
    } finally {
      removeTempDir(dir);
    }
  });
});

describe('W6-TR-4 court authority binding classes', () => {
  it('classifies Supreme Court opinions as binding nationwide and circuit opinions as binding in circuit', () => {
    const corpus = new CorpusStore(undefined, true);
    const welch = corpus.findByCitation('290 U.S. 111', 2026);
    const gregory = corpus.findByCitation('293 U.S. 465', 2026);
    const cohan = corpus.findByCitation('39 F.2d 540', 2026);
    assert.equal(welch?.bindingClass, 'binding');
    assert.equal(welch?.bindingLabel, BINDING_NATIONWIDE_LABEL);
    assert.equal(gregory?.bindingClass, 'binding');
    assert.equal(gregory?.bindingLabel, BINDING_NATIONWIDE_LABEL);
    assert.equal(cohan?.bindingClass, 'binding_in_circuit');
    assert.equal(cohan?.bindingLabel, BINDING_IN_CIRCUIT_LABEL);
    const memo = verifyMemoCitations('See 290 U.S. 111 and 39 F.2d 540.', corpus, 2026);
    assert.equal(memo.findings.find((f) => f.normalized === '290 U.S. 111')?.label, BINDING_NATIONWIDE_LABEL);
    assert.equal(memo.findings.find((f) => f.normalized === '39 F.2d 540')?.label, BINDING_IN_CIRCUIT_LABEL);
  });
});

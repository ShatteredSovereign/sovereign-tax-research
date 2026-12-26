import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { BookmarkStore } from '../src/bookmarks/index.ts';
import {
  CorpusStore,
  IRS_PUB_NON_BINDING_LABEL,
  SEED_AUTHORITIES,
  buildAuthorityRecord,
  buildCorpusPack,
  formatUsdFromCents,
  setSqliteDisabledForTests,
  TY2025_STANDARD_DEDUCTION_CENTS,
  TY2026_STANDARD_DEDUCTION_CENTS,
} from '../src/corpus/index.ts';
import { LEGACY_COHAN_SHA256, LEGACY_REV_PROC_2024_40_SHA256, legacyRecordSha256 } from '../src/corpus/corpus-migrate.ts';
import { renderDashboardHtml } from '../src/ui/index.ts';
import { verifyMemoCitations } from '../src/verifier/index.ts';
import { removeTempDir } from './temp-dir.ts';

const FIX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

describe('Spec B temporal scope, licensing, packs, sqlite, and truth-pack figures', () => {
  it('verifies standing IRC citations for every open audit year', () => {
    const corpus = new CorpusStore(undefined, true);
    for (const year of [2022, 2023, 2024, 2025, 2026]) {
      const res = verifyMemoCitations('Deduction under IRC §162 and Treas. Reg. §1.162-1.', corpus, year);
      assert.equal(res.verified, true, `TY${year} ${res.reason}`);
    }
  });

  it('treats Rev. Proc. 2024-40 as TY2025-only and names the TY2026 successor', () => {
    const corpus = new CorpusStore(undefined, true);
    const stale = verifyMemoCitations('Thresholds per Rev. Proc. 2024-40.', corpus, 2026);
    assert.equal(stale.findings[0]!.status, 'stale_tax_year');
    assert.ok(stale.findings[0]!.message.includes('Rev. Proc. 2025-32'));
    const ok = verifyMemoCitations('Thresholds per Rev. Proc. 2024-40.', corpus, 2025);
    assert.equal(ok.verified, true);
  });

  it('verifies Cohan for TY2023 and keeps Act 11 LA R.S. 47:32 off TY2024', () => {
    const corpus = new CorpusStore(undefined, true);
    const cohan = verifyMemoCitations('Cohan v. Commissioner, 39 F.2d 540 (2d Cir. 1930).', corpus, 2023);
    assert.equal(cohan.verified, true);
    const la2024 = corpus.findByCitation('LA R.S. 47:32', 2024);
    assert.ok(la2024 !== null);
    assert.equal(la2024.effectiveFromTaxYear, 2022);
    const act11 = corpus.listAll().find((r) => r.normalizedCitation === 'LA R.S. 47:32' && r.effectiveFromTaxYear === 2025);
    assert.ok(act11 !== undefined);
    assert.equal(act11.effectiveFromTaxYear, 2025);
    assert.equal(corpus.findByCitation('LA R.S. 47:32', 2025)?.id, act11.id);
    assert.equal(verifyMemoCitations('LA R.S. 47:32.', corpus, 2025).verified, true);
    assert.equal(verifyMemoCitations('LA R.S. 47:32.', corpus, 2026).verified, true);
  });

  it('searches, form-line lookup, and bookmarks use tax-year windows', () => {
    const corpus = new CorpusStore(undefined, true);
    const hits = corpus.search('trade or business', { taxYear: 2024 });
    assert.ok(hits.some((h) => h.authority.normalizedCitation === 'IRC §162'));
    const lines = corpus.findForFormLine('1040-SCH-C:L28', 2023);
    assert.ok(lines.some((r) => r.normalizedCitation === 'IRC §162'));
    const bookmarks = new BookmarkStore();
    const pinned = bookmarks.pin({
      clientId: 'c1', taxYear: 2024, citation: 'IRC §162', preparerNote: 'standing cite', createdBy: 'tester',
    }, corpus);
    assert.ok(pinned.authorityId !== null);
    const carried = bookmarks.carryforward(2024, 2025, corpus, 'c1');
    assert.equal(carried.items[0]!.lawChanged, false);
  });

  it('ships metadata-only FASB/AICPA/GASB records without copyrighted standard text', () => {
    const corpus = new CorpusStore(undefined, true);
    const asc = corpus.findByCitation('ASC 606', 2024);
    assert.ok(asc !== null);
    assert.equal(asc.contentKind, 'metadata_only');
    assert.ok(asc.body.includes('Metadata-only'));
    assert.equal(asc.body.includes('identify the contract'), false);
    const gasb = corpus.findByCitation('GASB 87', 2026);
    assert.ok(gasb !== null);
    assert.equal(gasb.contentKind, 'metadata_only');
    const finding = verifyMemoCitations('Apply ASC 606.', corpus, 2025);
    assert.equal(finding.verified, true);
    assert.equal(finding.findings[0]!.label, 'Reference index only; full text not in corpus.');
    assert.equal(SEED_AUTHORITIES.some((a) => (a.body ?? '').includes('right-of-use asset')), false);
  });

  it('sources displayed TY2025/TY2026 figures from the statutory truth pack', () => {
    assert.equal(TY2025_STANDARD_DEDUCTION_CENTS.single, 1_575_000);
    assert.equal(TY2026_STANDARD_DEDUCTION_CENTS.marriedFilingJointly, 3_220_000);
    assert.equal(formatUsdFromCents(1_575_000), '$15,750');
    const corpus = new CorpusStore(undefined, true);
    const rp2025 = corpus.findByCitation('Rev. Proc. 2024-40', 2025);
    const rp2026 = corpus.findByCitation('Rev. Proc. 2025-32', 2026);
    assert.ok(rp2025?.body.includes('$15,750'));
    assert.ok(rp2025?.body.includes('OBBBA'));
    assert.ok(rp2026?.body.includes('$16,100'));
    const la = corpus.findByCitation('LA R.S. 47:32', 2026);
    assert.ok(la?.body.includes('3.00%'));
    assert.ok(la?.body.includes('$12,875'));
  });

  it('migrates unmodified v1 Cohan and Rev. Proc. 2024-40 records and keeps user edits', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-mig-'));
    let store: CorpusStore | undefined;
    try {
      const v1 = {
        version: 1,
        authorities: [
          {
            id: 'us-tc-cohan-2026', kind: 'tax_court', citation: 'T.C. Memo. 1930-1',
            normalizedCitation: 'T.C. Memo. 1930-1', jurisdiction: 'US', taxYear: 2026,
            effectiveFrom: '1930-03-03', effectiveTo: null,
            sha256: LEGACY_COHAN_SHA256,
            title: 'Cohan rule substantiation standard (Cohan v. Commissioner)',
            body: 'Where a taxpayer establishes that deductible business expenses were incurred under IRC §162 but lacks complete receipts, a court may make a reasonable estimate bearing heavily against the taxpayer, except where strict section 274 substantiation applies.',
            crossLinks: ['IRC §162'], formLines: ['1040-SCH-C:L28'],
          },
          {
            id: 'us-rev-proc-2024-40-2026', kind: 'rev_proc', citation: 'Rev. Proc. 2024-40',
            normalizedCitation: 'Rev. Proc. 2024-40', jurisdiction: 'US', taxYear: 2026,
            effectiveFrom: '2025-01-01', effectiveTo: null,
            sha256: LEGACY_REV_PROC_2024_40_SHA256,
            title: 'Annual inflation adjustments for IRC thresholds',
            body: 'Publishes annual inflation-adjusted tax brackets, standard deductions, section 179 expensing caps, and section 199A QBI taxable-income threshold amounts.',
            crossLinks: ['IRC §179'], formLines: ['1040:L12'],
          },
          {
            id: 'user-edited-162', kind: 'irc_section', citation: 'IRC §162', jurisdiction: 'US', taxYear: 2026,
            effectiveFrom: '2026-01-01', effectiveTo: null, title: 'User edited 162',
            body: 'User edited body that must survive migration.', sha256: 'not-the-legacy-hash',
          },
        ],
      };
      writeFileSync(join(dir, 'corpus.json'), JSON.stringify(v1));
      store = new CorpusStore(dir, false);
      assert.equal(store.findByCitation('T.C. Memo. 1930-1', 2026), null);
      assert.ok(store.findByCitation('39 F.2d 540', 2023) !== null);
      assert.equal(store.findByCitation('Rev. Proc. 2024-40', 2026), null);
      assert.ok(store.findByCitation('Rev. Proc. 2024-40', 2025) !== null);
      assert.equal(store.getById('user-edited-162')?.body, 'User edited body that must survive migration.');
    } finally {
      store?.close();
      removeTempDir(dir);
    }
  });

  it('merges missing seed authorities into a migrated v1 install and keeps legacy hashes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-mig-merge-'));
    let store: CorpusStore | undefined;
    try {
      const legacy162 = {
        id: 'us-irc-162-2026', kind: 'irc_section', citation: 'IRC §162',
        normalizedCitation: 'IRC §162', jurisdiction: 'US', taxYear: 2026,
        effectiveFrom: '2026-01-01', effectiveTo: null,
        title: 'Trade or business expenses',
        body: 'Allows as a deduction all the ordinary and necessary expenses paid or incurred during the taxable year in carrying on any trade or business.',
        crossLinks: ['Treas. Reg. §1.162-1'], formLines: ['1040-SCH-C:L28'],
      };
      const legacyHash = legacyRecordSha256(legacy162);
      writeFileSync(join(dir, 'corpus.json'), JSON.stringify({
        version: 1,
        authorities: [{ ...legacy162, sha256: legacyHash }],
      }));
      store = new CorpusStore(dir, true);
      const kept = store.getById('us-irc-162-2026');
      assert.ok(kept !== null);
      assert.equal(kept.body, legacy162.body);
      assert.equal(kept.sha256, legacyHash);
      assert.ok(store.findByCitation('Rev. Proc. 2025-32', 2026) !== null);
      assert.ok(store.getById('us-rev-proc-2025-32-2026') !== null);
      assert.ok(store.getById('us-pub-15-2026') !== null);
      assert.ok(store.listAll().length >= SEED_AUTHORITIES.length);
      assert.equal(existsSync(join(dir, 'corpus.v1.json.bak')), true);
    } finally {
      store?.close();
      removeTempDir(dir);
    }
  });

  it('labels IRS Publications as non-binding administrative guidance', () => {
    const pub = buildAuthorityRecord({
      kind: 'irs_pub', citation: 'IRS Pub. 15', jurisdiction: 'US', taxYear: 2026,
      effectiveFrom: '2026-01-01', effectiveTo: null, title: 'Employer Tax Guide',
      body: 'Publication 15 summarizes employer withholding duties.',
    });
    const irc = buildAuthorityRecord({
      kind: 'irc_section', citation: 'IRC §3402', jurisdiction: 'US', taxYear: 2026,
      effectiveFrom: '1954-08-16', effectiveTo: null, title: 'Income tax collected at source',
      body: 'Employers must withhold income tax from wages.',
    });
    assert.equal(pub.bindingClass, 'non_binding');
    assert.equal(pub.bindingLabel, IRS_PUB_NON_BINDING_LABEL);
    assert.equal(irc.bindingClass, 'binding');
    assert.equal(irc.bindingLabel, 'Binding primary authority');
    const html = renderDashboardHtml({
      authorities: [pub, irc], bookmarks: [], positions: [], staleAlerts: [],
    });
    assert.ok(html.includes(IRS_PUB_NON_BINDING_LABEL));
    assert.ok(html.includes('Binding primary authority'));
    const corpus = new CorpusStore(undefined, true);
    const verified = verifyMemoCitations('Employer duties are summarized in IRS Pub. 15.', corpus, 2026);
    assert.equal(verified.findings[0]!.label, IRS_PUB_NON_BINDING_LABEL);
    const ircFinding = verifyMemoCitations('Wages are deductible under IRC §162.', corpus, 2026);
    assert.equal(ircFinding.findings[0]!.label, 'Binding primary authority');
  });

  it('writes a directory pack, imports it, and fails closed on a flipped chunk byte', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-dirpack-'));
    let store: CorpusStore | undefined;
    let isolated: CorpusStore | undefined;
    try {
      const out = join(dir, 'pack');
      mkdirSync(out);
      const manifest = buildCorpusPack({
        source: 'uslm',
        filePath: join(FIX, 'uslm-title26-sample.xml'),
        outPath: out,
        taxYear: 2026,
      });
      assert.equal(manifest.recordCount, 3);
      store = new CorpusStore(join(dir, 'data'), false);
      const report = store.importPackFile(out);
      assert.equal(report.imported, 3);
      const chunk = join(out, 'records-00001.ndjson');
      const raw = readFileSync(chunk);
      raw[10] = raw[10]! ^ 0xff;
      writeFileSync(chunk, raw);
      const opened = new CorpusStore(undefined, false);
      isolated = opened;
      assert.throws(() => opened.importPackFile(out), /Checksum mismatch/);
      assert.equal(opened.listAll().length, 0);
    } finally {
      store?.close();
      isolated?.close();
      removeTempDir(dir);
    }
  });

  it('falls back to BM25 when node:sqlite is disabled', () => {
    setSqliteDisabledForTests(true);
    try {
      const dir = mkdtempSync(join(tmpdir(), 'str-nosql-'));
      const store = new CorpusStore(dir, true);
      try {
        const hits = store.search('IRC §162', { taxYear: 2024 });
        assert.equal(hits[0]!.authority.normalizedCitation, 'IRC §162');
      } finally {
        store.close();
        removeTempDir(dir);
      }
    } finally {
      setSqliteDisabledForTests(false);
    }
  });

  it('releases the sqlite handle so the data directory can be deleted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-sql-unlock-'));
    const store = new CorpusStore(dir, true);
    try {
      assert.ok(store.search('IRC §162', { taxYear: 2026 }).length > 0);
      store.close();
      store.close();
    } finally {
      store.close();
      removeTempDir(dir);
    }
  });
});

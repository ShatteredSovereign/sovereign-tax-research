import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  CorpusStore,
  baseCitation,
  buildAuthorityRecord,
  findAuthoritiesForFormLine,
  normalizeCitation,
  normalizeFormLine,
} from '../src/corpus/index.ts';
import { removeTempDir } from './temp-dir.ts';

describe('corpus normalization, BM25 search, form-line lookup, and offline packs', () => {
  it('normalizes equivalent federal and Louisiana citations identically', () => {
    assert.equal(normalizeCitation('IRC 179'), 'IRC §179');
    assert.equal(normalizeCitation('§179'), 'IRC §179');
    assert.equal(normalizeCitation('26 U.S.C. 179'), 'IRC §179');
    assert.equal(normalizeCitation('Sec. 199a(a)'), 'IRC §199A(a)');
    assert.equal(baseCitation('IRC §199A(a)'), 'IRC §199A');
    assert.equal(normalizeCitation('26 C.F.R. 1.162-1'), 'Treas. Reg. §1.162-1');
    assert.equal(normalizeCitation('Treas. Reg. §1.460-4'), 'Treas. Reg. §1.460-4');
    assert.equal(normalizeCitation('Rev. Rul. 2000-24'), 'Rev. Rul. 2000-24');
    assert.equal(normalizeCitation('Rev. Proc. 2024-40'), 'Rev. Proc. 2024-40');
    assert.equal(normalizeCitation('IRS Pub. 535'), 'IRS Pub. 535');
    assert.equal(normalizeCitation('La. R.S. 47:32'), 'LA R.S. 47:32');
    assert.equal(normalizeCitation('R.S. 47:32'), 'LA R.S. 47:32');
    assert.equal(normalizeCitation('T.C. Memo. 1930-1'), 'T.C. Memo. 1930-1');
    assert.equal(normalizeCitation('LA LDR IT-540B'), 'LA LDR IT-540B');
    assert.equal(normalizeCitation('   '), '');
    assert.equal(normalizeFormLine(' 1040 : l13 '), '1040:L13');
  });

  it('ships a rich built-in public-domain seed corpus and ranks exact citation matches first', () => {
    const corpus = new CorpusStore(undefined, true);
    assert.ok(corpus.listAll().length >= 18);

    const hits = corpus.search('26 U.S.C. 179');
    assert.ok(hits.length > 0);
    assert.equal(hits[0]!.authority.normalizedCitation, 'IRC §179');
    assert.equal(hits[0]!.exactCitationMatch, true);

    const laHits = corpus.search('flat tax Act 11', { jurisdiction: 'LA', taxYear: 2026 });
    assert.ok(laHits.length > 0);
    assert.equal(laHits[0]!.authority.normalizedCitation, 'LA R.S. 47:32');

    const poc = corpus.search('percentage of completion construction', { kind: 'irc_section', limit: 3 });
    assert.equal(poc[0]!.authority.normalizedCitation, 'IRC §460');

    const qbiLines = corpus.findForFormLine('1040:L13', 2026);
    assert.ok(qbiLines.some((r) => r.normalizedCitation === 'IRC §199A'));
    assert.deepEqual(findAuthoritiesForFormLine(corpus.listAll(), '   '), []);
  });

  it('imports offline JSON and XML corpus packs and persists atomically to disk', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-corpus-'));
    let store: CorpusStore | undefined;
    let reloaded: CorpusStore | undefined;
    try {
      const opened = new CorpusStore(dir, true);
      store = opened;
      const jsonPath = join(dir, 'pack.json');
      writeFileSync(jsonPath, JSON.stringify({
        authorities: [
          {
            kind: 'irs_pub',
            citation: 'IRS Pub. 535',
            jurisdiction: 'US',
            taxYear: 2026,
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            title: 'Business Expenses Publication',
            body: 'Guidance on ordinary and necessary trade or business expenses.',
            crossLinks: ['IRC 162'],
            formLines: ['1040-SCH-C:L28'],
          },
        ],
      }));
      const rJson = opened.importPackFile(jsonPath);
      assert.equal(rJson.format, 'json');
      assert.equal(rJson.imported, 1);

      const xmlPath = join(dir, 'pack.xml');
      writeFileSync(xmlPath, `<corpus><authority>
        <kind>irc_section</kind>
        <citation>IRC §68</citation>
        <jurisdiction>US</jurisdiction>
        <taxYear>2026</taxYear>
        <effectiveFrom>2026-01-01</effectiveFrom>
        <effectiveTo></effectiveTo>
        <title>Disallowance of certain entertainment &amp; meal expenses</title>
        <body>Strict substantiation rules for travel, meals, and listed property.</body>
        <crossLinks>IRC §162</crossLinks>
        <formLines>1040-SCH-C:L24B</formLines>
      </authority></corpus>`);
      const rXml = opened.importPackFile(xmlPath);
      assert.equal(rXml.format, 'xml');
      assert.equal(rXml.imported, 1);

      const again = new CorpusStore(dir, false);
      reloaded = again;
      assert.ok(again.findByCitation('IRS Pub. 535', 2026) !== null);
      const s68 = again.findByCitation('§68', 2026);
      assert.ok(s68 !== null);
      assert.ok(s68.title.includes('&'));
      assert.ok(again.getById(s68.id) !== null);
      assert.equal(again.getById('missing-id'), null);

      const updated = again.upsert({
        ...s68,
        body: 'Updated strict substantiation text.',
      });
      assert.notEqual(updated.sha256, s68.sha256);
    } finally {
      store?.close();
      reloaded?.close();
      removeTempDir(dir);
    }
  });

  it('rejects invalid authority inputs', () => {
    assert.throws(() => buildAuthorityRecord({
      kind: 'irc_section',
      citation: 'IRC §162',
      jurisdiction: 'USA',
      taxYear: 2026,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      title: 'T',
      body: 'B',
    }), /jurisdiction/);
  });
});

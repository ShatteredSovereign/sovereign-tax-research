import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { readUtf8Chunks } from '../src/core/index.ts';
import {
  detectPackFormat,
  isSupportedJurisdiction,
  loadCorpusPackFile,
  normalizeCitation,
  parseCorpusPackJson,
  parseCorpusPackXml,
} from '../src/corpus/index.ts';
import { isCitatorStatus } from '../src/corpus/types.ts';
import { loadIndexCache } from '../src/corpus/index-cache.ts';
import { parseAuthorityBundle } from '../src/corpus/pack-builder/bundle.ts';
import { countUslmSections, parseUslmTitle26 } from '../src/corpus/pack-builder/uslm.ts';
import { inflationProcForYear } from '../src/corpus/seed-expand.ts';
import { streamNdjsonPack, streamXmlPack } from '../src/corpus/stream-import.ts';
import { extractXmlBlocks, readXmlAttr } from '../src/corpus/xml-blocks.ts';
import { CorpusStore } from '../src/corpus/store.ts';
import { verifyMemoCitations } from '../src/verifier/index.ts';

describe('P0 branch coverage for importer, stream, pack-builder, and helpers', () => {
  it('covers citation normalizer reporter, publication, and bulletin branches', () => {
    assert.equal(normalizeCitation('12 F.3d 34'), '12 F.3d 34');
    assert.equal(normalizeCitation('12 F.4th 34'), '12 F.4th 34');
    assert.equal(normalizeCitation('12 S. Ct. 34'), '12 S. Ct. 34');
    assert.equal(normalizeCitation('LA LDR RIB-26-01'), 'LA LDR RIB-26-01');
    assert.equal(inflationProcForYear(2022), 'Rev. Proc. 2021-45');
    assert.equal(inflationProcForYear(2023), 'Rev. Proc. 2022-38');
    assert.equal(inflationProcForYear(2024), 'Rev. Proc. 2023-34');
    assert.equal(inflationProcForYear(2025), 'Rev. Proc. 2024-40');
    assert.equal(inflationProcForYear(2026), 'Rev. Proc. 2025-32');
    assert.equal(isSupportedJurisdiction('DC'), true);
    assert.equal(isSupportedJurisdiction('ZZ'), false);
    assert.equal(isCitatorStatus('sunset_scheduled'), true);
    assert.equal(isCitatorStatus('nope'), false);
  });

  it('covers importer caps, format detection, and NDJSON load rejection', () => {
    const rec = {
      kind: 'irc_section', citation: 'IRC §61', jurisdiction: 'US', taxYear: 2026,
      effectiveFrom: '2026-01-01', effectiveTo: null, title: 'Gross income', body: 'Gross income defined.',
    };
    assert.throws(() => parseCorpusPackJson(JSON.stringify([rec, rec]), { maxRecords: 1 }), /record cap/);
    assert.throws(() => parseCorpusPackJson('[]', { maxFileBytes: 1 }), /maximum size/);
    assert.throws(() => parseCorpusPackXml('<corpus><authority></authority><authority></authority></corpus>', { maxRecords: 1 }), /record cap|must be/);
    assert.throws(() => parseCorpusPackXml('<corpus></corpus>', { maxFileBytes: 1 }), /maximum size/);
    assert.equal(detectPackFormat('pack.jsonl', ''), 'ndjson');
    assert.equal(detectPackFormat('pack.xml', ''), 'xml');
    assert.equal(detectPackFormat('pack.txt', '<corpus/>'), 'xml');
    assert.equal(detectPackFormat('pack.txt', '{\n{"a":1}'), 'ndjson');
    assert.equal(detectPackFormat('pack.txt', '[]'), 'json');

    const dir = mkdtempSync(join(tmpdir(), 'str-cov-imp-'));
    try {
      const nd = join(dir, 'pack.ndjson');
      writeFileSync(nd, `${JSON.stringify(rec)}\n`);
      assert.throws(() => loadCorpusPackFile(nd), /streaming importer/);
      const jsonPath = join(dir, 'pack.json');
      writeFileSync(jsonPath, JSON.stringify([rec]));
      assert.equal(loadCorpusPackFile(jsonPath).format, 'json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('covers XML scanner self-close, nested tags, attributes, and USLM/bundle errors', () => {
    assert.deepEqual(extractXmlBlocks('<authority/>', 'authority'), []);
    assert.equal(extractXmlBlocks('<section><section>x</section></section>', 'section').length, 1);
    assert.deepEqual(extractXmlBlocks('<authority', 'authority'), []);
    assert.throws(() => extractXmlBlocks('<authority>no close', 'authority'), /Unclosed/);
    assert.equal(normalizeCitation('LA LDR IT-540B'), 'LA LDR IT-540B');
    assert.equal(readXmlAttr('<section identifier="x">', 'identifier'), 'x');
    assert.equal(readXmlAttr('<section>', 'identifier'), null);
    assert.equal(readXmlAttr('<section identifier="x>', 'identifier'), null);
    assert.equal(countUslmSections('<section>a</section><section>b</section>'), 2);
    const uslm = parseUslmTitle26('<uscDoc identifier="/us/usc/t26"><section><num>61</num><heading>Gross income defined</heading><p>All income.</p></section></uscDoc>', 2026);
    assert.equal(uslm[0]!.citation, 'IRC §61');
    assert.throws(() => parseAuthorityBundle('"nope"', 2026), /Bundle must be/);
    assert.throws(() => parseAuthorityBundle('[1]', 2026), /must be an object/);
    assert.throws(() => parseAuthorityBundle('[{"kind":"irs_pub"}]', 2026), /non-empty string/);
    const arr = parseAuthorityBundle(JSON.stringify([{
      kind: 'irs_pub', citation: 'IRS Pub. 17', title: 'Pub 17', body: 'Individual guide.', taxYear: 2024,
      effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', jurisdiction: 'US',
    }]), 2026);
    assert.equal(arr[0]!.taxYear, 2024);
  });

  it('covers streaming caps, empty packs, utf-8 chunks, and index-cache miss paths', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-cov-st-'));
    try {
      const rec = {
        id: 'us-irc-61-2026', kind: 'irc_section', citation: 'IRC §61', jurisdiction: 'US', taxYear: 2026,
        effectiveFrom: '2026-01-01', effectiveTo: null, title: 'Gross income', body: 'Gross income defined.',
      };
      const nd = join(dir, 'two.ndjson');
      writeFileSync(nd, `${JSON.stringify(rec)}\n${JSON.stringify({ ...rec, id: 'us-irc-62-2026', citation: 'IRC §62' })}\n`);
      assert.throws(() => streamNdjsonPack(nd, { maxRecords: 1 }), /record cap/);
      const empty = join(dir, 'empty.ndjson');
      writeFileSync(empty, '\n\n');
      assert.throws(() => streamNdjsonPack(empty), /no authority records/);
      const long = join(dir, 'long.ndjson');
      writeFileSync(long, `${'x'.repeat(50)}\n`);
      assert.throws(() => streamNdjsonPack(long, { maxLineBytes: 10 }), /maxLineBytes/);
      const xmlEmpty = join(dir, 'empty.xml');
      writeFileSync(xmlEmpty, '<corpus></corpus>');
      assert.throws(() => streamXmlPack(xmlEmpty), /no <authority>/);

      const utf = join(dir, 'utf.txt');
      writeFileSync(utf, 'ab§cd');
      const chunks: string[] = [];
      readUtf8Chunks(utf, 100, (c) => { chunks.push(c); }, 2);
      assert.equal(chunks.join(''), 'ab§cd');
      assert.throws(() => readUtf8Chunks(utf, 0, () => undefined), /positive safe integer/);
      assert.throws(() => readUtf8Chunks(utf, 2, () => undefined), /exceeds max size/);
      mkdirSync(join(dir, 'subdir'));
      assert.throws(() => readUtf8Chunks(join(dir, 'subdir'), 100, () => undefined), /non-regular/);
      const link = join(dir, 'link.txt');
      symlinkSync(utf, link);
      assert.throws(() => readUtf8Chunks(link, 100, () => undefined), /symlink/);

      assert.equal(loadIndexCache(dir, []), null);
      writeFileSync(join(dir, 'corpus-index.json'), '{not json');
      assert.equal(loadIndexCache(dir, []), null);
      writeFileSync(join(dir, 'corpus-index.json'), JSON.stringify({ version: 2, corpusDigest: 'x', checksum: 'y', snapshot: { avgLen: 1, df: [], docs: [] } }));
      assert.equal(loadIndexCache(dir, []), null);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('covers sunset citator warnings and CLI search without optional flags', () => {
    const corpus = new CorpusStore(undefined, false);
    corpus.upsert({
      kind: 'irc_section', citation: 'IRC §199A', jurisdiction: 'US', taxYear: 2026,
      effectiveFrom: '2018-01-01', effectiveTo: null, title: 'QBI',
      body: 'Qualified business income deduction reference.',
      citatorStatus: 'sunset_scheduled',
      citatorNotes: 'Confirm sunset status. CPA REVIEW ITEM.',
    });
    const res = verifyMemoCitations('QBI under IRC §199A.', corpus, 2026);
    assert.equal(res.findings[0]!.status, 'citator_flagged');
    const hits = corpus.search('QBI');
    assert.ok(hits.length > 0);
  });
});

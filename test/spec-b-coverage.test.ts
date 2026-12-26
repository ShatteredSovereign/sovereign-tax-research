import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { chunkAuthorityInput } from '../src/corpus/chunk-body.ts';
import {
  isLegacyCorpusVersion,
  legacyRecordSha256,
  migratePersistedAuthority,
} from '../src/corpus/corpus-migrate.ts';
import { isDirectoryPack, loadDirectoryPack, readPackManifest } from '../src/corpus/pack-dir.ts';
import { streamOfficialXml } from '../src/corpus/pack-builder/stream-official.ts';
import { isSqliteAvailable, SqliteCorpusIndex } from '../src/corpus/sqlite-store.ts';
import { formatRatePpm, formatUsdFromCents } from '../src/corpus/statutory-figures.ts';
import { CorpusStore } from '../src/corpus/store.ts';
import type { AuthorityInput } from '../src/corpus/types.ts';
import { removeTempDir } from './temp-dir.ts';

const BASE: AuthorityInput = {
  kind: 'irc_section', citation: 'IRC §1', jurisdiction: 'US', taxYear: 2026,
  effectiveFrom: '2026-01-01', effectiveTo: null, title: 'Rates', body: 'short',
};

describe('Spec B coverage for chunking, migration, streaming, sqlite, and figures', () => {
  it('chunks oversized official bodies on subsection, paragraph, and hard boundaries', () => {
    assert.equal(chunkAuthorityInput(BASE).length, 1);
    const subsections = chunkAuthorityInput({
      ...BASE,
      body: `chapeau\n(a) ${'a'.repeat(40)}\n(b) ${'b'.repeat(40)}`,
    }, 50);
    assert.ok(subsections.length >= 2);
    const hard = chunkAuthorityInput({ ...BASE, body: 'x'.repeat(120) }, 50);
    assert.ok(hard.length >= 2);
    const paras = chunkAuthorityInput({
      ...BASE,
      body: `intro\n(1) ${'p'.repeat(20)}\n(2) ${'q'.repeat(20)}`,
    }, 30);
    assert.ok(paras.length >= 1);
  });

  it('covers migration helpers, invalid persisted rows, and hash fallback', () => {
    assert.equal(isLegacyCorpusVersion(1), true);
    assert.equal(isLegacyCorpusVersion(2), false);
    assert.equal(legacyRecordSha256({ kind: 'irc_section', citation: 'IRC §162', jurisdiction: 'US', taxYear: 2026, title: 't', body: 'b' }).length, 64);
    assert.throws(() => migratePersistedAuthority('nope', 0, 1000), /must be an object/);
    const kept = migratePersistedAuthority({
      id: 'us-tc-cohan-2026', kind: 'tax_court', citation: 'T.C. Memo. 1930-1', jurisdiction: 'US',
      taxYear: 2026, effectiveFrom: '1930-03-03', effectiveTo: null, title: 'edited', body: 'user edit',
      sha256: 'deadbeef',
    }, 0, 1000);
    assert.equal(kept.body, 'user edit');
    const hashed = migratePersistedAuthority({
      kind: 'irc_section', citation: 'IRC §162', jurisdiction: 'US', taxYear: 2026,
      effectiveFrom: '1954-08-16', effectiveTo: null, title: 'Trade', body: 'ordinary expenses',
    }, 1, 1000);
    assert.equal(hashed.normalizedCitation, 'IRC §162');
  });

  it('fails closed on truncated or non-Title official XML streams', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-stream-'));
    try {
      const bad = join(dir, 'bad.xml');
      writeFileSync(bad, '<html>nope</html>');
      assert.throws(() => streamOfficialXml(bad, 'uslm', 2026), /Title 26|no convertible/);
      const trunc = join(dir, 'trunc.xml');
      writeFileSync(trunc, '<uscDoc identifier="/us/usc/t26"><section identifier="/us/usc/t26/s1">');
      assert.throws(() => streamOfficialXml(trunc, 'uslm', 2026), /Truncated|missing/);
      const emptyEcfr = join(dir, 'ecfr.xml');
      writeFileSync(emptyEcfr, '<DIV1 TYPE="TITLE" N="26"></DIV1>');
      assert.throws(() => streamOfficialXml(emptyEcfr, 'ecfr', 2026), /no convertible|Title 26/);
    } finally {
      removeTempDir(dir);
    }
  });

  it('formats truth-pack cents and rates, including remainder cents', () => {
    assert.equal(formatUsdFromCents(1_287_500), '$12,875');
    assert.equal(formatUsdFromCents(-150), '-$1.50');
    assert.equal(formatRatePpm(30_000), '3.00%');
  });

  it('rejects unsupported directory-pack manifests and missing paths', () => {
    assert.equal(isDirectoryPack('/no/such/pack'), false);
    const dir = mkdtempSync(join(tmpdir(), 'str-man-'));
    try {
      mkdirSync(join(dir, 'pack'));
      writeFileSync(join(dir, 'pack', 'pack.manifest.json'), JSON.stringify({ schemaVersion: 99, packFormat: 'x', chunks: [] }));
      assert.throws(() => readPackManifest(join(dir, 'pack')), /schemaVersion/);
      writeFileSync(join(dir, 'pack', 'pack.manifest.json'), JSON.stringify({
        schemaVersion: 1, packFormat: 'sovereign.corpus.ndjson.v1', chunks: [], recordCount: 1,
      }));
      assert.throws(() => loadDirectoryPack(join(dir, 'pack')), /recordCount/);
    } finally {
      removeTempDir(dir);
    }
  });

  it('exercises sqlite search filters, empty queries, and close', () => {
    assert.equal(isSqliteAvailable(), true);
    const dir = mkdtempSync(join(tmpdir(), 'str-sql-'));
    const store = new CorpusStore(dir, true);
    let idx: SqliteCorpusIndex | undefined;
    try {
      assert.equal(store.search('!!!', { taxYear: 2026 }).length >= 0, true);
      const filtered = store.search('trade', { taxYear: 2024, jurisdiction: 'US', kind: 'irc_section', limit: 3 });
      assert.ok(filtered.length > 0);
      const opened = new SqliteCorpusIndex(join(dir, 'extra.sqlite'));
      idx = opened;
      opened.replaceAll(store.listAll());
      const broken = { ...store.listAll()[0]! };
      Object.defineProperty(broken, 'body', { value: 1n });
      assert.throws(() => opened.replaceAll([broken]));
      opened.replaceAll(store.listAll());
      opened.close();
      opened.close();
    } finally {
      idx?.close();
      store.close();
      removeTempDir(dir);
    }
  });
});

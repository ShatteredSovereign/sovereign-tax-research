import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { CorpusStore, resolveImportLimits, streamNdjsonPack, streamXmlPack } from '../src/corpus/index.ts';
import { removeTempDir } from './temp-dir.ts';

function sampleRecord(id: string, citation: string): Record<string, unknown> {
  return {
    id, kind: 'irc_section', citation, jurisdiction: 'US', taxYear: 2026,
    effectiveFrom: '2026-01-01', effectiveTo: null, title: citation, body: `Body for ${citation} with ordinary and necessary language.`,
  };
}

describe('streaming NDJSON/XML pack importer', () => {
  it('imports NDJSON and XML packs through the store and persists them', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-stream-'));
    let store: CorpusStore | undefined;
    let reloaded: CorpusStore | undefined;
    try {
      const nd = join(dir, 'pack.ndjson');
      writeFileSync(nd, `${JSON.stringify(sampleRecord('us-irc-61-2026', 'IRC §61'))}\n${JSON.stringify(sampleRecord('us-irc-67-2026', 'IRC §67'))}\n`);
      store = new CorpusStore(dir, false);
      const r1 = store.importPackFile(nd);
      assert.equal(r1.format, 'ndjson');
      assert.equal(r1.imported, 2);
      assert.equal(r1.failed, 0);
      assert.equal(r1.truncated, false);

      const xml = join(dir, 'pack.xml');
      writeFileSync(xml, `<corpus><authority>
        <kind>irc_section</kind><citation>IRC §68</citation><jurisdiction>US</jurisdiction>
        <taxYear>2026</taxYear><effectiveFrom>2026-01-01</effectiveFrom>
        <title>Overall limitation on itemized deductions</title>
        <body>Streaming XML fixture body for section 68.</body>
      </authority></corpus>`);
      const r2 = store.importPackFile(xml);
      assert.equal(r2.format, 'xml');
      assert.equal(r2.imported, 1);
      reloaded = new CorpusStore(dir, false);
      assert.ok(reloaded.findByCitation('IRC §61', 2026) !== null);
      assert.ok(reloaded.findByCitation('IRC §68', 2026) !== null);
    } finally {
      store?.close();
      reloaded?.close();
      removeTempDir(dir);
    }
  });

  it('fails closed on malformed NDJSON, truncated XML, and non-finite caps', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-stream-bad-'));
    try {
      const bad = join(dir, 'bad.ndjson');
      writeFileSync(bad, '{"kind":"irc_section"}\n');
      assert.throws(() => streamNdjsonPack(bad), /IMPORT_FAILED|must be a string|citation/);

      const trunc = join(dir, 'trunc.xml');
      writeFileSync(trunc, '<corpus><authority><kind>irc_section</kind>');
      assert.throws(() => streamXmlPack(trunc), /Truncated|Unclosed|no <authority>/);

      assert.throws(() => resolveImportLimits({ maxRecords: Number.NaN }), /finite/);
      assert.throws(() => resolveImportLimits({ maxFileBytes: Number.POSITIVE_INFINITY }), /finite/);
      assert.throws(() => resolveImportLimits({ maxBodyLen: -1 }), /positive integer/);
    } finally {
      removeTempDir(dir);
    }
  });

  it('is idempotent across a double import of the same NDJSON pack', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-stream-idemp-'));
    let store: CorpusStore | undefined;
    try {
      const nd = join(dir, 'pack.jsonl');
      writeFileSync(nd, `${JSON.stringify(sampleRecord('us-irc-61-2026', 'IRC §61'))}\n`);
      store = new CorpusStore(dir, false);
      const first = store.importPackFile(nd);
      const second = store.importPackFile(nd);
      assert.equal(first.imported, 1);
      assert.equal(second.updated, 1);
      assert.equal(store.listAll().length, 1);
    } finally {
      store?.close();
      removeTempDir(dir);
    }
  });
});

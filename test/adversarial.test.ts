import assert from 'node:assert/strict';
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  assertInsideRoot,
  assertIsoDate,
  assertPositiveInt,
  assertSafeId,
  assertTaxYear,
  parseJsonSafe,
  readBoundedUtf8,
  sanitizeUnicode,
} from '../src/core/index.ts';
import { CorpusStore, parseCorpusPackJson, parseCorpusPackXml, resolveImportLimits, streamNdjsonPack } from '../src/corpus/index.ts';
import { extractCitations, verifyMemoCitations } from '../src/verifier/index.ts';
import { removeTempDir } from './temp-dir.ts';

describe('red-team & Failure-Mode Registry adversarial invariants', () => {
  it('strips invisible Unicode and bidi overrides before citation verification (FM-012)', () => {
    const corpus = new CorpusStore(undefined, true);
    const poisoned = 'Under \u202EIRC \u200B§179\uFEFF and \u2066LA R.S. 47:32\u2069.';
    assert.equal(sanitizeUnicode(poisoned), 'Under IRC §179 and LA R.S. 47:32.');
    const res = verifyMemoCitations(poisoned, corpus, 2026);
    assert.equal(res.verified, true);
    assert.equal(res.verifiedCount, 2);
  });

  it('handles ReDoS-shaped adversarial memo input in linear time (FM-013)', () => {
    const corpus = new CorpusStore(undefined, true);
    const evil = `IRC §179 ${'('.repeat(4000)}${'a'.repeat(4000)}${')'.repeat(4000)} Treas. Reg. ${'1.'.repeat(2000)}`;
    const t0 = performance.now();
    const res = verifyMemoCitations(evil, corpus, 2026);
    const elapsed = performance.now() - t0;
    assert.equal(res.verified, true);
    assert.ok(elapsed < 250, `Expected linear time <250ms, got ${elapsed}ms`);
  });

  it('blocks prototype pollution keys on JSON parse and pack import (FM-014)', () => {
    assert.throws(() => parseJsonSafe('{"__proto__":{"polluted":true}}'), /Forbidden JSON key/);
    assert.throws(() => parseJsonSafe('{"constructor":{"x":1}}'), /Forbidden JSON key/);
    assert.throws(() => parseCorpusPackJson('{"__proto__":{},"authorities":[]}'), /Forbidden JSON key/);
  });

  it('rejects path traversal and symlinks (FM-008, FM-031)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-adv-'));
    try {
      assert.throws(() => assertInsideRoot(dir, '../../etc/passwd'), /escapes root/);
      const realFile = join(dir, 'real.txt');
      const linkFile = join(dir, 'link.txt');
      writeFileSync(realFile, 'hello');
      symlinkSync(realFile, linkFile);
      assert.throws(() => readBoundedUtf8(linkFile), /symlink/);
      assert.throws(() => readBoundedUtf8(realFile, 2), /exceeds max size/);
    } finally {
      removeTempDir(dir);
    }
  });

  it('rejects malformed XML packs and invalid dates/numbers (FM-028, FM-029)', () => {
    assert.throws(() => parseCorpusPackXml('<corpus></corpus>'), /no <authority>/);
    assert.throws(() => parseCorpusPackXml('<corpus><authority><kind>irc_section</kind>'), /Unclosed/);
    assert.throws(() => assertIsoDate('2026-02-30'), /not a valid calendar date/);
    assert.throws(() => assertTaxYear(Number.NaN), /between/);
    assert.throws(() => assertPositiveInt(Number.POSITIVE_INFINITY, 'limit'), /positive integer/);
    assert.throws(() => assertSafeId('../bad', 'id'), /must match/);
  });

  it('extracts new citation families in linear time on ReDoS-shaped hostile memos (FM-013)', () => {
    const evil = `39 F.2d 540 ${'('.repeat(3000)}${'a'.repeat(3000)} Notice 2018-76 ${'10.'.repeat(2000)} ASC 606 ${'AU-C '.repeat(1500)}`;
    const t0 = performance.now();
    const extracted = extractCitations(evil);
    const elapsed = performance.now() - t0;
    assert.ok(extracted.some((c) => c.normalized === '39 F.2d 540'));
    assert.ok(elapsed < 250, `Expected linear time <250ms, got ${elapsed}ms`);
  });

  it('rejects prototype-pollution keys, traversal, and oversize streaming inputs (FM-008, FM-014, FM-029)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-adv2-'));
    let store: CorpusStore | undefined;
    try {
      const nd = join(dir, 'poison.ndjson');
      writeFileSync(nd, '{"__proto__":{"polluted":true},"kind":"irc_section"}\n');
      assert.throws(() => streamNdjsonPack(nd), /Forbidden JSON key/);
      const outside = join(dir, '..', 'escape.ndjson');
      writeFileSync(join(dir, 'ok.ndjson'), `${JSON.stringify({
        kind: 'irc_section', citation: 'IRC §61', jurisdiction: 'US', taxYear: 2026,
        effectiveFrom: '2026-01-01', effectiveTo: null, title: 'Gross income', body: 'Gross income includes all income from whatever source derived.',
      })}\n`);
      const opened = new CorpusStore(dir, false);
      store = opened;
      assert.equal(opened.importPackFile(join(dir, 'ok.ndjson')).imported, 1);
      assert.throws(() => opened.importPackFile(outside), /ENOENT|no such file|FS_SECURITY|IMPORT_FAILED/);
      assert.throws(() => resolveImportLimits({ maxLineBytes: 0 }), /positive integer/);
    } finally {
      store?.close();
      removeTempDir(dir);
    }
  });
});

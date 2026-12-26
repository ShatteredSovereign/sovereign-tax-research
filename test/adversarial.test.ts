import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
import { CorpusStore, parseCorpusPackJson, parseCorpusPackXml } from '../src/corpus/index.ts';
import { verifyMemoCitations } from '../src/verifier/index.ts';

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
      rmSync(dir, { recursive: true, force: true });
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
});

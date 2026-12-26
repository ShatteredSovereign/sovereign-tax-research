import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { CorpusStore, expandTaxSynonyms } from '../src/corpus/index.ts';
import { removeTempDir } from './temp-dir.ts';

describe('synonym expansion, excerpts, and persistent index cache', () => {
  it('expands S corp / QBI / passive loss / depreciation synonyms deterministically', () => {
    assert.ok(expandTaxSynonyms('S corp basis').includes('1120-s'));
    assert.ok(expandTaxSynonyms('QBI SSTB').includes('199a'));
    assert.ok(expandTaxSynonyms('passive loss').includes('469'));
    assert.ok(expandTaxSynonyms('MACRS depreciation').includes('168'));
    assert.equal(expandTaxSynonyms('unrelated widgets'), 'unrelated widgets');
  });

  it('returns highlighted excerpts and finds S-corp queries via Subchapter S synonyms', () => {
    const corpus = new CorpusStore(undefined, true);
    const hits = corpus.search('S corp', { taxYear: 2026, limit: 5 });
    assert.ok(hits.length > 0);
    assert.ok(hits[0]!.excerpt.length > 0);
    assert.ok(hits.some((h) => h.authority.normalizedCitation === 'IRC §1361' || h.authority.body.toLowerCase().includes('s corporation')));
  });

  it('persists a checksum-verified index and rebuilds after corpus mutation', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-idx-'));
    const store = new CorpusStore(dir, true);
    let reloaded: CorpusStore | undefined;
    let rebuilt: CorpusStore | undefined;
    try {
      const first = store.search('qualified business income', { taxYear: 2026 });
      assert.ok(first.length > 0);
      assert.equal(existsSync(join(dir, 'corpus.sqlite')), true);
      store.close();

      const again = new CorpusStore(dir, false);
      reloaded = again;
      const second = again.search('qualified business income', { taxYear: 2026 });
      assert.equal(second[0]!.authority.id, first[0]!.authority.id);
      again.close();

      writeFileSync(join(dir, 'corpus-index.json'), JSON.stringify({ version: 1, corpusDigest: 'deadbeef', checksum: 'nope', snapshot: { avgLen: 1, df: [], docs: [] } }));
      const next = new CorpusStore(dir, false);
      rebuilt = next;
      const third = next.search('IRC §162', { taxYear: 2026 });
      assert.equal(third[0]!.authority.normalizedCitation, 'IRC §162');
    } finally {
      store.close();
      reloaded?.close();
      rebuilt?.close();
      removeTempDir(dir);
    }
  });
});

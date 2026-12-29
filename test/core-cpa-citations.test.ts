import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { CorpusStore, SEED_AUTHORITIES, verifyMemoCitations } from '../src/index.ts';
import { removeTempDir } from './temp-dir.ts';

describe('core CPA practice citations in offline seed corpus', () => {
  it('verifies IRC 168(d)(3), Treas. Reg. 1.168(d)-1, IRC 168(k)(7), Notice 2008-1, IRC 1372, and IRC 6041(a)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-core-cites-'));
    const store = new CorpusStore(dir);
    try {
      for (const rec of SEED_AUTHORITIES) store.upsert(rec);
      const memo = [
        'Under IRC 168(d)(3) and Treas. Reg. 1.168(d)-1, mid-quarter convention applies.',
        'Taxpayer may elect out under IRC 168(k)(7).',
        'S-corp >2% health follows IRS Notice 2008-1 and IRC 1372.',
        'Information returns are required under IRC 6041(a).',
      ].join(' ');
      const res = verifyMemoCitations(memo, store, 2026);
      assert.equal(res.verified, true);
      assert.equal(res.findings.length, 6);
      for (const f of res.findings) {
        assert.equal(f.status, 'verified', `Expected verified for ${f.raw}, got ${f.status}: ${f.message ?? ''}`);
      }
    } finally {
      store.close();
      removeTempDir(dir);
    }
  });
});

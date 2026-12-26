import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { BookmarkStore } from '../src/bookmarks/index.ts';
import { CorpusStore } from '../src/corpus/index.ts';
import { removeTempDir } from './temp-dir.ts';

describe('client-pinned bookmarks, next-year carryforward law-change alerts, and §6694 workpapers', () => {
  it('carries forward permanent bookmarks and flags SHA-256 law changes and missing authorities', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-bm-'));
    const corpus = new CorpusStore(dir, true);
    try {
      // Add 2025 versions of IRC §179 (changed in 2026), IRC §162 (same text/hash), and IRC §999 (missing in 2026)
      const s162_2026 = corpus.findByCitation('IRC §162', 2026)!;
      corpus.upsert({
        id: 'us-irc-179-2025',
        kind: 'irc_section',
        citation: 'IRC §179',
        jurisdiction: 'US',
        taxYear: 2025,
        effectiveFrom: '2025-01-01',
        effectiveTo: '2025-12-31',
        title: 'Election to expense certain depreciable business assets',
        body: '2025 dollar cap text before 2026 statutory adjustment.',
      });
      corpus.upsert({
        id: 'us-irc-162-2025',
        kind: 'irc_section',
        citation: 'IRC §162',
        jurisdiction: 'US',
        taxYear: 2025,
        effectiveFrom: '2025-01-01',
        effectiveTo: null,
        title: s162_2026.title,
        body: s162_2026.body,
      });
      corpus.upsert({
        id: 'us-irc-998-2025',
        kind: 'irc_section',
        citation: 'IRC §998',
        jurisdiction: 'US',
        taxYear: 2025,
        effectiveFrom: '2025-01-01',
        effectiveTo: '2025-12-31',
        title: 'Sunset provision',
        body: 'Sunset after 2025.',
      });

      const store = new BookmarkStore(dir);
      store.pin({
        id: 'bm-179',
        clientId: 'gulf-shrimp',
        taxYear: 2025,
        citation: 'IRC §179',
        returnLine: '4562:L12',
        glAccount: '1500-Equipment',
        preparerNote: 'Elected §179 on processing conveyor.',
        createdBy: 'tyler',
        permanent: true,
      }, corpus);
      store.pin({
        id: 'bm-998',
        clientId: 'gulf-shrimp',
        taxYear: 2025,
        citation: 'IRC §998',
        preparerNote: 'Applied sunset rule in 2025.',
        createdBy: 'tyler',
        permanent: true,
      }, corpus);
      store.pin({
        id: 'bm-temp',
        clientId: 'gulf-shrimp',
        taxYear: 2025,
        citation: 'IRC §162',
        preparerNote: 'One-time 2025 note only.',
        createdBy: 'tyler',
        permanent: false,
      }, corpus);

      const report = store.carryforward(2025, 2026, corpus, 'gulf-shrimp');
      assert.equal(report.totalCarried, 2);
      assert.equal(report.lawChangedCount, 2);
      assert.ok(report.items.every((i) => i.lawChanged));

      const wp = store.exportWorkpaper('gulf-shrimp', 2026, corpus);
      assert.equal(wp.bookmarkCount, 2);
      assert.equal(wp.lawChangedCount, 2);
      assert.equal(wp.sha256.length, 64);
      assert.ok(wp.markdown.includes('IRC §6694 Audit-Defense Research Workpaper'));
      assert.ok(wp.markdown.includes('LAW') || wp.markdown.includes('Law-Change Alert'));

      // Reload from disk
      const reloaded = new BookmarkStore(dir);
      assert.equal(reloaded.list({ clientId: 'gulf-shrimp', taxYear: 2026 }).length, 2);
      assert.throws(() => reloaded.carryforward(2026, 2025, corpus), /must be greater/);
    } finally {
      corpus.close();
      removeTempDir(dir);
    }
  });
});

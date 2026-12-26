import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { sha256Hex } from '../src/core/index.ts';
import { CorpusStore, buildCorpusPack, parseEcfrTitle26, parseUslmTitle26 } from '../src/corpus/index.ts';
import { removeTempDir } from './temp-dir.ts';

const FIX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

describe('offline OLRC USLM and eCFR pack builder', () => {
  it('converts realistic USLM Title 26 XML into official_text IRC records', () => {
    const xml = readFileSync(join(FIX, 'uslm-title26-sample.xml'), 'utf8');
    const inputs = parseUslmTitle26(xml, 2026);
    assert.equal(inputs.length, 3);
    assert.equal(inputs[0]!.citation, 'IRC §162');
    assert.equal(inputs[0]!.contentKind, 'official_text');
    assert.ok((inputs[0]!.body ?? '').includes('ordinary and necessary'));
  });

  it('converts realistic eCFR Title 26 XML in both N-attribute dialects', () => {
    const xml = readFileSync(join(FIX, 'ecfr-title26-sample.xml'), 'utf8');
    const inputs = parseEcfrTitle26(xml, 2025);
    assert.equal(inputs.length, 3);
    assert.equal(inputs[0]!.citation, 'Treas. Reg. §1.162-1');
    assert.equal(inputs[1]!.citation, 'Treas. Reg. §1.199A-5');
    assert.equal(inputs[2]!.citation, 'Treas. Reg. §1.274-5T');
  });

  it('writes a SHA-256-verified NDJSON pack and imports it end-to-end', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-pack-'));
    try {
      const out = join(dir, 'usc.ndjson');
      const manifest = buildCorpusPack({
        source: 'uslm',
        filePath: join(FIX, 'uslm-title26-sample.xml'),
        outPath: out,
        taxYear: 2026,
      });
      const ndjson = readFileSync(out, 'utf8');
      assert.equal(manifest.recordCount, 3);
      assert.ok('packSha256' in manifest);
      assert.equal(manifest.packSha256, sha256Hex(ndjson));
      const store = new CorpusStore(dir, false);
      try {
        const report = store.importPackFile(out);
        assert.equal(report.imported, 3);
        const rec = store.findByCitation('IRC §179', 2026);
        assert.ok(rec !== null);
        assert.equal(rec.contentKind, 'official_text');

        const bundleOut = join(dir, 'bundle.ndjson');
        const bMan = buildCorpusPack({
          source: 'bundle',
          filePath: join(FIX, 'bundle-sample.json'),
          outPath: bundleOut,
          taxYear: 2026,
        });
        assert.equal(bMan.recordCount, 2);
      } finally {
        store.close();
      }
    } finally {
      removeTempDir(dir);
    }
  });

  it('fails closed on truncated USLM/eCFR XML and non-Title sources', () => {
    assert.throws(() => parseUslmTitle26('<uscDoc identifier="/us/usc/t26"><section identifier="/us/usc/t26/s1">', 2026), /Truncated|missing/);
    assert.throws(() => parseEcfrTitle26('<DIV1></DIV1>', 2026), /eCFR|DIV8/);
    assert.throws(() => parseUslmTitle26('<html>not uslm</html>', 2026), /Title 26/);
  });
});

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  ENTITY_PROFILE_SCHEMA,
  assertSafeProfileLocation,
  assertSafeProfilePath,
  loadEntityProfile,
  maskEin,
  maskEntityProfile,
  maskTin,
  parseEntityProfile,
  redactTaxIds,
  saveEntityProfile,
} from '../src/profile/index.ts';
import { BookmarkStore } from '../src/bookmarks/index.ts';
import { CorpusStore } from '../src/corpus/index.ts';
import { PositionStore } from '../src/positions/index.ts';
import { removeTempDir } from './temp-dir.ts';

function sample(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: 'Bayou Books LLC',
    dba: 'Bayou',
    ein: '123456789',
    tin: '987654321',
    entityType: 'llc',
    fiscalYearEnd: '12-31',
    accountingBasis: 'cash',
    state: 'LA',
    parish: 'Orleans',
    address: '100 Main',
    industry: 'Services',
    updatedAt: '2026-12-26T12:00:00.000Z',
    clients: [
      { clientId: 'c1', displayName: 'Client One', tin: '111223333' },
      { clientId: 'c2', displayName: 'Client Two', tin: '' },
    ],
    activeClientId: 'c1',
    ...overrides,
  };
}

describe('shared entity-profile.json', () => {
  it('masks EIN and TIN to last-4 and redacts formatted identifiers', () => {
    assert.equal(maskEin('12-3456789'), '**-***6789');
    assert.equal(maskTin('123-45-6789'), '***-**-6789');
    assert.equal(maskEin('12'), '**-*******');
    const redacted = redactTaxIds('EIN 12-3456789 SSN 123-45-6789 {"ein":"123456789"}');
    assert.equal(redacted.includes('12-3456789'), false);
    assert.equal(redacted.includes('123-45-6789'), false);
    assert.equal(redacted.includes('123456789'), false);
    assert.ok(redacted.includes('**-***6789'));
    assert.ok(redacted.includes('***-**-6789'));
  });

  it('validates schema, writes atomically, and never returns raw EIN in the masked view', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-profile-'));
    try {
      const saved = saveEntityProfile(dir, parseEntityProfile(sample()));
      assert.equal(saved.ein, '123456789');
      const loaded = loadEntityProfile(dir);
      assert.equal(loaded?.legalName, 'Bayou Books LLC');
      const masked = maskEntityProfile(saved);
      assert.equal(masked.maskedEin, '**-***6789');
      assert.equal(masked.maskedTin, '***-**-4321');
      assert.equal(JSON.stringify(masked).includes('123456789'), false);
      assert.equal(loadEntityProfile(dir)?.activeClientId, 'c1');
    } finally {
      removeTempDir(dir);
    }
  });

  it('rejects unknown schema, reserved keys, traversal, vault paths, and file-as-parent', () => {
    assert.throws(() => parseEntityProfile(sample({ schemaVersion: 'nope' })), /schemaVersion/);
    assert.throws(() => parseEntityProfile(sample({ legalName: '' })), /legalName/);
    assert.throws(() => parseEntityProfile({ ...sample(), constructor: { x: 1 } }), /reserved key/);
    assert.throws(() => parseEntityProfile(sample({ ein: '12-345' })), /ein must be 9 digits/);
    assert.throws(() => assertSafeProfilePath('../escape/entity-profile.json'), /traversal/);
    assert.throws(() => assertSafeProfilePath('/tmp/vault/entity-profile.json'), /vault or secret/);
    assert.throws(() => assertSafeProfilePath('C:\\secrets\\entity-profile.json'), /vault or secret/);
    assert.throws(() => assertSafeProfilePath('foo/%2e%2e/entity-profile.json'), /traversal/);

    const dir = mkdtempSync(join(tmpdir(), 'str-profile-fs-'));
    try {
      const blocker = join(dir, 'blocker');
      writeFileSync(blocker, 'not-a-dir');
      assert.throws(() => assertSafeProfileLocation(join(blocker, 'entity-profile.json')), /file as a parent/);
      const target = join(dir, 'real.json');
      writeFileSync(target, '{}\n');
      try {
        symlinkSync(target, join(dir, 'entity-profile.json'));
        assert.throws(() => loadEntityProfile(dir), /symlink|regular file/);
      } catch (err) {
        if (!(err instanceof Error) || !/EPERM|ENOTSUP|EACCES/.test(err.message)) throw err;
      }
    } finally {
      removeTempDir(dir);
    }
  });

  it('scopes bookmarks and positions by clientId under the entity profile', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-scope-'));
    const corpus = new CorpusStore(dir);
    try {
      saveEntityProfile(dir, parseEntityProfile(sample()));
      const bookmarks = new BookmarkStore(dir);
      bookmarks.pin({ clientId: 'c1', taxYear: 2026, citation: 'IRC §179', preparerNote: 'c1 note', createdBy: 'ui' }, corpus);
      bookmarks.pin({ clientId: 'c2', taxYear: 2026, citation: 'IRC §162', preparerNote: 'c2 note', createdBy: 'ui' }, corpus);
      assert.equal(bookmarks.list({ clientId: 'c1' }).length, 1);
      assert.equal(bookmarks.list({ clientId: 'c2' })[0]?.preparerNote, 'c2 note');

      const positions = new PositionStore(dir);
      positions.publishPosition({
        topicKey: 'memo-c1', layer: 'client_override', clientId: 'c1', taxYear: 2026,
        title: 'C1 memo', stance: 'Rely on IRC 179', citations: ['IRC §179'], changedBy: 'ui',
      });
      positions.publishPosition({
        topicKey: 'memo-c2', layer: 'client_override', clientId: 'c2', taxYear: 2026,
        title: 'C2 memo', stance: 'Rely on IRC 162', citations: ['IRC §162'], changedBy: 'ui',
      });
      assert.equal(positions.listPositions().filter((p) => p.clientId === 'c1').length, 1);
      mkdirSync(join(dir, 'ok'), { recursive: true });
    } finally {
      corpus.close();
      removeTempDir(dir);
    }
  });
});

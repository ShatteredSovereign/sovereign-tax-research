import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  ENTITY_PROFILE_SCHEMA,
  assertSafeProfileLocation,
  assertSafeProfilePath,
  loadEntityProfile,
  maskAccountNumber,
  maskEin,
  maskEntityProfile,
  maskProfileTree,
  maskTin,
  parseEntityProfile,
  redactTaxIds,
  saveEntityProfile,
} from '../src/profile/index.ts';
import { BookmarkStore } from '../src/bookmarks/index.ts';
import { CorpusStore } from '../src/corpus/index.ts';
import { PositionStore } from '../src/positions/index.ts';
import { removeTempDir } from './temp-dir.ts';

const GOLDEN_FIXTURE = {
  schemaVersion: ENTITY_PROFILE_SCHEMA,
  companyId: 'SYN-001',
  clientId: 'SYN-001',
  legalName: 'Synthetic Test Holdings LLC',
  entityType: 'smllc',
  ein: '12-3456789',
  address: {
    line1: '100 Synthetic Way',
    city: 'Baton Rouge',
    state: 'LA',
    postalCode: '70801',
    country: 'US',
  },
  state: 'LA',
  fiscalYearEnd: '12-31',
  accountingMethod: 'accrual',
  taxYear: 2026,
  stateRegistrations: [
    { state: 'LA', accountType: 'withholding', accountNumber: 'LA-99887766' },
    { state: 'LA', accountType: 'sales', accountNumber: 'LA-55443322' },
  ],
  payroll: { payFrequency: 'biweekly', accountHint: 'keep-payroll' },
  salesTax: { filingFrequency: 'monthly', accountHint: 'keep-sales' },
  fixedAssets: { convention: 'half-year', accountHint: 'keep-assets' },
  phone: '225-555-0100',
  email: 'tax@synthetic.test',
  naicsCode: '541211',
};

function sample(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: 'Bayou Books LLC',
    dba: 'Bayou',
    ein: '123456789',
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
    assert.equal(maskTin('123-45-6789'), '**-***6789');
    assert.equal(maskEin('12'), '**-*******');
    assert.equal(maskAccountNumber('LA-99887766'), '****7766');
    const redacted = redactTaxIds('EIN 12-3456789 SSN 123-45-6789 {"ein":"123456789","accountNumber":"LA-99887766"}');
    assert.equal(redacted.includes('12-3456789'), false);
    assert.equal(redacted.includes('123-45-6789'), false);
    assert.equal(redacted.includes('123456789'), false);
    assert.equal(redacted.includes('LA-99887766'), false);
    assert.ok(redacted.includes('**-***6789'));
    assert.ok(redacted.includes('****7766'));
    const tree = maskProfileTree({
      ein: '12-3456789',
      stateTaxIds: { LA: 'LA-99887766' },
      nested: [{ accountNumber: 'LA-55443322' }],
    }) as { ein: string; stateTaxIds: { LA: string }; nested: { accountNumber: string }[] };
    assert.equal(tree.ein, '**-***6789');
    assert.equal(tree.stateTaxIds.LA, '****7766');
    assert.equal(tree.nested[0]?.accountNumber, '****3322');
  });

  it('validates schema, writes atomically, and never returns raw EIN in the masked view', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-profile-'));
    try {
      const saved = saveEntityProfile(dir, parseEntityProfile(sample()));
      assert.equal(saved.ein, '12-3456789');
      const loaded = loadEntityProfile(dir);
      assert.equal(loaded?.legalName, 'Bayou Books LLC');
      const masked = maskEntityProfile(saved);
      assert.equal(masked.maskedEin, '**-***6789');
      assert.equal(masked.maskedTin, '**-***6789');
      assert.equal(JSON.stringify(masked).includes('123456789'), false);
      assert.equal(loadEntityProfile(dir)?.activeClientId, 'c1');
    } finally {
      removeTempDir(dir);
    }
  });

  it('round-trips the canonical golden fixture and masks display identifiers', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-golden-'));
    try {
      writeFileSync(join(dir, 'entity-profile.json'), `${JSON.stringify(GOLDEN_FIXTURE, null, 2)}\n`);
      const parsed = parseEntityProfile(GOLDEN_FIXTURE);
      assert.equal(parsed.companyId, 'SYN-001');
      assert.equal(parsed.clientId, 'SYN-001');
      assert.equal(parsed.legalName, 'Synthetic Test Holdings LLC');
      assert.equal(parsed.entityType, 'smllc');
      assert.equal(parsed.ein, '12-3456789');
      assert.equal(parsed.address.line1, '100 Synthetic Way');
      const masked = maskEntityProfile(parsed);
      assert.equal(masked.maskedEin, '**-***6789');
      assert.equal(masked.stateRegistrations[0]?.maskedAccountNumber, '****7766');
      assert.equal(masked.stateRegistrations[1]?.maskedAccountNumber, '****3322');
      const display = JSON.stringify(masked);
      assert.equal(display.includes('12-3456789'), false);
      assert.equal(display.includes('LA-99887766'), false);
      assert.equal(display.includes('LA-55443322'), false);
      saveEntityProfile(dir, {});
      saveEntityProfile(dir, { legalName: 'Synthetic Test Holdings LLC' });
      const roundTrip = JSON.parse(readFileSync(join(dir, 'entity-profile.json'), 'utf8')) as Record<string, unknown>;
      for (const [key, value] of Object.entries(GOLDEN_FIXTURE)) {
        assert.deepEqual(roundTrip[key], value);
      }
      assert.deepEqual(roundTrip['payroll'], GOLDEN_FIXTURE.payroll);
      assert.deepEqual(roundTrip['salesTax'], GOLDEN_FIXTURE.salesTax);
      assert.deepEqual(roundTrip['fixedAssets'], GOLDEN_FIXTURE.fixedAssets);
    } finally {
      removeTempDir(dir);
    }
  });

  it('accepts aliases, preserves unknown keys, and fails closed on conflicts', () => {
    const aliased = parseEntityProfile({
      schema: ENTITY_PROFILE_SCHEMA,
      entityName: 'Alias Holdings LLC',
      dbaName: 'Alias',
      tin: '123456789',
      entityType: 'Single Member LLC',
      filingState: 'LA',
      accountingMethod: 'hybrid',
      fiscalYearEnd: '2026-06-30',
      address: { street: '9 Alias St', city: 'Lafayette', state: 'LA', zip: '70501' },
      payroll: { keep: true },
    });
    assert.equal(aliased.legalName, 'Alias Holdings LLC');
    assert.equal(aliased.ein, '12-3456789');
    assert.equal(aliased.entityType, 'smllc');
    assert.equal(aliased.fiscalYearEnd, '06-30');
    assert.equal(aliased.address.line1, '9 Alias St');
    assert.equal(aliased.address.postalCode, '70501');
    assert.equal(aliased.extras['payroll'] !== undefined, true);
    assert.throws(() => parseEntityProfile(sample({ schema: 'other' })), /schema/);
    assert.throws(() => parseEntityProfile(sample({ legalName: 'A', entityName: 'B' })), /must match/);
    assert.throws(() => parseEntityProfile(sample({ entityType: 'not_a_type' })), /not_a_type/);
    assert.throws(() => parseEntityProfile({ ...sample(), payroll: { constructor: { x: 1 } } }), /reserved key/);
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

  it('loads a profile whose ancestor directory is a symlink to a real folder', () => {
    const realParent = mkdtempSync(join(tmpdir(), 'str-real-parent-'));
    const holder = mkdtempSync(join(tmpdir(), 'str-link-holder-'));
    const linkParent = join(holder, 'link');
    try {
      symlinkSync(realParent, linkParent);
      const workspace = join(linkParent, 'workspace');
      mkdirSync(workspace);
      saveEntityProfile(workspace, { legalName: 'Linked Parent LLC', ein: '123456789' });
      assert.equal(loadEntityProfile(workspace)?.legalName, 'Linked Parent LLC');
    } catch (err) {
      if (!(err instanceof Error) || !/EPERM|ENOTSUP|EACCES/.test(err.message)) throw err;
    } finally {
      removeTempDir(realParent);
      removeTempDir(holder);
    }
  });

  it('scopes bookmarks and positions by clientId under the entity profile', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-scope-'));
    const corpus = new CorpusStore(dir);
    try {
      writeFileSync(join(dir, 'entity-profile.json'), `${JSON.stringify(sample(), null, 2)}\n`);
      saveEntityProfile(dir, { legalName: 'Bayou Books LLC' });
      const disk = JSON.parse(readFileSync(join(dir, 'entity-profile.json'), 'utf8')) as { entityType: string };
      assert.equal(disk.entityType, 'llc');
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

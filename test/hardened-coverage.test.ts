/**
 * Branch coverage for shared entity-profile containment, masking, and hardened UI auth.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  ENTITY_PROFILE_SCHEMA,
  assertSafeProfilePath,
  containsRawTaxId,
  loadEntityProfile,
  maskAccountNumber,
  maskEntityProfile,
  maskProfileTree,
  maskTin,
  parseEntityProfile,
  redactTaxIds,
  resolveActiveClientId,
  saveEntityProfile,
} from '../src/profile/index.ts';
import { openLoopbackBrowser } from '../src/cli/browser-open.ts';
import {
  assertLoopbackOpenUrl,
  assertUiPort,
  isAllowedOrigin,
  isLoopbackHostHeader,
} from '../src/ui/loopback.ts';
import { startTaxResearchServer } from '../src/ui/index.ts';
import { removeTempDir } from './temp-dir.ts';

function sample(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: 'Coverage LLC',
    entityType: 'llc',
    accountingBasis: 'cash',
    ein: '123456789',
    clients: [{ clientId: 'c1', displayName: 'One', tin: '111223333' }],
    activeClientId: 'c1',
    extraFlag: true,
    ...overrides,
  };
}

function requestStatus(
  port: number,
  path: string,
  headers: Record<string, string>,
  method = 'GET',
): Promise<number> {
  return new Promise((resolveStatus, rejectStatus) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      res.resume();
      res.on('end', () => { resolveStatus(res.statusCode ?? 0); });
    });
    req.on('error', rejectStatus);
    req.end();
  });
}

describe('hardened coverage branches', () => {
  it('covers masking, validation, path, and store error branches', () => {
    assert.equal(maskTin('12'), '**-*******');
    assert.equal(maskAccountNumber('12'), '****');
    assert.equal((maskProfileTree({ ein: '' }) as { ein: string }).ein, '');
    assert.equal(containsRawTaxId('EIN 12-3456789'), true);
    assert.equal(containsRawTaxId('**-***6789'), false);
    const labeled = redactTaxIds('TIN 987654321 SSN 111223333 {"tin":"987654321"}');
    assert.equal(labeled.includes('987654321'), false);
    assert.ok(labeled.includes('**-***4321'));

    assert.throws(() => parseEntityProfile(null), /JSON object/);
    assert.throws(() => parseEntityProfile(sample({ legalName: 'bad\u0001name' })), /invalid/);
    assert.throws(() => parseEntityProfile(sample({ legalName: 12 })), /must be a string/);
    assert.throws(() => parseEntityProfile(sample({ tin: '12-34' })), /ein must be 9 digits/);
    assert.throws(() => parseEntityProfile(sample({ entityType: 'not_a_type' })), /entityType/);
    assert.throws(() => parseEntityProfile(sample({ accountingBasis: 'fifo' })), /cash, accrual, or hybrid/);
    assert.throws(() => parseEntityProfile(sample({ ein: '123456789', tin: '987654321' })), /ein and tin must match/);
    assert.throws(() => parseEntityProfile(sample({ taxYear: 1800 })), /taxYear/);
    const mapped = parseEntityProfile(sample({ stateTaxIds: { LA: 'LA-99887766' }, payrollAccountIds: { LA: 'LA-55443322' } }));
    assert.equal(mapped.stateRegistrations.some((row) => row.accountNumber === 'LA-99887766'), true);
    assert.throws(() => parseEntityProfile(sample({ stateTaxIds: { LA: 12 } })), /must be strings/);
    assert.throws(() => parseEntityProfile(sample({ state: 'L1' })), /2-letter/);
    assert.throws(() => parseEntityProfile(sample({ fiscalYearEnd: '13-40' })), /MM-DD/);
    assert.throws(() => parseEntityProfile(sample({ updatedAt: 'yesterday' })), /ISO-8601/);
    assert.throws(() => parseEntityProfile(sample({ clients: 'nope' })), /must be an array/);
    assert.throws(() => parseEntityProfile(sample({
      clients: [
        { clientId: 'c1', displayName: 'One', tin: '' },
        { clientId: 'c1', displayName: 'Dup', tin: '' },
      ],
    })), /duplicate clientId/);
    assert.throws(() => parseEntityProfile(sample({ activeClientId: 'missing' })), /not in clients/);
    const parsed = parseEntityProfile(sample());
    assert.equal(parsed.extras['extraFlag'], true);
    assert.equal(resolveActiveClientId(null), '');
    assert.equal(resolveActiveClientId(parsed, 'c1'), 'c1');
    assert.equal(maskEntityProfile({ ...parsed, ein: '', tin: '' }).maskedEin, '');

    assert.throws(() => assertSafeProfilePath(''), /must not be empty/);
    assert.throws(() => assertSafeProfilePath('foo\0bar'), /NUL/);
    assert.equal(assertSafeProfilePath('foo/%E0%A4%A/ok').includes('ok'), true);
    assert.equal(assertSafeProfilePath('/tmp/str-safe-profile').includes('str-safe-profile'), true);

    const dir = mkdtempSync(join(tmpdir(), 'str-cov-profile-'));
    try {
      assert.equal(loadEntityProfile(dir), null);
      const saved = saveEntityProfile(dir, parseEntityProfile(sample()));
      const updated = saveEntityProfile(dir, { legalName: 'Renamed LLC' });
      assert.equal(updated.legalName, 'Renamed LLC');
      assert.equal(updated.ein, saved.ein);
      writeFileSync(join(dir, 'entity-profile.json'), '{not-json');
      assert.throws(() => loadEntityProfile(dir), /invalid|JSON|Unexpected/);
      const nested = mkdtempSync(join(tmpdir(), 'str-cov-dir-'));
      try {
        mkdirSync(join(nested, 'entity-profile.json'));
        assert.throws(() => loadEntityProfile(nested), /regular file/);
      } finally {
        removeTempDir(nested);
      }
    } finally {
      removeTempDir(dir);
    }
  });

  it('covers loopback helpers, browser launchers, and remaining UI auth branches', async () => {
    assert.throws(() => assertUiPort(-1), /Invalid --port/);
    assert.throws(() => assertUiPort(1.5), /Invalid --port/);
    assert.equal(assertUiPort(undefined), 0);
    assert.equal(isLoopbackHostHeader(undefined), false);
    assert.equal(isLoopbackHostHeader('localhost:4318'), true);
    assert.equal(isAllowedOrigin(undefined), true);
    assert.equal(isAllowedOrigin('http://localhost:9'), true);
    assert.equal(isAllowedOrigin('https://127.0.0.1'), false);
    assert.equal(isAllowedOrigin('not a url'), false);
    assert.equal(assertLoopbackOpenUrl('http://localhost:9/'), 'http://localhost:9/');
    assert.throws(() => assertLoopbackOpenUrl('not a url'), /non-loopback/);

    let launched = '';
    const stub = (command: string, args: readonly string[]) => {
      launched = `${command} ${args.join(' ')}`;
      return { unref() { /* test stub */ } };
    };
    openLoopbackBrowser('http://127.0.0.1:9/', stub, 'darwin');
    assert.ok(launched.startsWith('open '));
    openLoopbackBrowser('http://127.0.0.1:9/', stub, 'win32');
    assert.ok(launched.startsWith('explorer.exe '));

    const dir = mkdtempSync(join(tmpdir(), 'str-cov-ui-'));
    const started = await startTaxResearchServer({ dataDir: join(dir, 'tax-research'), workspaceRoot: dir, port: 0 });
    const auth = { Authorization: `Bearer ${started.sessionToken}` };
    const mutate = {
      ...auth,
      'content-type': 'application/json',
      'X-CSRF-Token': started.csrfToken,
      Origin: started.url,
    };
    try {
      assert.equal(await requestStatus(started.port, '/', { Host: 'evil.example' }), 400);
      const cookieHome = await fetch(started.url, { headers: { Cookie: `str_session=${started.sessionToken}` } });
      assert.equal(cookieHome.status, 200);
      const headerHome = await fetch(`${started.url}/api/summary`, {
        headers: { 'X-Session-Token': started.sessionToken },
      });
      assert.equal(headerHome.status, 200);

      const bookmarks = await (await fetch(`${started.url}/api/bookmarks`, { headers: auth })).json() as { bookmarks: unknown[] };
      assert.equal(bookmarks.bookmarks.length, 0);
      const positions = await (await fetch(`${started.url}/api/positions`, { headers: auth })).json() as { positions: unknown[] };
      assert.equal(positions.positions.length, 0);
      const search = await (await fetch(`${started.url}/api/search?q=IRC+179&taxYear=nope`, { headers: auth })).json() as { results: unknown[] };
      assert.ok(search.results.length >= 1);

      const noProfile = await fetch(`${started.url}/api/client`, {
        method: 'POST',
        headers: mutate,
        body: JSON.stringify({ clientId: 'c1' }),
      });
      assert.equal(noProfile.status, 400);

      const arrayBody = await fetch(`${started.url}/api/verify-memo`, {
        method: 'POST',
        headers: mutate,
        body: '[]',
      });
      assert.equal(arrayBody.status, 400);

      const hugeStatus = await new Promise<number>((resolveHuge) => {
        const req = http.request({
          host: '127.0.0.1',
          port: started.port,
          path: '/api/verify-memo',
          method: 'POST',
          headers: mutate,
        }, (res) => {
          res.resume();
          res.on('end', () => { resolveHuge(res.statusCode ?? 0); });
        });
        req.on('error', () => { resolveHuge(400); });
        req.end(`{"memoText":"${'x'.repeat(1_048_600)}"}`);
      });
      assert.equal(hugeStatus, 400);

      const put = await fetch(`${started.url}/api/shutdown`, { method: 'PUT', headers: mutate });
      assert.equal(put.status, 404);

      const saved = await fetch(`${started.url}/api/entity-profile`, {
        method: 'POST',
        headers: mutate,
        body: JSON.stringify({
          legalName: 'Coverage LLC',
          entityType: 'llc',
          accountingBasis: 'cash',
          clients: [{ clientId: 'c1', displayName: 'One', tin: '' }],
          activeClientId: 'c1',
        }),
      });
      assert.equal(saved.status, 200);
      const switched = await fetch(`${started.url}/api/client`, {
        method: 'POST',
        headers: mutate,
        body: JSON.stringify({ clientId: 'c1' }),
      });
      assert.equal(switched.status, 200);
    } finally {
      await started.close();
      removeTempDir(dir);
    }
  });
});

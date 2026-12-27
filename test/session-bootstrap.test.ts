import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { startTaxResearchServer } from '../src/ui/index.ts';
import {
  isBrowserPagePath,
  readQuerySessionToken,
  sessionCookieHeader,
} from '../src/ui/session.ts';
import { removeTempDir } from './temp-dir.ts';

const STALE_TOKEN = 'ab'.repeat(32);

function cookieHeader(token: string): string {
  return `str_session=${token}`;
}

function assertBootstrapCookie(setCookie: string | null, sessionToken: string): void {
  assert.ok(setCookie !== null);
  assert.ok(setCookie.includes(`str_session=${sessionToken}`));
  assert.ok(setCookie.includes('HttpOnly'));
  assert.ok(setCookie.includes('SameSite=Strict'));
  assert.ok(setCookie.includes('Path=/'));
}

describe('UI session bootstrap', () => {
  it('prefers ?token= over a stale cookie and bootstraps a fresh session', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-session-boot-'));
    const started = await startTaxResearchServer({ dataDir: join(dir, 'tax-research'), workspaceRoot: dir, port: 0 });
    try {
      const stale = await fetch(`${started.url}/?token=${started.sessionToken}`, {
        headers: { Cookie: cookieHeader(STALE_TOKEN) },
        redirect: 'manual',
      });
      assert.equal(stale.status, 302);
      assert.equal(stale.headers.get('location'), '/');
      assertBootstrapCookie(stale.headers.get('set-cookie'), started.sessionToken);

      const home = await fetch(started.url, { headers: { Cookie: cookieHeader(started.sessionToken) } });
      assert.equal(home.status, 200);
      const html = await home.text();
      assert.ok(html.includes('Tax Authority Search'));
      assert.ok(html.includes("credentials: 'same-origin'"));
      assert.equal(html.includes('sessionStorage.getItem'), false);

      const search179 = await (await fetch(`${started.url}/api/search?q=179`, {
        headers: { Cookie: cookieHeader(started.sessionToken) },
      })).json() as { results: Array<{ authority: { normalizedCitation: string } }> };
      assert.ok(search179.results.length >= 1);
      assert.ok(search179.results.some((row) => row.authority.normalizedCitation.includes('179')));

      const searchQbi = await (await fetch(`${started.url}/api/search?q=QBI`, {
        headers: { Cookie: cookieHeader(started.sessionToken) },
      })).json() as { results: unknown[] };
      assert.ok(searchQbi.results.length >= 1);
    } finally {
      await started.close();
      removeTempDir(dir);
    }
  });

  it('rejects a stale cookie, a wrong ?token=, and bootstraps /index.html', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-session-deny-'));
    const started = await startTaxResearchServer({ dataDir: join(dir, 'tax-research'), workspaceRoot: dir, port: 0 });
    try {
      const staleOnly = await fetch(started.url, { headers: { Cookie: cookieHeader(STALE_TOKEN) } });
      assert.equal(staleOnly.status, 401);
      assert.deepEqual(await staleOnly.json(), { error: 'Session token required' });

      const wrong = await fetch(`${started.url}/?token=wrong`, { redirect: 'manual' });
      assert.equal(wrong.status, 401);

      const wrongWithCookie = await fetch(`${started.url}/?token=${STALE_TOKEN}`, {
        headers: { Cookie: cookieHeader(started.sessionToken) },
        redirect: 'manual',
      });
      assert.equal(wrongWithCookie.status, 401);

      const indexBoot = await fetch(`${started.url}/index.html?token=${started.sessionToken}`, { redirect: 'manual' });
      assert.equal(indexBoot.status, 302);
      assert.equal(indexBoot.headers.get('location'), '/');
      assertBootstrapCookie(indexBoot.headers.get('set-cookie'), started.sessionToken);

      const indexHome = await fetch(`${started.url}/index.html`, {
        headers: { Cookie: cookieHeader(started.sessionToken) },
      });
      assert.equal(indexHome.status, 200);
      assert.ok((await indexHome.text()).includes('Sovereign Tax Research'));
    } finally {
      await started.close();
      removeTempDir(dir);
    }
  });

  it('reads query tokens before cookies and names browser page paths', () => {
    assert.equal(isBrowserPagePath('/'), true);
    assert.equal(isBrowserPagePath('/index.html'), true);
    assert.equal(isBrowserPagePath('/api/search'), false);
    assert.equal(readQuerySessionToken(new URL('http://127.0.0.1/')), undefined);
    assert.equal(readQuerySessionToken(new URL('http://127.0.0.1/?token=')), '');
    assert.equal(sessionCookieHeader('abc'), 'str_session=abc; HttpOnly; SameSite=Strict; Path=/');
  });
});

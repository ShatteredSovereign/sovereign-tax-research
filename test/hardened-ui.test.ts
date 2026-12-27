import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ENTITY_PROFILE_SCHEMA, saveEntityProfile, parseEntityProfile } from '../src/profile/index.ts';
import { startTaxResearchServer } from '../src/ui/index.ts';
import { openLoopbackBrowser } from '../src/cli/browser-open.ts';
import { shouldOpenBrowser } from '../src/cli/ui-launch.ts';
import { bookmarksForClient, positionsForClient } from '../src/ui/api-get.ts';
import { removeTempDir } from './temp-dir.ts';

function auth(started: { sessionToken: string }): Record<string, string> {
  return { Authorization: `Bearer ${started.sessionToken}` };
}

function mutate(started: { sessionToken: string; csrfToken: string; url: string }): Record<string, string> {
  return {
    ...auth(started),
    'content-type': 'application/json',
    'X-CSRF-Token': started.csrfToken,
    Origin: started.url,
  };
}

describe('hardened loopback UI', () => {
  it('requires a session token, CSRF, and loopback Origin, then shuts down cleanly', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-hard-ui-'));
    const started = await startTaxResearchServer({ dataDir: join(dir, 'tax-research'), workspaceRoot: dir, port: 0 });
    try {
      assert.equal(started.url.startsWith('http://127.0.0.1:'), true);
      assert.equal((await fetch(started.url)).status, 401);
      assert.equal((await fetch(`${started.url}/api/summary`)).status, 401);

      const boot = await fetch(`${started.url}/?token=${started.sessionToken}`, { redirect: 'manual' });
      assert.equal(boot.status, 302);
      assert.equal(boot.headers.get('location'), '/');
      const home = await fetch(started.url, { headers: { Cookie: `str_session=${started.sessionToken}` } });
      assert.equal(home.status, 200);
      const html = await home.text();
      assert.ok(html.includes('Tax Authority Search'));
      assert.ok(html.includes('Citation Verification'));
      assert.ok(html.includes('Position Memo'));
      assert.equal(html.includes('cdn.'), false);

      const noCsrf = await fetch(`${started.url}/api/verify-memo`, {
        method: 'POST',
        headers: { ...auth(started), 'content-type': 'application/json', Origin: started.url },
        body: JSON.stringify({ memoText: 'IRC §179', taxYear: 2026 }),
      });
      assert.equal(noCsrf.status, 403);

      const cross = await fetch(`${started.url}/api/verify-memo`, {
        method: 'POST',
        headers: { ...mutate(started), Origin: 'http://evil.example' },
        body: JSON.stringify({ memoText: 'IRC §179', taxYear: 2026 }),
      });
      assert.equal(cross.status, 403);

      const saved = await fetch(`${started.url}/api/entity-profile`, {
        method: 'POST',
        headers: mutate(started),
        body: JSON.stringify({
          legalName: 'Setup Co',
          ein: '123456789',
          entityType: 'llc',
          accountingBasis: 'cash',
          clients: [{ clientId: 'c1', displayName: 'One', tin: '111223333' }],
          activeClientId: 'c1',
        }),
      });
      assert.equal(saved.status, 200);
      const savedBody = await saved.text();
      assert.equal(savedBody.includes('123456789'), false);
      assert.ok(savedBody.includes('**-***6789'));

      const profile = await (await fetch(`${started.url}/api/entity-profile`, { headers: auth(started) })).text();
      assert.equal(profile.includes('123456789'), false);

      const pin = await fetch(`${started.url}/api/bookmarks`, {
        method: 'POST',
        headers: mutate(started),
        body: JSON.stringify({ clientId: 'c1', taxYear: 2026, citation: 'IRC §179', preparerNote: 'tractor', createdBy: 'ui' }),
      });
      assert.equal(pin.status, 200);
      const listed = await (await fetch(`${started.url}/api/bookmarks?clientId=c1`, { headers: auth(started) })).json() as { bookmarks: unknown[] };
      assert.equal(listed.bookmarks.length, 1);
      const other = await (await fetch(`${started.url}/api/bookmarks?clientId=c2`, { headers: auth(started) })).json() as { bookmarks: unknown[] };
      assert.equal(other.bookmarks.length, 0);

      const memo = await fetch(`${started.url}/api/positions`, {
        method: 'POST',
        headers: mutate(started),
        body: JSON.stringify({
          clientId: 'c1', taxYear: 2026, title: '179 memo', stance: 'Section 179 applies', citations: ['IRC §179'], changedBy: 'ui',
        }),
      });
      assert.equal(memo.status, 200);

      const shut = await fetch(`${started.url}/api/shutdown`, { method: 'POST', headers: mutate(started) });
      assert.equal(shut.status, 200);
    } finally {
      await started.close();
      removeTempDir(dir);
    }
  });

  it('scopes helpers, browser open plans, and --no-open defaults', () => {
    assert.deepEqual(bookmarksForClient([], ''), []);
    assert.equal(positionsForClient([{ clientId: null }, { clientId: 'c1' }, { clientId: 'c2' }] as never, 'c1').length, 2);
    assert.equal(shouldOpenBrowser(new Map([['no-open', 'true']]), true, false), false);
    assert.equal(shouldOpenBrowser(new Map(), false, false), false);
    assert.equal(shouldOpenBrowser(new Map(), true, true), false);
    let launched = '';
    openLoopbackBrowser('http://127.0.0.1:9/', (command, args) => {
      launched = `${command} ${args.join(' ')}`;
      return { unref() { /* test stub */ } };
    }, 'linux');
    assert.ok(launched.includes('xdg-open'));
    assert.throws(() => openLoopbackBrowser('http://example.com/', () => ({ unref() { /* stub */ } })), /non-loopback/);
  });

  it('starts str ui through process.execPath, binds 127.0.0.1, and exits after shutdown', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-ui-cli-'));
    saveEntityProfile(dir, parseEntityProfile({
      schemaVersion: ENTITY_PROFILE_SCHEMA,
      legalName: 'CLI Co',
      entityType: 'llc',
      accountingBasis: 'cash',
    }));
    const child = spawn(process.execPath, ['--experimental-strip-types', 'src/cli/bin.ts', 'ui', '--port', '0', '--no-open', '--data-dir', dir], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    try {
      const started = await waitForJson(child);
      assert.equal(started.bind, '127.0.0.1');
      const token = new URL(started.url).searchParams.get('token') ?? '';
      const origin = `http://127.0.0.1:${String(started.port)}`;
      const boot = await fetch(started.url, { redirect: 'manual' });
      assert.equal(boot.status, 302);
      const home = await fetch(`${origin}/`, { headers: { Cookie: `str_session=${token}` } });
      assert.equal(home.status, 200);
      const html = await home.text();
      const csrf = /name="str-csrf" content="([0-9a-f]+)"/.exec(html)?.[1] ?? '';
      const shut = await fetch(`${origin}/api/shutdown`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-CSRF-Token': csrf,
          Origin: origin,
        },
      });
      assert.equal(shut.status, 200);
      const code = await waitForExit(child);
      assert.equal(code, 0);
    } finally {
      if (child.exitCode === null) child.kill('SIGTERM');
      removeTempDir(dir);
    }
  });
});

async function waitForJson(
  child: ReturnType<typeof spawn>,
): Promise<{ url: string; port: number; bind: string }> {
  return await new Promise((resolveJson, rejectJson) => {
    let stdout = '';
    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => {
      stdout += chunk;
      const text = stdout.trim();
      if (text.startsWith('{') && text.endsWith('}')) {
        resolveJson(JSON.parse(text) as { url: string; port: number; bind: string });
      }
    });
    child.once('exit', (code) => {
      rejectJson(new Error(`ui exited early: ${String(code)} ${stdout}`));
    });
  });
}

async function waitForExit(child: ReturnType<typeof spawn>): Promise<number | null> {
  if (child.exitCode !== null) return child.exitCode;
  return await new Promise((resolveExit) => {
    child.once('exit', (code) => { resolveExit(code); });
  });
}

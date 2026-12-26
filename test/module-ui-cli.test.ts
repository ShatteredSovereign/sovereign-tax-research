import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { runCli } from '../src/cli/main.ts';
import { checkNpmUpdate, compareSemverCore } from '../src/cli/check-update.ts';
import { buildAgeHintLine } from '../src/cli/update-notice.ts';
import {
  SOVEREIGN_MODULE_CONTRACT,
  TAX_RESEARCH_CONTRACT_TAG,
  TAX_RESEARCH_MANIFEST,
  assertSeatPermission,
  canPerformAction,
  createStandaloneContext,
  resolveModuleDataDir,
} from '../src/module-contract/index.ts';
import { escapeHtml, renderSovereignEmblemSvg, startTaxResearchServer } from '../src/ui/index.ts';

describe('module contract, RBAC, Flagship Web UI, and CLI', () => {
  it('exports valid sovereign.module.v1 manifest, tutorial steps, and RBAC', () => {
    assert.equal(TAX_RESEARCH_MANIFEST.contract, SOVEREIGN_MODULE_CONTRACT);
    assert.equal(TAX_RESEARCH_MANIFEST.moduleContractTag, TAX_RESEARCH_CONTRACT_TAG);
    assert.ok(TAX_RESEARCH_MANIFEST.tutorialSteps.length >= 4);

    const ctx = createStandaloneContext('Castille CPAs', 2026);
    assert.equal(ctx.activeSeatRole, 'owner');

    assert.equal(canPerformAction('owner', 'position:publish_firm_mandatory'), true);
    assert.equal(canPerformAction('partner', 'position:publish_partner'), true);
    assert.equal(canPerformAction('partner', 'position:publish_firm_mandatory'), false);
    assert.equal(canPerformAction('staff', 'position:reply'), true);
    assert.equal(canPerformAction('bookkeeper', 'position:reply'), false);
    assert.throws(() => assertSeatPermission('readonly', 'bookmark:write'), /not permitted/);

    const dir = mkdtempSync(join(tmpdir(), 'str-mod-'));
    try {
      assert.ok(resolveModuleDataDir(dir).endsWith('tax-research'));
      assert.ok(resolveModuleDataDir(dir, { activeCompanyId: 'firm1', activeBooksPath: null }).includes('firm1'));
      assert.ok(resolveModuleDataDir(dir, { activeCompanyId: 'firm1', activeBooksPath: join(dir, 'books.db') }).endsWith('tax-research'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('serves Flagship Dark/Light UI on 127.0.0.1 with strict security headers and JSON APIs', async () => {
    assert.equal(escapeHtml(`<script>"&'</script>`), "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;");
    assert.ok(renderSovereignEmblemSvg(32).includes('<svg'));
    assert.ok(renderSovereignEmblemSvg(Number.NaN).includes('width="28"'));

    const dir = mkdtempSync(join(tmpdir(), 'str-ui-'));
    const { server, url } = await startTaxResearchServer({ dataDir: dir, port: 0 });
    try {
      const home = await fetch(url);
      assert.equal(home.status, 200);
      assert.equal(home.headers.get('x-frame-options'), 'DENY');
      assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
      const html = await home.text();
      assert.ok(html.includes('data-theme="dark"'));
      assert.ok(html.includes('Paper-Light'));
      assert.ok(html.includes('Replay Tutorial'));
      assert.ok(html.includes('Ctrl+K'));

      const sum = await (await fetch(`${url}/api/summary`)).json() as { authoritiesCount: number };
      assert.ok(sum.authoritiesCount >= 18);

      const search = await (await fetch(`${url}/api/search?q=IRC+179&taxYear=2026`)).json() as { results: unknown[] };
      assert.ok(search.results.length >= 1);

      const line = await (await fetch(`${url}/api/form-line?line=1040:L13`)).json() as { authorities: unknown[] };
      assert.ok(line.authorities.length >= 1);

      const verify = await (await fetch(`${url}/api/verify-memo`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ memoText: 'Relying on IRC §179 and LA R.S. 47:32.', taxYear: 2026 }),
      })).json() as { verified: boolean };
      assert.equal(verify.verified, true);

      const missing = await fetch(`${url}/api/nope`);
      assert.equal(missing.status, 404);

      const badJson = await fetch(`${url}/api/verify-memo`, { method: 'POST', body: '{bad' });
      assert.equal(badJson.status, 400);
    } finally {
      await new Promise((r) => server.close(r));
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('executes CLI commands, offline >90d age hint, and manual check-update', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-cli-'));
    const run = async (argv: string[], opts: { isStderrTty?: boolean; now?: Date; fetchImpl?: Parameters<typeof checkNpmUpdate>[2] } = {}) => {
      let out = '';
      let err = '';
      const code = await runCli(argv, {
        stdout: (t) => { out += t; },
        stderr: (t) => { err += t; },
        isStderrTty: opts.isStderrTty ?? false,
        env: {},
        ...(opts.now !== undefined ? { now: opts.now } : {}),
        ...(opts.fetchImpl !== undefined ? { fetchImpl: opts.fetchImpl } : {}),
      });
      return { code, out, err };
    };
    try {
      assert.equal((await run(['help'])).code, 0);
      assert.equal((await run(['version'])).code, 0);
      assert.equal((await run(['init', '--data-dir', dir])).code, 0);
      assert.equal((await run(['search', '--query', 'IRC 179', '--data-dir', dir])).code, 0);
      assert.equal((await run(['form-line', '--line', '1040:L13', '--data-dir', dir])).code, 0);
      assert.equal((await run(['verify-memo', '--text', 'Under IRC §179', '--year', '2026', '--data-dir', dir])).code, 0);
      assert.equal((await run(['verify-memo', '--text', 'Under IRC §99999', '--year', '2026', '--data-dir', dir])).code, 1);

      assert.equal((await run([
        'bookmark', 'pin', '--client', 'c1', '--year', '2026', '--citation', 'IRC §179',
        '--note', 'Expensed tractor', '--by', 'tyler', '--data-dir', dir,
      ])).code, 0);
      assert.equal((await run(['bookmark', 'list', '--client', 'c1', '--data-dir', dir])).code, 0);
      assert.equal((await run(['bookmark', 'workpaper', '--client', 'c1', '--year', '2026', '--data-dir', dir])).code, 0);

      const pub = await run([
        'playbook', 'publish', '--id', 'p1', '--topic', 'qbi-199a', '--layer', 'partner_playbook',
        '--partner', 'pa', '--title', 'QBI Playbook', '--stance', 'Aggregate entities', '--citations', 'IRC §199A',
        '--by', 'pa', '--data-dir', dir,
      ]);
      assert.equal(pub.code, 0);
      assert.equal((await run([
        'playbook', 'reply', '--id', 'p1', '--author-id', 's1', '--author-name', 'Staff',
        '--body', 'Check SSTB', '--counter-citation', 'IRC §199A', '--needs-review', '--data-dir', dir,
      ])).code, 0);
      assert.equal((await run([
        'playbook', 'supersede', '--id', 'p1', '--stance', 'Verify SSTB first', '--by', 'pa',
        '--reason', 'Staff feedback', '--data-dir', dir,
      ])).code, 0);
      assert.equal((await run([
        'playbook', 'assign-client', '--client', 'c1', '--name', 'Client 1', '--partner', 'pa', '--data-dir', dir,
      ])).code, 0);
      assert.equal((await run(['playbook', 'resolve', '--client', 'c1', '--data-dir', dir])).code, 0);
      assert.equal((await run(['playbook', 'alerts', '--data-dir', dir])).code, 0);
      assert.equal((await run(['playbook', 'list', '--data-dir', dir])).code, 0);
      assert.equal((await run(['unknown-cmd', '--data-dir', dir])).code, 1);

      // Age hint emitted only on interactive TTY stderr when >90 days old
      const oldNow = new Date('2027-06-01T00:00:00Z');
      const hinted = await run(['version'], { isStderrTty: true, now: oldNow });
      assert.ok(hinted.err.includes('over 90 days old'));
      assert.equal(buildAgeHintLine({
        toolName: 'str', version: '0.1.0', releaseDate: '2026-12-26', now: oldNow,
        isStderrTty: true, argv: ['--json'], env: {},
      }), null);
      assert.equal(buildAgeHintLine({
        toolName: 'str', version: '0.1.0', releaseDate: '2026-12-26', now: oldNow,
        isStderrTty: true, argv: [], env: { CI: 'true' },
      }), null);

      // Manual check-update
      assert.equal(compareSemverCore('0.1.0', '0.2.0') > 0, true);
      const upd = await run(['check-update'], {
        fetchImpl: () => Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify({ version: '0.2.0' })) }),
      });
      assert.equal(upd.code, 0);
      assert.ok(upd.out.includes('update-available'));
      const unpub = await checkNpmUpdate('sovereign-tax-research', '0.1.0', () => Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('') }));
      assert.equal(unpub.status, 'unpublished');
      const errUpd = await checkNpmUpdate('sovereign-tax-research', '0.1.0', () => Promise.reject(new Error('offline')));
      assert.equal(errUpd.status, 'error');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

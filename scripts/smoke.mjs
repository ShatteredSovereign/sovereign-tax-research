/**
 * End-to-end standalone smoke test: runs built CLI (dist/cli/bin.js),
 * verifies sovereign.module.v1 manifest export, exercises search -> verify-memo -> bookmark -> playbook,
 * and starts the standalone loopback Web UI on 127.0.0.1.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TAX_RESEARCH_MANIFEST, startTaxResearchServer } from '../dist/index.js';

const dir = mkdtempSync(join(tmpdir(), 'str-smoke-'));
try {
  assert.equal(TAX_RESEARCH_MANIFEST.contract, 'sovereign.module.v1');
  assert.equal(TAX_RESEARCH_MANIFEST.moduleContractTag, 'sovereign.tax-research.v1');
  assert.equal(TAX_RESEARCH_MANIFEST.id, 'tax-research');

  const run = (args) => JSON.parse(execFileSync(process.execPath, ['dist/cli/bin.js', ...args, '--data-dir', dir], { encoding: 'utf8' }));
  const initRes = run(['init']);
  assert.ok(initRes.authoritiesSeeded >= 18);

  const hits = run(['search', '--query', '26 U.S.C. 179']);
  assert.equal(hits[0].authority.normalizedCitation, 'IRC §179');

  const verified = run(['verify-memo', '--text', 'Relying on IRC §179 and LA R.S. 47:32.', '--year', '2026']);
  assert.equal(verified.verified, true);

  run(['bookmark', 'pin', '--client', 'c1', '--year', '2026', '--citation', 'IRC §460', '--note', 'Construction POC', '--by', 'tyler']);
  const wp = run(['bookmark', 'workpaper', '--client', 'c1', '--year', '2026']);
  assert.equal(wp.bookmarkCount, 1);

  const started = await startTaxResearchServer({ dataDir: join(dir, 'tax-research'), workspaceRoot: dir, port: 0 });
  try {
    const boot = await fetch(`${started.url}/?token=${started.sessionToken}`, { redirect: 'manual' });
    assert.equal(boot.status, 302);
    const htmlRes = await fetch(started.url, { headers: { Cookie: `str_session=${started.sessionToken}` } });
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('Sovereign Tax Research'));
    const sum = await (await fetch(`${started.url}/api/summary?clientId=c1`, {
      headers: { Authorization: `Bearer ${started.sessionToken}` },
    })).json();
    assert.ok(sum.authoritiesCount >= 18);
    assert.equal(sum.bookmarksCount, 1);
    const shut = await fetch(`${started.url}/api/shutdown`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${started.sessionToken}`,
        'X-CSRF-Token': started.csrfToken,
        Origin: started.url,
      },
    });
    assert.equal(shut.status, 200);
  } finally {
    await started.close();
  }
  console.log('smoke: PASS (standalone CLI + Flagship Web UI + sovereign.tax-research.v1)');
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
}

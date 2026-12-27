import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { runLicenseCommand } from '../src/cli/license-command.ts';
import { runCli } from '../src/cli/main.ts';
import { resolveModuleDataDir } from '../src/module-contract/index.ts';
import {
  embeddedLicensePublicKeySha256,
  rawEd25519PublicKeyToSpki,
} from '../src/support/license-public-key.ts';
import {
  activateLicenseKey,
  deactivateLicenseKey,
  getActiveLicenseStatus,
} from '../src/support/license-store.ts';
import { loadLicensePublicKey, verifyLicenseEntitlement } from '../src/support/licensing.ts';
import {
  issuedAtIsoDate,
  readVerifiedLicenseMeta,
  skuCoversTaxResearch,
  taxResearchGateFailure,
  updateWindowThrough,
} from '../src/support/product-entitlement.ts';
import { defaultLicenseView, liveLicenseView, renderLicensePanelHtml } from '../src/ui/license-panel.ts';
import { defaultUiDataDir, resolveUiLicensePublicKey } from '../src/ui/api-get.ts';
import { startTaxResearchServer } from '../src/ui/index.ts';
import { EMBEDDED_LICENSE_PUBLIC_KEY } from '../src/support/license-public-key.ts';
import { removeTempDir } from './temp-dir.ts';

const pair = generateKeyPairSync('ed25519');
const PUBLIC_RAW = String(pair.publicKey.export({ format: 'jwk' }).x);

function b64u(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

function makeKey(payload: Record<string, unknown>, privateKey: KeyObject = pair.privateKey): string {
  const body = `SOV1.${b64u(JSON.stringify(payload))}`;
  return `${body}.${sign(null, Buffer.from(body, 'ascii'), privateKey).toString('base64url')}`;
}

const BASE = {
  licenseId: 'lic_tax_research_cov',
  accountEmail: 'buyer@example.com',
  productSku: 'sovereign-tax-research',
  tier: 'standard',
  seats: 3,
  modules: ['sovereign-tax-research'],
  issuedAt: 1_766_707_200,
  expiresAt: null,
  kind: 'paid',
  note: 'coverage fixture',
  license_type: 'perpetual_snapshot',
  entitled_through: '2025-12-26',
  snapshot_branch: '0.1',
};

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'str-lic-cov-'));
}

async function capture(
  argv: readonly string[],
  extra: { env?: Record<string, string | undefined>; readStdin?: () => Promise<string> } = {},
): Promise<{ code: number; stdout: string; stderr: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runCli(argv, {
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
    env: extra.env ?? {},
    ...(extra.readStdin !== undefined ? { readStdin: extra.readStdin } : {}),
  });
  return { code, stdout: out.join(''), stderr: err.join('') };
}

function mutate(started: { sessionToken: string; csrfToken: string; url: string }): Record<string, string> {
  return {
    Authorization: `Bearer ${started.sessionToken}`,
    'content-type': 'application/json',
    'X-CSRF-Token': started.csrfToken,
    Origin: started.url,
  };
}

describe('license coverage: public key, SKU, and update window', () => {
  it('pins the production key digest and rejects a short SPKI input', () => {
    assert.equal(embeddedLicensePublicKeySha256(), '74d65266fa2161c48c1772d89241ca4c1fa374d7a24eb7806839d21573742965');
    assert.throws(() => rawEd25519PublicKeyToSpki(Buffer.alloc(16)));
    assert.equal(loadLicensePublicKey(pair.publicKey)?.asymmetricKeyType, 'ed25519');
  });

  it('covers payload metadata, SKU gates, and subscription or unbounded windows', () => {
    assert.equal(readVerifiedLicenseMeta('SOV1.@@@.sig'), null);
    assert.equal(readVerifiedLicenseMeta(`SOV1.${b64u('[1,2]')}.sig`), null);
    assert.equal(readVerifiedLicenseMeta(`SOV1.${b64u(JSON.stringify({ productSku: '  ' }))}.sig`), null);
    const sparse = readVerifiedLicenseMeta(`SOV1.${b64u(JSON.stringify({
      productSku: 'Sovereign-Tax-Research',
      issuedAt: 'nope',
      seats: 0,
      modules: ['', 'SOVEREIGN-TAX-RESEARCH', 9, 'x'.repeat(80)],
      updatesThrough: 'not-a-date',
    }))}.sig`);
    assert.equal(sparse?.productSku, 'sovereign-tax-research');
    assert.equal(sparse?.issuedAt, 0);
    assert.equal(sparse?.seats, null);
    assert.deepEqual(sparse?.modules, ['sovereign-tax-research']);
    assert.equal(sparse?.updatesThrough, null);
    const emptyModules = readVerifiedLicenseMeta(`SOV1.${b64u(JSON.stringify({
      productSku: 'sovereign-tax-research',
      modules: [],
    }))}.sig`);
    assert.deepEqual(emptyModules?.modules, ['sovereign-tax-research']);
    const noModules = readVerifiedLicenseMeta(`SOV1.${b64u(JSON.stringify({ productSku: 'sovereign-tax-research' }))}.sig`);
    assert.deepEqual(noModules?.modules, ['sovereign-tax-research']);
    assert.equal(skuCoversTaxResearch('sovereign-suite-firm'), true);
    assert.equal(skuCoversTaxResearch('  SOVEREIGN-SUITE-STANDARD  '), true);
    const key = makeKey(BASE);
    const meta = readVerifiedLicenseMeta(key);
    const verified = verifyLicenseEntitlement(key, PUBLIC_RAW);
    assert.equal(verified.ok, true);
    if (!verified.ok || meta === null) return;
    assert.equal(taxResearchGateFailure(meta, { ...verified.entitlement, tier: 'free' }), 'tier_not_entitled');
    assert.equal(taxResearchGateFailure({ ...meta, productSku: 'sovereign-payroll' }, verified.entitlement), 'sku_not_entitled');
    assert.equal(issuedAtIsoDate(BASE.issuedAt), '2025-12-26');
    const subKey = makeKey({ ...BASE, license_type: 'subscription', entitled_through: '2026-06-01' });
    const subMeta = readVerifiedLicenseMeta(subKey);
    const subVerified = verifyLicenseEntitlement(subKey, PUBLIC_RAW);
    assert.equal(subVerified.ok, true);
    if (!subVerified.ok || subMeta === null) return;
    assert.equal(updateWindowThrough(subVerified.entitlement, subMeta), '2026-06-01');
    const openPayload: Record<string, unknown> = { ...BASE };
    delete openPayload['entitled_through'];
    const openKey = makeKey(openPayload);
    const openMeta = readVerifiedLicenseMeta(openKey);
    const openVerified = verifyLicenseEntitlement(openKey, PUBLIC_RAW);
    assert.equal(openVerified.ok, true);
    if (!openVerified.ok || openMeta === null) return;
    assert.equal(updateWindowThrough(openVerified.entitlement, openMeta), null);
    const laterKey = makeKey({ ...BASE, updatesThrough: '2028-01-01' });
    const laterMeta = readVerifiedLicenseMeta(laterKey);
    const laterVerified = verifyLicenseEntitlement(laterKey, PUBLIC_RAW);
    assert.equal(laterVerified.ok, true);
    if (!laterVerified.ok || laterMeta === null) return;
    assert.equal(updateWindowThrough(laterVerified.entitlement, laterMeta), '2028-01-01');
    const leapIssued = Math.floor(Date.UTC(2024, 1, 29) / 1000);
    const leapKey = makeKey({ ...BASE, issuedAt: leapIssued, entitled_through: '2024-03-01' });
    const leapMeta = readVerifiedLicenseMeta(leapKey);
    const leapVerified = verifyLicenseEntitlement(leapKey, PUBLIC_RAW);
    assert.equal(leapVerified.ok, true);
    if (!leapVerified.ok || leapMeta === null) return;
    assert.equal(updateWindowThrough(leapVerified.entitlement, leapMeta), '2026-02-28');
  });
});

describe('license coverage: store tamper paths', () => {
  it('fails closed on fingerprint, metadata, SKU, public-key, and JSON corruption', () => {
    const dir = tmpDir();
    try {
      assert.equal(deactivateLicenseKey(dir).status, 'community');
      const key = makeKey(BASE);
      activateLicenseKey(dir, key, PUBLIC_RAW);
      const path = join(dir, 'license-activation.json');
      const stored = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
      writeFileSync(path, JSON.stringify({ ...stored, keyFingerprint: 'deadbeefdeadbeef' }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ ...stored, tier: 'core' }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ ...stored, licenseType: 'subscription' }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ ...stored, updatesUntil: '1999-01-01' }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ ...stored, snapshotBranch: '9.9' }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ licenseKey: key }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW, 'not-a-date').status, 'active');
      assert.equal(getActiveLicenseStatus(dir, null).status, 'tampered');
      writeFileSync(path, JSON.stringify({ licenseKey: makeKey({ ...BASE, productSku: 'sovereign-payroll' }) }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ licenseKey: makeKey({ ...BASE, productSku: '   ' }) }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ licenseKey: makeKey({ ...BASE, tier: 'free' }) }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, '[]');
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, JSON.stringify({ licenseKey: 12 }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, '{"licenseKey":"SOV1.x.y","__proto__":{"x":1}}');
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(path, 'x'.repeat(20_000));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      assert.throws(() => activateLicenseKey(dir, makeKey({ ...BASE, productSku: '   ' }), PUBLIC_RAW));
      assert.throws(() => activateLicenseKey(dir, makeKey({ ...BASE, tier: 'free' }), PUBLIC_RAW));
    } finally {
      removeTempDir(dir);
    }
  });
});

describe('license coverage: CLI input paths', () => {
  it('accepts positional files, --license-file, stdin, and rejects missing input', async () => {
    const root = tmpDir();
    const pub = join(root, 'pub.txt');
    writeFileSync(pub, PUBLIC_RAW);
    const key = makeKey(BASE);
    const keyFile = join(root, 'license.key');
    writeFileSync(keyFile, `${key}\n`);
    try {
      const bare = await capture(['license', '--data-dir', root, '--public-key-file', pub]);
      assert.equal(bare.code, 0);
      assert.equal((JSON.parse(bare.stdout) as { status: string }).status, 'community');
      const positional = await capture(['license', 'activate', keyFile, '--data-dir', root, '--public-key-file', pub]);
      assert.equal(positional.code, 0);
      const viaLicenseFile = await capture(['license', 'activate', '--license-file', keyFile, '--data-dir', root, '--public-key-file', pub]);
      assert.equal(viaLicenseFile.code, 0);
      const missing = await capture(['license', 'activate', '--data-dir', root, '--public-key-file', pub]);
      assert.equal(missing.code, 2);
      const missingFile = await capture(['license', 'activate', '--file', join(root, 'nope.key'), '--data-dir', root, '--public-key-file', pub]);
      assert.equal(missingFile.code, 1);
      const unknown = await capture(['license', 'revoke', '--data-dir', root]);
      assert.equal(unknown.code, 2);
      await assert.rejects(
        () => runLicenseCommand({ positionals: ['license', 'revoke'], flags: new Map() }, { stdout: () => undefined }),
        /Usage: str license status/,
      );
      const asOf = await capture(['license', 'status', '--data-dir', root, '--public-key-file', pub, '--as-of', '2027-12-27']);
      assert.equal(asOf.code, 0);
      const stdinOk = await capture(['license', 'activate', '--stdin', '--data-dir', root, '--public-key-file', pub], {
        readStdin: () => Promise.resolve(`${key}\n`),
      });
      assert.equal(stdinOk.code, 0);
      const stdinEmpty = await capture(['license', 'activate', '--stdin', '--data-dir', root, '--public-key-file', pub], {
        readStdin: () => Promise.resolve('   \n'),
      });
      assert.equal(stdinEmpty.code, 2);
    } finally {
      removeTempDir(root);
    }
  });
});

describe('license coverage: UI routes and panel labels', () => {
  it('renders default, perpetual, and tampered panel copy without em dashes', () => {
    const html = renderLicensePanelHtml();
    assert.match(html, /Community \/ Free/);
    assert.equal(html.includes('\u2014'), false);
    assert.equal(defaultLicenseView().status.status, 'community');
    assert.equal(defaultUiDataDir(undefined, '/tmp/ws'), join('/tmp/ws', 'tax-research'));
    assert.equal(defaultUiDataDir('/tmp/data', '/tmp/ws'), '/tmp/data');
    assert.equal(resolveUiLicensePublicKey(undefined), EMBEDDED_LICENSE_PUBLIC_KEY);
    assert.equal(resolveUiLicensePublicKey(null), null);
    assert.equal(resolveUiLicensePublicKey(PUBLIC_RAW), PUBLIC_RAW);
    assert.equal(liveLicenseView(tmpDir(), PUBLIC_RAW, 'csrf').csrf, 'csrf');
    const perpetual = renderLicensePanelHtml({
      csrf: 'abc',
      status: {
        ...defaultLicenseView().status,
        status: 'perpetual-fallback',
        tier: 'standard',
        licenseType: 'perpetual_snapshot',
        updatesUntil: '2025-12-26',
        seats: 2,
        keyFingerprint: 'abcd',
      },
    });
    assert.match(perpetual, /perpetual fallback/);
    const tampered = renderLicensePanelHtml({
      csrf: 'abc',
      status: { ...defaultLicenseView().status, status: 'tampered', notice: 'tampered' },
    });
    assert.match(tampered, /Tampered activation record/);
  });

  it('rejects empty, array, and unconfigured license mutations', async () => {
    const root = tmpDir();
    const dataDir = resolveModuleDataDir(root);
    const server = await startTaxResearchServer({ dataDir, workspaceRoot: root, port: 0, licensePublicKey: PUBLIC_RAW });
    try {
      const empty = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: mutate(server),
        body: '',
      });
      assert.equal(empty.status, 200);
      assert.match(((await empty.json()) as { error: string }).error, /non-empty SOV1|JSON|Unexpected/);
      const arrayBody = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: mutate(server),
        body: '[]',
      });
      assert.equal(arrayBody.status, 200);
      assert.match(((await arrayBody.json()) as { error: string }).error, /non-empty SOV1|verification failed/);
      const missingField = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: mutate(server),
        body: JSON.stringify({ other: 'x' }),
      });
      assert.equal(missingField.status, 200);
      assert.match(((await missingField.json()) as { error: string }).error, /non-empty SOV1|verification failed/);
      const unknownDelete = await fetch(`${server.url}/api/other`, {
        method: 'DELETE',
        headers: mutate(server),
      });
      assert.equal(unknownDelete.status, 404);
    } finally {
      await server.close();
    }
    const locked = await startTaxResearchServer({ dataDir, workspaceRoot: root, port: 0, licensePublicKey: null });
    try {
      const denied = await fetch(`${locked.url}/api/license`, {
        method: 'POST',
        headers: mutate(locked),
        body: JSON.stringify({ licenseKey: makeKey(BASE) }),
      });
      assert.equal(denied.status, 200);
      assert.match(((await denied.json()) as { error: string }).error, /public key is not configured/);
      activateLicenseKey(dataDir, makeKey(BASE), PUBLIC_RAW);
      const status = await (await fetch(`${locked.url}/api/license`, {
        headers: { Authorization: `Bearer ${locked.sessionToken}` },
      })).json() as { status: string };
      assert.equal(status.status, 'tampered');
    } finally {
      await locked.close();
      removeTempDir(root);
    }
  });
});

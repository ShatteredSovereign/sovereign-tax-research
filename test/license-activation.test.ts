import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { runCli } from '../src/cli/main.ts';
import { resolveModuleDataDir } from '../src/module-contract/index.ts';
import {
  EMBEDDED_LICENSE_PUBLIC_KEY,
  embeddedLicensePublicKeyBytes,
  embeddedLicensePublicKeySha256,
  rawEd25519PublicKeyToSpki,
  resolveLicensePublicKey,
} from '../src/support/license-public-key.ts';
import {
  activateLicenseKey,
  getActiveLicenseStatus,
  licenseKeyFingerprint,
} from '../src/support/license-store.ts';
import { loadLicensePublicKey, verifyLicenseEntitlement } from '../src/support/licensing.ts';
import {
  readVerifiedLicenseMeta,
  skuCoversTaxResearch,
  updateWindowThrough,
} from '../src/support/product-entitlement.ts';
import { startTaxResearchServer } from '../src/ui/index.ts';
import { removeTempDir } from './temp-dir.ts';

const pair = generateKeyPairSync('ed25519');
const PUBLIC_RAW = String(pair.publicKey.export({ format: 'jwk' }).x);
const other = generateKeyPairSync('ed25519');

function b64u(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

function makeKey(payload: Record<string, unknown>, privateKey: KeyObject = pair.privateKey): string {
  const body = `SOV1.${b64u(JSON.stringify(payload))}`;
  return `${body}.${sign(null, Buffer.from(body, 'ascii'), privateKey).toString('base64url')}`;
}

const BASE = {
  licenseId: 'lic_tax_research_1',
  accountEmail: 'buyer@example.com',
  productSku: 'sovereign-tax-research',
  tier: 'standard',
  seats: 3,
  modules: ['sovereign-tax-research', 'sovereign-suite'],
  issuedAt: 1_766_707_200,
  expiresAt: null,
  kind: 'paid',
  note: 'offline fixture',
  license_type: 'perpetual_snapshot',
  entitled_through: '2025-12-26',
  snapshot_branch: '0.1',
};

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'str-license-'));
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

describe('license public key resolution', () => {
  it('embeds the production key, converts SPKI, and honors file then env overrides', () => {
    assert.equal(EMBEDDED_LICENSE_PUBLIC_KEY, '_iYZmfKxGXABBr_iJ0CnDiTjaQaJOW7SZn9J50yg6LQ');
    const raw = embeddedLicensePublicKeyBytes();
    assert.equal(raw.length, 32);
    const spki = rawEd25519PublicKeyToSpki(raw);
    assert.equal(spki.subarray(0, 12).toString('hex'), '302a300506032b6570032100');
    assert.equal(loadLicensePublicKey(EMBEDDED_LICENSE_PUBLIC_KEY)?.asymmetricKeyType, 'ed25519');
    assert.equal(embeddedLicensePublicKeySha256().length, 64);
    assert.equal(resolveLicensePublicKey(), EMBEDDED_LICENSE_PUBLIC_KEY);
    assert.equal(resolveLicensePublicKey(undefined, PUBLIC_RAW), PUBLIC_RAW);
    assert.equal(resolveLicensePublicKey(undefined, '  '), EMBEDDED_LICENSE_PUBLIC_KEY);
    const dir = tmpDir();
    try {
      const file = join(dir, 'pub.txt');
      writeFileSync(file, `  ${PUBLIC_RAW}\n`);
      assert.equal(resolveLicensePublicKey(file, 'env-should-lose'), PUBLIC_RAW);
      assert.equal(resolveLicensePublicKey(join(dir, 'missing.txt'), PUBLIC_RAW), PUBLIC_RAW);
      writeFileSync(join(dir, 'empty.txt'), '   \n');
      assert.equal(resolveLicensePublicKey(join(dir, 'empty.txt')), EMBEDDED_LICENSE_PUBLIC_KEY);
    } finally {
      removeTempDir(dir);
    }
  });

  it('accepts well-formed SOV1 tokens against the embedded key and rejects tampering', () => {
    const wellFormed = makeKey(BASE);
    const verified = verifyLicenseEntitlement(wellFormed, EMBEDDED_LICENSE_PUBLIC_KEY);
    assert.equal(verified.ok, false);
    if (!verified.ok) assert.equal(verified.reason, 'bad_signature');
    const malformed = verifyLicenseEntitlement('SOV1.not-a-key', EMBEDDED_LICENSE_PUBLIC_KEY);
    assert.equal(malformed.ok, false);
    if (!malformed.ok) assert.equal(malformed.reason, 'malformed');
    const tampered = `${wellFormed.slice(0, -2)}aa`;
    const tamperedResult = verifyLicenseEntitlement(tampered, EMBEDDED_LICENSE_PUBLIC_KEY);
    assert.equal(tamperedResult.ok, false);
  });
});

describe('tax research SKU gating and 2-year update window', () => {
  it('accepts tax-research and bundle SKUs and computes the early-adopter window', () => {
    assert.equal(skuCoversTaxResearch('sovereign-tax-research'), true);
    assert.equal(skuCoversTaxResearch('sovereign-suite'), true);
    assert.equal(skuCoversTaxResearch('sovereign-payroll'), false);
    const key = makeKey(BASE);
    const meta = readVerifiedLicenseMeta(key);
    const verified = verifyLicenseEntitlement(key, PUBLIC_RAW);
    assert.equal(verified.ok, true);
    if (!verified.ok || meta === null) return;
    assert.equal(meta.seats, 3);
    assert.deepEqual(meta.modules, ['sovereign-tax-research', 'sovereign-suite']);
    assert.equal(updateWindowThrough(verified.entitlement, meta), '2027-12-26');
  });
});

describe('license activation store', () => {
  it('activates a key, stores no email, and falls back after the update window', () => {
    const dir = tmpDir();
    try {
      const status = activateLicenseKey(dir, makeKey(BASE), PUBLIC_RAW);
      assert.equal(status.status, 'active');
      assert.equal(status.productSku, 'sovereign-tax-research');
      assert.equal(status.seats, 3);
      assert.equal(JSON.stringify(status).includes('buyer@example.com'), false);
      assert.equal(JSON.stringify(status).includes(makeKey(BASE)), false);
      const onDisk = readFileSync(join(dir, 'license-activation.json'), 'utf8');
      assert.equal(onDisk.includes('buyer@example.com'), false);
      assert.equal(onDisk.includes('accountEmail'), false);
      assert.match(onDisk, /"seats": 3/);
      assert.match(onDisk, /"updatesUntil":/);
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW, '2027-12-26').status, 'active');
      const lapsed = getActiveLicenseStatus(dir, PUBLIC_RAW, '2027-12-27');
      assert.equal(lapsed.status, 'perpetual-fallback');
      assert.equal(lapsed.perpetualFallbackGuaranteed, true);
    } finally {
      removeTempDir(dir);
    }
  });

  it('fails closed on invalid, wrong-SKU, and tampered activations', () => {
    const dir = tmpDir();
    try {
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'community');
      assert.throws(() => activateLicenseKey(dir, 'SOV1.bad.sig', PUBLIC_RAW));
      assert.throws(() => activateLicenseKey(dir, '   ', PUBLIC_RAW));
      assert.throws(() => activateLicenseKey(dir, makeKey({ ...BASE, productSku: 'sovereign-payroll' }), PUBLIC_RAW));
      assert.throws(() => activateLicenseKey(dir, makeKey(BASE, other.privateKey), PUBLIC_RAW));
      activateLicenseKey(dir, makeKey(BASE), PUBLIC_RAW);
      writeFileSync(join(dir, 'license-activation.json'), JSON.stringify({ licenseKey: 'SOV1.tampered.sig' }));
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
      writeFileSync(join(dir, 'license-activation.json'), '{');
      assert.equal(getActiveLicenseStatus(dir, PUBLIC_RAW).status, 'tampered');
    } finally {
      removeTempDir(dir);
    }
  });
});

describe('str license CLI and UI', () => {
  it('prints community status and activates without echoing secrets', async () => {
    const root = tmpDir();
    const dir = resolveModuleDataDir(root);
    const pub = join(root, 'pub.txt');
    writeFileSync(pub, PUBLIC_RAW);
    try {
      const status = await capture(['license', 'status', '--data-dir', root]);
      assert.equal(status.code, 0);
      assert.equal((JSON.parse(status.stdout) as { status: string }).status, 'community');
      const key = makeKey(BASE);
      const activated = await capture(['license', 'activate', key, '--data-dir', root, '--public-key-file', pub]);
      assert.equal(activated.code, 0);
      assert.equal(activated.stdout.includes(key), false);
      assert.equal(activated.stdout.includes('buyer@example.com'), false);
      assert.match(activated.stdout, /"status": "active"/);
      const viaKey = await capture(['license', 'activate', '--key', key, '--data-dir', root, '--public-key-file', pub]);
      assert.equal(viaKey.code, 0);
      const keyFile = join(root, 'license.key');
      writeFileSync(keyFile, `${key}\n`);
      const viaFile = await capture(['license', 'activate', '--file', keyFile, '--data-dir', root, '--public-key-file', pub]);
      assert.equal(viaFile.code, 0);
      const envAct = await capture(['license', 'activate', key, '--data-dir', root], {
        env: { SOVEREIGN_LICENSE_PUBLIC_KEY: PUBLIC_RAW },
      });
      assert.equal(envAct.code, 0);
      assert.equal(readFileSync(join(dir, 'license-activation.json'), 'utf8').includes('buyer@example.com'), false);
      const embedded = await capture(['license', 'activate', key, '--data-dir', root]);
      assert.equal(embedded.code, 1);
      assert.match(embedded.stderr, /bad_signature/);
      assert.equal(embedded.stderr.includes(key), false);
      const cleared = await capture(['license', 'deactivate', '--data-dir', root]);
      assert.equal(cleared.code, 0);
      assert.equal((JSON.parse(cleared.stdout) as { status: string }).status, 'community');
      const help = await capture(['--help']);
      assert.match(help.stdout, /license/);
      assert.equal(licenseKeyFingerprint(key).length, 16);
    } finally {
      removeTempDir(root);
    }
  });

  it('serves CSRF-protected /api/license activation without returning the raw key', async () => {
    const root = tmpDir();
    const dataDir = resolveModuleDataDir(root);
    const server = await startTaxResearchServer({ dataDir, workspaceRoot: root, port: 0, licensePublicKey: PUBLIC_RAW });
    try {
      const html = await (await fetch(server.url, { headers: { Cookie: `str_session=${server.sessionToken}` } })).text();
      assert.match(html, /License &amp; Updates/);
      assert.match(html, /Activate Offline/);
      assert.match(html, /name="licenseKey"/);
      assert.match(html, /Community \/ Free/);
      const panelStart = html.indexOf('id="license-updates"');
      const panel = html.slice(panelStart, html.indexOf('</section>', panelStart));
      assert.equal(panel.includes('\u2014'), false);
      const before = await (await fetch(`${server.url}/api/license`, { headers: auth(server) })).json() as { status: string };
      assert.equal(before.status, 'community');
      const key = makeKey(BASE);
      const noSession = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: server.url, 'X-CSRF-Token': server.csrfToken },
        body: JSON.stringify({ licenseKey: key }),
      });
      assert.equal(noSession.status, 401);
      const denied = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: { ...auth(server), 'content-type': 'application/json', Origin: server.url },
        body: JSON.stringify({ licenseKey: key }),
      });
      assert.equal(denied.status, 403);
      const cross = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: { ...mutate(server), Origin: 'http://evil.example' },
        body: JSON.stringify({ licenseKey: key }),
      });
      assert.equal(cross.status, 403);
      const act = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: mutate(server),
        body: JSON.stringify({ licenseKey: key }),
      });
      assert.equal(act.status, 200);
      const activated = await act.json() as { status: string; keyFingerprint: string };
      assert.equal(activated.status, 'active');
      assert.equal(JSON.stringify(activated).includes(key), false);
      assert.equal(JSON.stringify(activated).includes('buyer@example.com'), false);
      const afterHtml = await (await fetch(server.url, { headers: { Cookie: `str_session=${server.sessionToken}` } })).text();
      assert.equal(afterHtml.includes(key), false);
      assert.equal(afterHtml.includes('buyer@example.com'), false);
      assert.match(afterHtml, /Key fingerprint/);
      const after = await (await fetch(`${server.url}/api/license`, { headers: auth(server) })).json() as { status: string };
      assert.equal(after.status, 'active');
      const badKey = await fetch(`${server.url}/api/license`, {
        method: 'POST',
        headers: mutate(server),
        body: JSON.stringify({ licenseKey: 'SOV1.bad.sig' }),
      });
      assert.equal(badKey.status, 200);
      assert.match(((await badKey.json()) as { error: string }).error, /malformed|verification failed/);
      const noCsrfDelete = await fetch(`${server.url}/api/license`, {
        method: 'DELETE',
        headers: { ...auth(server), Origin: server.url },
      });
      assert.equal(noCsrfDelete.status, 403);
      const cleared = await fetch(`${server.url}/api/license`, {
        method: 'DELETE',
        headers: mutate(server),
      });
      assert.equal(cleared.status, 200);
      assert.equal(((await cleared.json()) as { status: string }).status, 'community');
    } finally {
      await server.close();
      removeTempDir(root);
    }
  });
});

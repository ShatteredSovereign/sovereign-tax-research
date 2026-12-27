import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildBillingLinks,
  buildBillingSummary,
  formatBillingJson,
  formatBillingText,
  INFINITE_SYSTEMS_ORIGIN,
  PERPETUAL_FALLBACK_NOTICE,
} from '../src/support/billing-links.ts';
import { getSupportInfo } from '../src/support/support-info.ts';
import {
  isBillingRequest,
  renderBillingCommand,
  renderBillingFromParsed,
} from '../src/cli/billing-cli.ts';
import {
  BILLING_PANEL_ID,
  injectBillingPanel,
  renderBillingPanel,
} from '../src/ui/billing-panel.ts';
import { runCli } from '../src/cli/main.ts';
import { renderDashboardHtml } from '../src/ui/render.ts';
import { removeTempDir } from './temp-dir.ts';

const pair = generateKeyPairSync('ed25519');
const PUBLIC_RAW = String(pair.publicKey.export({ format: 'jwk' }).x);

function makeSignedKey(payload: Record<string, unknown>): string {
  const body = `SOV1.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
  const sig = sign(null, Buffer.from(body, 'ascii'), pair.privateKey).toString('base64url');
  return `${body}.${sig}`;
}

describe('billing-links: deterministic zero-PII handoff URLs', () => {
  it('constructs exact Upgrade, Manage/Cancel, and Pricing URLs for tax-research', () => {
    const links = buildBillingLinks('  TAX-RESEARCH  ');
    assert.equal(links.app, 'tax-research');
    assert.equal(
      links.upgradeUrl,
      `${INFINITE_SYSTEMS_ORIGIN}/account?action=upgrade&source=in_app&app=tax-research`,
    );
    assert.equal(
      links.manageSubscriptionUrl,
      `${INFINITE_SYSTEMS_ORIGIN}/account?action=manage-subscription&source=in_app&app=tax-research`,
    );
    assert.equal(
      links.pricingUrl,
      `${INFINITE_SYSTEMS_ORIGIN}/pricing?source=in_app&app=tax-research`,
    );
  });

  it('rejects invalid or unsafe app slugs', () => {
    assert.throws(() => buildBillingLinks(''), RangeError);
    assert.throws(() => buildBillingLinks('bad slug!'), RangeError);
    assert.throws(() => buildBillingLinks('app&email=user@example.com'), RangeError);
  });

  it('formats plain-text and JSON billing summaries with zero PII and perpetual fallback notice', () => {
    const key = makeSignedKey({
      licenseId: 'lic_private_999',
      accountEmail: 'owner.private@example.com',
      productSku: 'sovereign-tax-research',
      tier: 'solo',
      seats: 1,
      issuedAt: 1_790_000_000,
      expiresAt: null,
      kind: 'paid',
      license_type: 'perpetual_snapshot',
      entitled_through: '2027-06-01',
    });
    const info = getSupportInfo({ taxPackVersion: '2026.1', licenseKey: key, publicKey: PUBLIC_RAW });
    const summary = buildBillingSummary(info, 'tax-research');
    const text = formatBillingText(summary);
    const json = formatBillingJson(summary);
    const parsed = JSON.parse(json) as Record<string, unknown>;

    assert.equal(parsed.appSlug, 'tax-research');
    assert.equal(parsed.licenseType, 'perpetual_snapshot');
    assert.equal(parsed.entitledThrough, '2027-06-01');
    assert.equal(parsed.upgradeUrl, 'https://infinitesystems.org/account?action=upgrade&source=in_app&app=tax-research');
    assert.equal(
      parsed.manageSubscriptionUrl,
      'https://infinitesystems.org/account?action=manage-subscription&source=in_app&app=tax-research',
    );
    assert.equal(parsed.pricingUrl, 'https://infinitesystems.org/pricing?source=in_app&app=tax-research');
    assert.equal(parsed.notice, PERPETUAL_FALLBACK_NOTICE);

    assert.ok(text.includes('Upgrade License (100% Credit): https://infinitesystems.org/account?action=upgrade&source=in_app&app=tax-research'));
    assert.ok(text.includes('Manage or Cancel Renewal: https://infinitesystems.org/account?action=manage-subscription&source=in_app&app=tax-research'));
    assert.ok(text.includes(PERPETUAL_FALLBACK_NOTICE));

    for (const pii of ['owner.private', 'example.com', 'lic_private_999']) {
      assert.equal(text.includes(pii), false);
      assert.equal(json.includes(pii), false);
    }
  });
});

describe('billing-cli: strictly offline CLI command', () => {
  it('detects billing and --billing requests', () => {
    assert.equal(isBillingRequest(['billing']), true);
    assert.equal(isBillingRequest(['--billing', '--json']), true);
    assert.equal(isBillingRequest(['status']), false);
    assert.equal(isBillingRequest([]), false);
  });

  it('renders plain text, --json, license files, and parsed flags without making network calls', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sov-billing-test-'));
    const origFetch = globalThis.fetch;
    globalThis.fetch = () => {
      throw new Error('Unexpected background network call');
    };
    try {
      const licPath = join(dir, 'license.key');
      const pubPath = join(dir, 'public.key');
      writeFileSync(
        licPath,
        makeSignedKey({
          licenseId: 'lic_sub_456',
          accountEmail: 'secret@example.com',
          productSku: 'sovereign-tax-research',
          tier: 'solo',
          seats: 1,
          issuedAt: 1_790_000_000,
          expiresAt: 1_800_000_000,
          kind: 'paid',
          license_type: 'subscription',
          entitled_through: '2027-01-15',
        }),
      );
      writeFileSync(pubPath, PUBLIC_RAW);

      assert.throws(
        () => renderBillingCommand(['--license-file', '--json'], { appSlug: 'tax-research', taxPackVersion: '2026.1' }),
        /requires a value/,
      );
      const plain = renderBillingCommand(['--json'], { appSlug: 'tax-research', taxPackVersion: '2026.1' });
      assert.ok(plain.includes('"entitlementTier": "free"'));
      assert.ok(plain.includes('"entitledThrough": null'));

      const textDefault = renderBillingCommand([], { appSlug: 'tax-research', taxPackVersion: '2026.1' });
      assert.ok(textDefault.includes('entitledThrough: null'));
      assert.ok(textDefault.includes('https://infinitesystems.org/account?action=upgrade&source=in_app&app=tax-research'));

      const withLicense = renderBillingCommand(
        ['--json', '--license-file', licPath, '--public-key-file', pubPath],
        { appSlug: 'tax-research', taxPackVersion: '2026.1' },
      );
      const parsed = JSON.parse(withLicense) as Record<string, unknown>;
      assert.equal(parsed.licenseType, 'subscription');
      assert.equal(parsed.entitledThrough, '2027-01-15');
      assert.equal(withLicense.includes('secret@example.com'), false);

      const fromParsed = renderBillingFromParsed(
        {
          flags: new Map([
            ['license-file', licPath],
            ['public-key-file', pubPath],
          ]),
          bools: new Set(['json']),
        },
        { appSlug: 'tax-research', taxPackVersion: '2026.1' },
      );
      assert.equal(fromParsed, withLicense);

      const fromParsedPlain = renderBillingFromParsed(
        { flags: new Map(), bools: new Set() },
        { appSlug: 'tax-research', taxPackVersion: '2026.1' },
      );
      assert.ok(fromParsedPlain.includes('--- Sovereign License & Billing'));
    } finally {
      globalThis.fetch = origFetch;
      removeTempDir(dir);
    }
  });
});

describe('billing-panel: local Web UI License & Billing panel', () => {
  it('renders both handoff links with target=_blank rel=noopener noreferrer and perpetual notice', () => {
    const inlineHtml = renderBillingPanel('tax-research', 'inline');
    assert.ok(inlineHtml.includes(`id="${BILLING_PANEL_ID}"`));
    assert.ok(inlineHtml.includes('<style>'));
    assert.ok(inlineHtml.includes('https://infinitesystems.org/account?action=upgrade&amp;source=in_app&amp;app=tax-research'));
    assert.ok(
      inlineHtml.includes('https://infinitesystems.org/account?action=manage-subscription&amp;source=in_app&amp;app=tax-research'),
    );
    assert.ok(inlineHtml.includes('https://infinitesystems.org/pricing?source=in_app&amp;app=tax-research'));
    assert.ok(inlineHtml.includes('target="_blank" rel="noopener noreferrer"'));
    assert.ok(inlineHtml.includes('Upgrade License (100% Credit)'));
    assert.ok(inlineHtml.includes('Manage or Cancel Renewal'));
    assert.ok(inlineHtml.includes(PERPETUAL_FALLBACK_NOTICE));

    const externalHtml = renderBillingPanel('tax-research', 'external');
    assert.equal(externalHtml.includes('<style>'), false);

    const injected = injectBillingPanel('<html><body><main>Hi</main></body></html>', 'tax-research');
    assert.ok(injected.includes(BILLING_PANEL_ID));
    assert.ok(injected.endsWith('</body></html>'));

    const untouched = injectBillingPanel('<div>no body closing tag</div>', 'tax-research');
    assert.equal(untouched, '<div>no body closing tag</div>');
  });
});

describe('sovereign-tax-research CLI + UI billing integration', () => {
  it('supports str billing [--json] and documents billing in --help', async () => {
    const out: string[] = [];
    const io = {
      stdout: (t: string) => out.push(t),
      stderr: () => undefined,
      isStderrTty: false,
      env: {},
    };
    assert.equal(await runCli(['--help'], io), 0);
    assert.ok(out.join('').includes('billing [--json]'));

    out.length = 0;
    assert.equal(await runCli(['billing', '--json'], io), 0);
    const parsed = JSON.parse(out.join('')) as Record<string, unknown>;
    assert.equal(parsed.upgradeUrl, 'https://infinitesystems.org/account?action=upgrade&source=in_app&app=tax-research');
    assert.equal(parsed.manageSubscriptionUrl, 'https://infinitesystems.org/account?action=manage-subscription&source=in_app&app=tax-research');
  });

  it('includes License & Billing handoff links in the local Web UI HTML', () => {
    const html = renderDashboardHtml({
      authorities: [],
      bookmarks: [],
      positions: [],
      staleAlerts: [],
    });
    assert.ok(html.includes('https://infinitesystems.org/account?action=upgrade&amp;source=in_app&amp;app=tax-research'));
    assert.ok(html.includes('https://infinitesystems.org/account?action=manage-subscription&amp;source=in_app&amp;app=tax-research'));
    assert.ok(html.includes(PERPETUAL_FALLBACK_NOTICE));
  });
});

/**
 * Local License & Updates panel. The raw SOV1 key is never echoed back into HTML.
 * Copy uses periods and commas only; no em dashes.
 */
import { LICENSE_PERPETUAL_NOTICE, communityStatus, type ActiveLicenseStatus } from '../support/license-status.ts';
import { getActiveLicenseStatus } from '../support/license-store.ts';
import { escapeHtml } from './brand.ts';

export const LICENSE_PANEL_ID = 'license-updates';

function display(value: string | number | null): string {
  return value === null ? 'none' : String(value);
}

function statusLabel(status: ActiveLicenseStatus): string {
  if (status.status === 'community') return 'Community / Free';
  if (status.status === 'perpetual-fallback') return `Activated ${status.tier} (perpetual fallback)`;
  if (status.status === 'tampered') return 'Tampered activation record';
  return `Activated ${status.tier}`;
}

function row(label: string, value: string): string {
  return `<div class="mono">${escapeHtml(label)}: ${escapeHtml(value)}</div>`;
}

/** Dashboard license view: current PII-free status plus the CSRF token for activation. */
export interface DashboardLicenseView {
  readonly status: ActiveLicenseStatus;
  readonly csrf: string;
}

/** Default community view used when the dashboard is rendered without a live server. */
export function defaultLicenseView(): DashboardLicenseView {
  return { status: communityStatus(LICENSE_PERPETUAL_NOTICE), csrf: '' };
}

/** Live PII-free license view for the loopback dashboard. */
export function liveLicenseView(dataDir: string, publicKey: string | null, csrf: string): DashboardLicenseView {
  return { status: getActiveLicenseStatus(dataDir, publicKey), csrf };
}

/** Renders PII-free license status plus a CSRF-protected activation form. */
export function renderLicensePanelHtml(view: DashboardLicenseView = defaultLicenseView()): string {
  const status = view.status;
  return [
    `<section class="card" id="${LICENSE_PANEL_ID}" data-testid="license-updates">`,
    '<h2>License &amp; Updates</h2>',
    '<p class="hint">Offline Ed25519 SOV1 activation. This panel never phones home and never prints the raw key or email.</p>',
    '<div id="license-status">',
    row('Status', statusLabel(status)),
    row('Tier', status.status === 'community' ? 'Community / Free' : status.tier),
    row('Seats', display(status.seats)),
    row('Updates until', display(status.updatesUntil)),
    row('License type', status.licenseType),
    row('Key fingerprint', display(status.keyFingerprint)),
    `<p class="hint" data-testid="license-notice">${escapeHtml(status.notice)}</p>`,
    '</div>',
    '<form id="license-activate-form">',
    `<input type="hidden" name="csrf" id="license-csrf" value="${escapeHtml(view.csrf)}" />`,
    '<label for="license-key">SOV1 license key<br>',
    '<input id="license-key" name="licenseKey" type="password" autocomplete="off" maxlength="4096" /></label>',
    '<div class="actions" style="margin-top:10px">',
    '<button type="submit" class="btn-accent">Activate Offline</button>',
    '<button type="button" id="license-deactivate">Clear activation</button>',
    '</div></form>',
    '<p class="hint" id="license-out">Paste a SOV1 key and click Activate Offline. Verification stays on this computer.</p>',
    '</section>',
  ].join('');
}

/** Browser script that posts activation to `/api/license` with session and CSRF headers. */
export const LICENSE_CLIENT_SCRIPT = `
  function licenseCsrf() {
    var el = document.getElementById('license-csrf');
    return el && el.value ? el.value : csrfToken;
  }
  function showLicense(text, isErr) {
    var out = document.getElementById('license-out');
    if (!out) return;
    out.textContent = text;
    out.className = isErr ? 'hint err' : 'hint';
  }
  function renderLicenseStatus(status) {
    var box = document.getElementById('license-status');
    if (!box || !status) return;
    var label = status.status === 'community' ? 'Community / Free' : ('Activated ' + (status.tier || ''));
    if (status.status === 'perpetual-fallback') label = 'Activated ' + (status.tier || '') + ' (perpetual fallback)';
    if (status.status === 'tampered') label = 'Tampered activation record';
    box.innerHTML = '<div class="mono">Status: ' + esc(label) + '</div>'
      + '<div class="mono">Tier: ' + esc(status.status === 'community' ? 'Community / Free' : (status.tier || 'free')) + '</div>'
      + '<div class="mono">Seats: ' + esc(status.seats == null ? 'none' : String(status.seats)) + '</div>'
      + '<div class="mono">Updates until: ' + esc(status.updatesUntil == null ? 'none' : status.updatesUntil) + '</div>'
      + '<div class="mono">License type: ' + esc(status.licenseType || 'community') + '</div>'
      + '<div class="mono">Key fingerprint: ' + esc(status.keyFingerprint == null ? 'none' : status.keyFingerprint) + '</div>'
      + '<p class="hint">' + esc(status.notice || '') + '</p>';
  }
  async function licenseFetch(method, body) {
    var headers = authHeaders(method === 'GET' ? undefined : { 'content-type': 'application/json' });
    headers['X-CSRF-Token'] = licenseCsrf();
    var res = await fetch('/api/license', { method: method, credentials: 'same-origin', headers: headers, body: body ? JSON.stringify(body) : undefined });
    var parsed = await res.json();
    return { ok: res.ok, body: parsed };
  }
  var licenseForm = document.getElementById('license-activate-form');
  if (licenseForm) {
    licenseForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var input = document.getElementById('license-key');
      var key = input && input.value ? input.value : '';
      try {
        var out = await licenseFetch('POST', { licenseKey: key });
        if (input) input.value = '';
        if (!out.ok || (out.body && out.body.error)) { showLicense(out.body && out.body.error ? String(out.body.error) : 'License activation failed.', true); return; }
        renderLicenseStatus(out.body);
        showLicense('License activated. Fingerprint ' + (out.body.keyFingerprint || ''), false);
      } catch (_err) { showLicense('License activation failed.', true); }
    });
  }
  var licenseClear = document.getElementById('license-deactivate');
  if (licenseClear) {
    licenseClear.addEventListener('click', async function () {
      try {
        var out = await licenseFetch('DELETE');
        if (!out.ok) { showLicense(out.body && out.body.error ? String(out.body.error) : 'Could not clear activation.', true); return; }
        renderLicenseStatus(out.body);
        showLicense('Activation cleared. This install is back on Community / Free.', false);
      } catch (_err) { showLicense('Could not clear activation.', true); }
    });
  }
`;

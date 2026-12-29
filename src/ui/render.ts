/**
 * Server-rendered Flagship HTML for Sovereign Tax Research.
 */
import { injectDashboardSupport } from './support-info-panel.ts';
import type { ClientBookmark } from '../bookmarks/index.ts';
import type { AuthorityRecord } from '../corpus/index.ts';
import { TAX_RESEARCH_TUTORIAL_STEPS } from '../module-contract/index.ts';
import type { StaleReturnAlert, TaxPosition } from '../positions/index.ts';
import type { MaskedEntityProfile } from '../profile/index.ts';
import { renderSovereignEmblemSvg } from './brand.ts';
import { renderClientScript } from './client-script.ts';
import {
  defaultLicenseView,
  liveLicenseView,
  renderAuthoritiesList,
  renderBookmarksList,
  renderLicensePanelHtml,
  renderMemoForms,
  renderPositionsList,
  renderProfilePanel,
  type DashboardLicenseView,
} from './render-panels.ts';
import { renderStylesheet } from './styles.ts';

const TOPBAR_EMBLEM_SIZE = 28;

/** View model rendered into the Flagship Tax Research HTML shell. */
export interface DashboardViewModel {
  readonly authorities: readonly AuthorityRecord[];
  readonly bookmarks: readonly ClientBookmark[];
  readonly positions: readonly TaxPosition[];
  readonly staleAlerts: readonly StaleReturnAlert[];
  readonly profile?: MaskedEntityProfile | null;
  readonly sessionToken?: string;
  readonly csrfToken?: string;
  readonly license?: DashboardLicenseView;
  readonly licenseDataDir?: string;
  readonly licensePublicKey?: string | null;
}

function licenseView(vm: DashboardViewModel): DashboardLicenseView {
  if (vm.license !== undefined) return vm.license;
  if (vm.licenseDataDir === undefined) return defaultLicenseView();
  return liveLicenseView(vm.licenseDataDir, vm.licensePublicKey ?? null, vm.csrfToken ?? '');
}

function renderTopbar(): string {
  return [
    '<header class="topbar"><div class="brand">',
    renderSovereignEmblemSvg(TOPBAR_EMBLEM_SIZE),
    '<div><div>Sovereign Tax Research</div><div class="brand-sub">Tax authorities available offline · Your work stays on this computer</div></div></div>',
    '<div class="actions"><button id="cmd-open" type="button">Quick Jump <span class="kbd">Ctrl+K</span></button>',
    '<button id="replay-tutorial" type="button">Replay Tutorial</button>',
    '<button id="theme-toggle" type="button">Paper-Light</button>',
    '<button id="ui-shutdown" type="button">Shut Down</button></div></header>',
  ].join('');
}

function renderStats(vm: DashboardViewModel): string {
  const activePositions = vm.positions.filter((p) => p.status === 'active').length;
  return [
    '<section class="stats">',
    `<div class="stat"><div class="stat-label">Authorities Indexed</div><div class="stat-val">${vm.authorities.length}</div></div>`,
    `<div class="stat"><div class="stat-label">Client Bookmarks</div><div class="stat-val">${vm.bookmarks.length}</div></div>`,
    `<div class="stat"><div class="stat-label">Active Playbooks</div><div class="stat-val">${activePositions}</div></div>`,
    `<div class="stat"><div class="stat-label">Stale Return Alerts</div><div class="stat-val">${vm.staleAlerts.length}</div></div>`,
    '</section>',
  ].join('');
}

const MODALS_HTML = [
  '<div id="cmd-palette" class="modal-backdrop" role="dialog" aria-label="Quick Jump"><div class="modal">',
  '<input id="cmd-input" type="search" placeholder="Jump to IRC section, Treasury Reg, or Louisiana statute..." />',
  '<div id="cmd-results" style="margin-top:10px;"></div></div></div>',
  '<div id="tutorial-modal" class="modal-backdrop" role="dialog" aria-label="Module Tutorial"><div class="modal">',
  '<h2 style="margin-top:0;color:var(--accent);">Sovereign Tax Research — Walkthrough</h2>',
  '<div id="tutorial-body"></div></div></div>',
].join('');

/** Render the full Flagship Tax Research HTML workspace. */
export function renderDashboardHtml(vm: DashboardViewModel): string {
  const html = [
    '<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<meta name="str-session" content="${vm.sessionToken ?? ''}" />`,
    `<meta name="str-csrf" content="${vm.csrfToken ?? ''}" />`,
    '<link rel="icon" href="data:," />',
    `<title>Sovereign Tax Research</title><style>${renderStylesheet()}</style></head><body>`,
    renderTopbar(),
    renderStats(vm),
    '<main class="grid"><div>',
    renderProfilePanel(vm.profile ?? null),
    '<section class="card"><h2>Tax Authority Search</h2>',
    '<div class="row"><input id="search-input" type="search" placeholder="Search IRC §179, 26 U.S.C. 460, LA R.S. 47:32, depletion..." />',
    '<button id="search-btn" class="btn-accent" type="button">Search</button></div>',
    `<div id="authority-reader">${renderAuthoritiesList(vm.authorities)}</div></section>`,
    '<section class="card" id="verifier-panel"><h2>Citation Verification</h2>',
    '<textarea id="memo-input" placeholder="Paste draft tax memo or BYOK AI synthesis..."></textarea>',
    '<div style="margin-top:8px;"><button id="verify-btn" class="btn-accent" type="button">Verify Citations</button></div>',
    '<div id="verify-out" style="margin-top:10px;"></div></section></div>',
    `<div>${renderMemoForms(vm.profile ?? null)}<section class="card" id="bookmarks-panel"><h2>Client-Pinned Bookmarks</h2>${renderBookmarksList(vm.bookmarks)}</section>`,
    `<section class="card" id="playbooks-panel"><h2>Partner Playbooks &amp; Staff Discussion</h2>${renderPositionsList(vm.positions)}</section>`,
    `${renderLicensePanelHtml(licenseView(vm))}</div></main>`,
    MODALS_HTML,
    `<script>${renderClientScript(TAX_RESEARCH_TUTORIAL_STEPS)}</script></body></html>`,
  ].join('');
  return injectDashboardSupport(html);
}

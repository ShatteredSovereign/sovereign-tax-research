/**
 * Server-rendered Flagship HTML for Sovereign Tax Research.
 */
import { injectBillingPanel, injectSupportInfoPanel } from './support-info-panel.ts';
import { getSupportInfo } from '../support/support-info.ts';
import type { ClientBookmark } from '../bookmarks/index.ts';
import type { AuthorityRecord } from '../corpus/index.ts';
import { TAX_RESEARCH_TUTORIAL_STEPS } from '../module-contract/index.ts';
import type { StaleReturnAlert, TaxPosition } from '../positions/index.ts';
import { escapeHtml, renderSovereignEmblemSvg } from './brand.ts';
import { renderClientScript } from './client-script.ts';
import { renderStylesheet } from './styles.ts';

const MAX_READER_ITEMS = 8;
const MAX_PANEL_ITEMS = 10;
const TOPBAR_EMBLEM_SIZE = 28;
const SHA_PREVIEW_LEN = 16;

/** View model rendered into the Flagship Tax Research HTML shell. */
export interface DashboardViewModel {
  readonly authorities: readonly AuthorityRecord[];
  readonly bookmarks: readonly ClientBookmark[];
  readonly positions: readonly TaxPosition[];
  readonly staleAlerts: readonly StaleReturnAlert[];
}

function renderAuthoritiesList(items: readonly AuthorityRecord[]): string {
  return items.slice(0, MAX_READER_ITEMS).map((a) => `
    <div class="item">
      <div><span class="pill">${escapeHtml(a.normalizedCitation)}</span><span class="pill">TY ${a.taxYear}</span>${a.bindingLabel === null ? '' : `<span class="pill">${escapeHtml(a.bindingLabel)}</span>`}<strong>${escapeHtml(a.title)}</strong></div>
      <p>${escapeHtml(a.body)}</p>
      <div class="mono">SHA-256: ${escapeHtml(a.sha256.slice(0, SHA_PREVIEW_LEN))}... | Form Lines: ${escapeHtml(a.formLines.join(', ') || 'none')}</div>
    </div>
  `).join('');
}

function renderBookmarksList(items: readonly ClientBookmark[]): string {
  if (items.length === 0) return '<div class="mono">No client bookmarks pinned yet.</div>';
  return items.slice(0, MAX_PANEL_ITEMS).map((b) => `
    <div class="item">
      <div>
        <span class="pill">${escapeHtml(b.clientId)}</span>
        <span class="pill">${escapeHtml(b.normalizedCitation)}</span>
        ${b.lawChanged ? '<span class="pill pill-warn">LAW CHANGED</span>' : '<span class="pill pill-ok">TY ' + String(b.taxYear) + '</span>'}
      </div>
      <p>${escapeHtml(b.preparerNote)}</p>
    </div>
  `).join('');
}

function renderPositionsList(items: readonly TaxPosition[]): string {
  if (items.length === 0) return '<div class="mono">No firm or partner playbooks published yet.</div>';
  return items.slice(0, MAX_PANEL_ITEMS).map((p) => {
    const repliesHtml = p.replies.map((r) => `
      <div class="mono" style="margin-top:4px;padding-left:10px;border-left:2px solid var(--border-strong);">
        ${escapeHtml(r.authorName)}: ${escapeHtml(r.body)} ${r.counterCitation !== null ? '[Counter: ' + escapeHtml(r.counterCitation) + ']' : ''}
      </div>
    `).join('');
    return `
      <div class="item">
        <div>
          <span class="pill">${escapeHtml(p.layer)}</span>
          <span class="pill">v${p.version} ${escapeHtml(p.status)}</span>
          ${p.needsReview ? '<span class="pill pill-warn">NEEDS REVIEW</span>' : ''}
          <strong>${escapeHtml(p.title)}</strong>
        </div>
        <p>${escapeHtml(p.stance)}</p>
        ${repliesHtml}
      </div>
    `;
  }).join('');
}

function renderTopbar(): string {
  return [
    '<header class="topbar"><div class="brand">',
    renderSovereignEmblemSvg(TOPBAR_EMBLEM_SIZE),
    '<div><div>Sovereign Tax Research</div><div class="brand-sub">Offline Primary-Authority Corpus · Zero Telemetry</div></div></div>',
    '<div class="actions"><button id="cmd-open" type="button">Quick Jump <span class="kbd">Ctrl+K</span></button>',
    '<button id="replay-tutorial" type="button">Replay Tutorial</button>',
    '<button id="theme-toggle" type="button">Paper-Light</button></div></header>',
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
    `<title>Sovereign Tax Research</title><style>${renderStylesheet()}</style></head><body>`,
    renderTopbar(),
    renderStats(vm),
    '<main class="grid"><div><section class="card"><h2>Primary-Authority Reader</h2>',
    '<div class="row"><input id="search-input" type="search" placeholder="Search IRC §179, 26 U.S.C. 460, LA R.S. 47:32, depletion..." />',
    '<button id="search-btn" class="btn-accent" type="button">Search</button></div>',
    `<div id="authority-reader">${renderAuthoritiesList(vm.authorities)}</div></section>`,
    '<section class="card" id="verifier-panel"><h2>Deterministic Citation Verifier (Fail-Closed)</h2>',
    '<textarea id="memo-input" placeholder="Paste draft tax memo or BYOK AI synthesis..."></textarea>',
    '<div style="margin-top:8px;"><button id="verify-btn" class="btn-accent" type="button">Verify Citations</button></div>',
    '<div id="verify-out" style="margin-top:10px;"></div></section></div>',
    `<div><section class="card" id="bookmarks-panel"><h2>Client-Pinned Bookmarks</h2>${renderBookmarksList(vm.bookmarks)}</section>`,
    `<section class="card" id="playbooks-panel"><h2>Partner Playbooks &amp; Staff Discussion</h2>${renderPositionsList(vm.positions)}</section></div></main>`,
    MODALS_HTML,
    `<script>${renderClientScript(TAX_RESEARCH_TUTORIAL_STEPS)}</script></body></html>`,
  ].join('');
  return injectBillingPanel(injectSupportInfoPanel(html, getSupportInfo({ taxPackVersion: '2026.1' })), 'tax-research');
}

/**
 * Interactive workflow panels for entity setup, search, verification, and memos.
 */
import type { ClientBookmark } from '../bookmarks/index.ts';
import type { AuthorityRecord } from '../corpus/index.ts';
import type { TaxPosition } from '../positions/index.ts';
import type { MaskedEntityProfile } from '../profile/index.ts';
import { escapeHtml } from './brand.ts';

export {
  defaultLicenseView,
  liveLicenseView,
  renderLicensePanelHtml,
  type DashboardLicenseView,
} from './license-panel.ts';

const MAX_READER_ITEMS = 8;
const MAX_PANEL_ITEMS = 10;
const ENTITY_TYPES = ['smllc', 'llc_multi', 's_corp', 'c_corp', 'partnership', 'sole_prop', 'nonprofit', 'trust', 'individual'] as const;

function field(id: string, placeholder: string, value: string): string {
  return `<input id="${id}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" />`;
}

function clientOptions(profile: MaskedEntityProfile | null): string {
  return (profile?.clients ?? []).map((c) => {
    const sel = c.clientId === profile?.activeClientId ? ' selected' : '';
    return `<option value="${escapeHtml(c.clientId)}"${sel}>${escapeHtml(c.displayName)}</option>`;
  }).join('');
}

const READABLE_LABELS = new Map<string, string>([
  ['smllc', 'Single-member LLC'], ['llc_multi', 'Multi-member LLC'], ['s_corp', 'S corporation'],
  ['c_corp', 'C corporation'], ['partnership', 'Partnership'], ['sole_prop', 'Sole proprietorship'],
  ['nonprofit', 'Nonprofit'], ['trust', 'Trust'], ['individual', 'Individual'],
  ['cash', 'Cash'], ['accrual', 'Accrual'], ['hybrid', 'Hybrid'],
  ['client_override', 'Client-specific'], ['firm_mandatory', 'Firm policy'], ['partner_playbook', 'Partner playbook'],
  ['active', 'Active'], ['superseded', 'Superseded'], ['draft', 'Draft'], ['archived', 'Archived'],
]);

function readable(value: string): string {
  const known = READABLE_LABELS.get(value);
  if (known !== undefined) return known;
  const text = value.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function labeledOption(value: string, selected: string): string {
  return '<option value="' + escapeHtml(value) + '"' + (value === selected ? ' selected' : '') + '>' + escapeHtml(readable(value)) + '</option>';
}

function typeOptions(selected: string): string {
  return ENTITY_TYPES.map((value) => labeledOption(value, selected)).join('');
}

function pick(profile: MaskedEntityProfile | null, key: keyof MaskedEntityProfile, fallback: string): string {
  if (profile === null) return fallback;
  const value = profile[key];
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function profileFields(profile: MaskedEntityProfile | null): {
  legalName: string; entityType: string; basis: string; state: string; ein: string; tin: string;
} {
  return {
    legalName: pick(profile, 'legalName', ''),
    entityType: pick(profile, 'entityType', 'smllc'),
    basis: pick(profile, 'accountingBasis', 'accrual'),
    state: pick(profile, 'state', ''),
    ein: pick(profile, 'maskedEin', 'not set'),
    tin: pick(profile, 'maskedTin', 'not set'),
  };
}

/** Render the entity-profile setup form with masked EIN/TIN and client switching. */
export function renderProfilePanel(profile: MaskedEntityProfile | null): string {
  const f = profileFields(profile);
  return [
    '<section class="card" id="profile-panel"><h2>Entity Profile Setup</h2>',
    `<div class="profile-tax-identifiers">EIN: ${escapeHtml(f.ein === 'not set' ? 'Not provided' : f.ein)} · TIN: ${escapeHtml(f.tin === 'not set' ? 'Not provided' : f.tin)}</div>`,
    `<div class="row">${field('profile-legal', 'Legal name', f.legalName)}${field('profile-ein', 'EIN (leave blank to keep)', '')}</div>`,
    `<div class="row"><select id="profile-type" aria-label="Entity type">${typeOptions(f.entityType)}</select>`,
    `<select id="profile-basis" aria-label="Accounting basis">${['cash', 'accrual', 'hybrid'].map((v) => labeledOption(v, f.basis)).join('')}</select></div>`,
    `<div class="row">${field('profile-state', 'State', f.state)}${field('profile-client-id', 'Reference number (optional)', '')}${field('profile-client-name', 'Client display name', '')}</div>`,
    `<div class="row"><select id="client-switch" aria-label="Current client">${profile?.clients.length ? clientOptions(profile) : '<option value="">No clients added yet</option>'}</select>`,
    '<button id="profile-save" class="btn-accent" type="button">Save Profile</button>',
    '<button id="client-switch-btn" type="button">Switch Client</button></div>',
    '<div id="profile-status"></div></section>',
  ].join('');
}

/** Render the authority reader list. */
export function renderAuthoritiesList(items: readonly AuthorityRecord[]): string {
  return items.slice(0, MAX_READER_ITEMS).map((a) => `
    <div class="item">
      <div><span class="pill">${escapeHtml(a.normalizedCitation)}</span><span class="pill">TY ${a.taxYear}</span>${a.bindingLabel === null ? '' : `<span class="pill">${escapeHtml(a.bindingLabel)}</span>`}<strong>${escapeHtml(a.title)}</strong></div>
      <p>${escapeHtml(a.body)}</p>
      ${a.formLines.length > 0 ? '<div>Form lines: ' + escapeHtml(a.formLines.join(', ')) + '</div>' : ''}
    </div>
  `).join('');
}

/** Render client-scoped bookmarks. */
export function renderBookmarksList(items: readonly ClientBookmark[]): string {
  if (items.length === 0) return '<div class="mono">No client bookmarks pinned yet.</div>';
  return items.slice(0, MAX_PANEL_ITEMS).map((b) => `
    <div class="item">
      <div>
        <span class="pill">${escapeHtml(b.clientId)}</span>
        <span class="pill">${escapeHtml(b.normalizedCitation)}</span>
        ${b.lawChanged ? '<span class="pill pill-warn">LAW CHANGED</span>' : `<span class="pill pill-ok">TY ${String(b.taxYear)}</span>`}
      </div>
      <p>${escapeHtml(b.preparerNote)}</p>
    </div>
  `).join('');
}

function replyHtml(reply: TaxPosition['replies'][number]): string {
  const counter = reply.counterCitation === null
    ? ''
    : `<div class="mono">Counter: ${escapeHtml(reply.counterCitation)}</div>`;
  return `<div class="mono">${escapeHtml(reply.authorName)}: ${escapeHtml(reply.body)}</div>${counter}`;
}

function positionHtml(p: TaxPosition): string {
  return `
    <div class="item">
      <div>
        <span class="pill">${escapeHtml(readable(p.layer))}</span>
        <span class="pill">v${p.version} ${escapeHtml(readable(p.status))}</span>
        ${p.needsReview ? '<span class="pill pill-warn">NEEDS REVIEW</span>' : ''}
        <strong>${escapeHtml(p.title)}</strong>
      </div>
      <p>${escapeHtml(p.stance)}</p>
      ${p.replies.map(replyHtml).join('')}
    </div>
  `;
}

/** Render client-scoped positions. */
export function renderPositionsList(items: readonly TaxPosition[]): string {
  if (items.length === 0) return '<div class="mono">No firm or partner playbooks published yet.</div>';
  return items.slice(0, MAX_PANEL_ITEMS).map(positionHtml).join('');
}

/** Render bookmark and position memo forms. */
export function renderMemoForms(profile: MaskedEntityProfile | null = null): string {
  const hasClients = (profile?.clients ?? []).length > 0;
  const disabled = hasClients ? '' : ' disabled';
  return [
    '<section class="card" id="memo-panel"><h2>Position Memo &amp; Bookmarks</h2>',
    '<div class="row"><label for="memo-client">Client</label><select id="memo-client"' + disabled + '>' +
      (hasClients ? clientOptions(profile) : '<option value="">Add a client first</option>') + '</select></div>',
    hasClients ? '' : '<p class="hint">Add a client in Entity Profile Setup before saving a memo or bookmark. <button id="memo-add-client" type="button">Add a client</button></p>',
    '<div class="row"><input id="bm-citation" placeholder="Citation to pin" /><input id="bm-note" placeholder="Preparer note" /></div>',
    '<div class="row"><button id="bm-save" class="btn-accent" type="button"' + disabled + '>Save Bookmark</button></div>',
    '<div class="row"><input id="pos-title" placeholder="Position title" /><input id="pos-cite" placeholder="Citations" /></div>',
    '<textarea id="pos-stance" placeholder="Describe the tax position and your reasoning..."></textarea>',
    '<div style="margin-top:8px;"><button id="pos-save" class="btn-accent" type="button" aria-describedby="memo-status"' + disabled + '>Save Position Memo</button></div>',
    '<div id="memo-status" class="memo-status" role="status"></div></section>',
  ].join('');
}

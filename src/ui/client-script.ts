/**
 * Zero-dependency browser script for Dark/Light toggle, Ctrl+K quick jump,
 * entity setup, live authority search, citation verification, bookmarks, memos,
 * and Replay Tutorial modal. After bootstrap the HttpOnly session cookie authenticates
 * API calls; the CSRF token comes from a same-origin meta tag.
 */
import type { TutorialStep } from '../module-contract/index.ts';
import { LICENSE_CLIENT_SCRIPT } from './license-panel.ts';

const THEME_AND_PALETTE_JS = `
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      themeBtn.textContent = next === 'light' ? 'Dark Obsidian' : 'Paper-Light';
    });
  }
  var palette = document.getElementById('cmd-palette');
  var paletteInput = document.getElementById('cmd-input');
  function openPalette() {
    if (!palette) return;
    palette.classList.add('open');
    if (paletteInput) { paletteInput.value = ''; paletteInput.focus(); }
  }
  function closePalette() { if (palette) palette.classList.remove('open'); }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
    if (e.key === 'Escape') { closePalette(); closeTutorial(); }
  });
  var cmdBtn = document.getElementById('cmd-open');
  if (cmdBtn) cmdBtn.addEventListener('click', openPalette);
  if (palette) palette.addEventListener('click', function (e) { if (e.target === palette) closePalette(); });
`;

const WORKFLOW_JS = `
  function meta(name) {
    var el = document.querySelector('meta[name="' + name + '"]');
    return el ? el.getAttribute('content') || '' : '';
  }
  try { sessionStorage.removeItem('str-session'); sessionStorage.removeItem('str_session'); sessionStorage.removeItem('sessionToken'); } catch (_err) {}
  var csrfToken = meta('str-csrf');
  function authHeaders(extra) {
    var h = { 'X-CSRF-Token': csrfToken };
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    return h;
  }
  async function apiGet(path) {
    var res = await fetch(path, { credentials: 'same-origin', headers: authHeaders() });
    return res.json();
  }
  async function apiPost(path, body) {
    var res = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: authHeaders({ 'content-type': 'application/json' }), body: JSON.stringify(body || {}) });
    return res.json();
  }
  function activeClient() {
    var sel = document.getElementById('client-switch');
    return sel && sel.value ? sel.value : '';
  }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  async function runSearch(q, target) {
    var data = await apiGet('/api/search?q=' + encodeURIComponent(q));
    if (!target) return;
    target.innerHTML = (data.results || []).map(function (r) {
      var a = r.authority;
      var binding = a.bindingLabel ? '<span class="pill">' + esc(a.bindingLabel) + '</span>' : '';
      return '<div class="item"><div><span class="pill">' + esc(a.normalizedCitation) + '</span><span class="pill">TY ' + esc(a.taxYear) + '</span>' + binding + '<strong>' + esc(a.title) + '</strong></div><p>' + esc(a.body) + '</p><div class="mono">SHA-256: ' + esc(a.sha256.slice(0, 16)) + '... | Form Lines: ' + esc(a.formLines.join(', ') || 'none') + '</div></div>';
    }).join('') || '<div class="mono">No matching primary authorities.</div>';
  }
  var searchBtn = document.getElementById('search-btn');
  var searchInput = document.getElementById('search-input');
  var readerOut = document.getElementById('authority-reader');
  if (searchBtn && searchInput) searchBtn.addEventListener('click', function () { runSearch(searchInput.value, readerOut); });
  var paletteResults = document.getElementById('cmd-results');
  if (paletteInput) paletteInput.addEventListener('input', function () { if (paletteInput.value.trim().length >= 2) runSearch(paletteInput.value, paletteResults); });
  var verifyBtn = document.getElementById('verify-btn');
  var memoInput = document.getElementById('memo-input');
  var verifyOut = document.getElementById('verify-out');
  if (verifyBtn && memoInput && verifyOut) {
    verifyBtn.addEventListener('click', async function () {
      var data = await apiPost('/api/verify-memo', { memoText: memoInput.value, taxYear: 2026 });
      var badge = data.verified ? '<span class="pill pill-ok">VERIFIED</span>' : '<span class="pill pill-warn">FAIL-CLOSED: ' + esc(data.reason) + '</span>';
      verifyOut.innerHTML = badge + (data.findings || []).map(function (f) {
        var cls = f.status === 'verified' ? 'pill-ok' : 'pill-warn';
        var note = f.label ? ' [' + esc(f.label) + ']' : '';
        var bind = f.label && /Binding/.test(f.label) ? 'binding' : (f.label && /Proposed/.test(f.label) ? 'proposed' : f.status);
        return '<div class="item"><span class="pill ' + cls + '">' + esc(bind) + '</span><strong>' + esc(f.normalized) + '</strong> — ' + esc(f.message) + note + '</div>';
      }).join('');
    });
  }
  var profileSave = document.getElementById('profile-save');
  if (profileSave) profileSave.addEventListener('click', async function () {
    var id = document.getElementById('profile-client-id');
    var name = document.getElementById('profile-client-name');
    var clients = [];
    if (id && id.value && name && name.value) clients.push({ clientId: id.value, displayName: name.value, tin: '' });
    var data = await apiPost('/api/entity-profile', {
      legalName: document.getElementById('profile-legal').value,
      ein: document.getElementById('profile-ein').value,
      entityType: document.getElementById('profile-type').value,
      accountingMethod: document.getElementById('profile-basis').value,
      accountingBasis: document.getElementById('profile-basis').value,
      state: document.getElementById('profile-state').value,
      clients: clients.length ? clients : undefined,
      activeClientId: clients.length ? clients[0].clientId : undefined
    });
    var st = document.getElementById('profile-status');
    var einField = document.getElementById('profile-ein');
    if (einField) einField.value = '';
    if (data.profile) {
      if (st) st.textContent = 'Saved ' + data.profile.legalName + ' EIN ' + data.profile.maskedEin;
      location.reload();
      return;
    }
    if (st) st.textContent = data.error || 'Save failed';
  });
  var switchBtn = document.getElementById('client-switch-btn');
  if (switchBtn) switchBtn.addEventListener('click', async function () {
    await apiPost('/api/client', { clientId: activeClient() });
    location.reload();
  });
  var bmSave = document.getElementById('bm-save');
  if (bmSave) bmSave.addEventListener('click', async function () {
    var data = await apiPost('/api/bookmarks', { clientId: activeClient(), taxYear: 2026, citation: document.getElementById('bm-citation').value, preparerNote: document.getElementById('bm-note').value, createdBy: 'ui' });
    var st = document.getElementById('memo-status');
    if (data.ok) { location.reload(); return; }
    if (st) st.textContent = data.error || 'Save failed';
  });
  var posSave = document.getElementById('pos-save');
  if (posSave) posSave.addEventListener('click', async function () {
    var cite = document.getElementById('pos-cite').value;
    var data = await apiPost('/api/positions', { clientId: activeClient(), taxYear: 2026, title: document.getElementById('pos-title').value, stance: document.getElementById('pos-stance').value, citations: cite ? [cite] : [], changedBy: 'ui' });
    var st = document.getElementById('memo-status');
    if (data.ok) { location.reload(); return; }
    if (st) st.textContent = data.error || 'Save failed';
  });
  var shut = document.getElementById('ui-shutdown');
  if (shut) shut.addEventListener('click', function () { apiPost('/api/shutdown', {}); });
  if (window.history && window.history.replaceState) {
    var clean = window.location.pathname;
    window.history.replaceState({}, '', clean);
  }
`;

/** Render the inline client script with embedded tutorial steps. */
export function renderClientScript(steps: readonly TutorialStep[]): string {
  const stepsJson = JSON.stringify(steps).replaceAll('<', '\\u003c');
  return [
    '(function () {',
    THEME_AND_PALETTE_JS,
    WORKFLOW_JS,
    LICENSE_CLIENT_SCRIPT,
    `  var tutorialSteps = ${stepsJson};`,
    "  var tutModal = document.getElementById('tutorial-modal');",
    "  var tutBody = document.getElementById('tutorial-body');",
    "  function closeTutorial() { if (tutModal) tutModal.classList.remove('open'); }",
    "  var tutBtn = document.getElementById('replay-tutorial');",
    '  if (tutBtn && tutModal && tutBody) {',
    "    tutBtn.addEventListener('click', function () {",
    `      tutBody.innerHTML = tutorialSteps.map(function (s) { return '<div class="item"><strong>' + s.title + '</strong><p>' + s.body + '</p></div>'; }).join('');`,
    "      tutModal.classList.add('open');",
    '    });',
    "    tutModal.addEventListener('click', function (e) { if (e.target === tutModal) closeTutorial(); });",
    '  }',
    '})();',
  ].join('\n');
}

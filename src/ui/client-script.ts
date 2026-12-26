/**
 * Zero-dependency browser script for Dark/Light toggle, Ctrl+K quick jump,
 * live authority search, memo citation verifier, and Replay Tutorial modal.
 */
import type { TutorialStep } from '../module-contract/index.ts';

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
  var paletteResults = document.getElementById('cmd-results');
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

const SEARCH_AND_VERIFY_JS = `
  async function runSearch(q, target) {
    var res = await fetch('/api/search?q=' + encodeURIComponent(q));
    var data = await res.json();
    if (!target) return;
    target.innerHTML = data.results.map(function (r) {
      var a = r.authority;
      var binding = a.bindingLabel ? '<span class="pill">' + a.bindingLabel + '</span>' : '';
      return '<div class="item"><div><span class="pill">' + a.normalizedCitation + '</span><span class="pill">TY ' + a.taxYear + '</span>' + binding + '<strong>' + a.title + '</strong></div><p>' + a.body + '</p><div class="mono">SHA-256: ' + a.sha256.slice(0, 16) + '... | Form Lines: ' + (a.formLines.join(', ') || 'none') + '</div></div>';
    }).join('') || '<div class="mono">No matching primary authorities.</div>';
  }
  var searchBtn = document.getElementById('search-btn');
  var searchInput = document.getElementById('search-input');
  var readerOut = document.getElementById('authority-reader');
  if (searchBtn && searchInput) searchBtn.addEventListener('click', function () { runSearch(searchInput.value, readerOut); });
  if (paletteInput) paletteInput.addEventListener('input', function () { if (paletteInput.value.trim().length >= 2) runSearch(paletteInput.value, paletteResults); });
  var verifyBtn = document.getElementById('verify-btn');
  var memoInput = document.getElementById('memo-input');
  var verifyOut = document.getElementById('verify-out');
  if (verifyBtn && memoInput && verifyOut) {
    verifyBtn.addEventListener('click', async function () {
      var res = await fetch('/api/verify-memo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ memoText: memoInput.value, taxYear: 2026 }) });
      var data = await res.json();
      var badge = data.verified ? '<span class="pill pill-ok">VERIFIED</span>' : '<span class="pill pill-warn">FAIL-CLOSED: ' + data.reason + '</span>';
      verifyOut.innerHTML = badge + data.findings.map(function (f) {
        var cls = f.status === 'verified' ? 'pill-ok' : 'pill-warn';
        var note = f.label ? ' [' + f.label + ']' : '';
        return '<div class="item"><span class="pill ' + cls + '">' + f.status + '</span><strong>' + f.normalized + '</strong> — ' + f.message + note + '</div>';
      }).join('');
    });
  }
`;

/** Render the inline client script with embedded tutorial steps. */
export function renderClientScript(steps: readonly TutorialStep[]): string {
  const stepsJson = JSON.stringify(steps).replaceAll('<', '\\u003c');
  return [
    '(function () {',
    THEME_AND_PALETTE_JS,
    SEARCH_AND_VERIFY_JS,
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

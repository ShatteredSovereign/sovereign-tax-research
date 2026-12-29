/**
 * Sovereign Flagship CSS: Dark Obsidian default + Crisp Paper-Light toggle, tabular-nums, hairline borders.
 */
import { SOVEREIGN_DARK_TOKENS, SOVEREIGN_LIGHT_TOKENS } from './brand.ts';

function renderThemeVars(): string {
  const d = SOVEREIGN_DARK_TOKENS;
  const l = SOVEREIGN_LIGHT_TOKENS;
  return [
    `:root, [data-theme="dark"] { --bg-canvas: ${d.bgCanvas}; --bg-surface: ${d.bgSurface}; --bg-subtle: ${d.bgSubtle}; --bg-nav: ${d.bgNav}; --border: ${d.border}; --border-strong: ${d.borderStrong}; --ink: ${d.inkPrimary}; --ink-2: ${d.inkSecondary}; --ink-muted: ${d.inkMuted}; --accent: ${d.accent}; --gold: ${d.gold}; --emerald: ${d.emerald}; --emerald-soft: ${d.emeraldSoft}; --danger: ${d.danger}; }`,
    `[data-theme="light"] { --bg-canvas: ${l.bgCanvas}; --bg-surface: ${l.bgSurface}; --bg-subtle: ${l.bgSubtle}; --bg-nav: ${l.bgNav}; --border: ${l.border}; --border-strong: ${l.borderStrong}; --ink: ${l.inkPrimary}; --ink-2: ${l.inkSecondary}; --ink-muted: ${l.inkMuted}; --accent: ${l.accent}; --gold: ${l.gold}; --emerald: ${l.emerald}; --emerald-soft: ${l.emeraldSoft}; --danger: ${l.danger}; }`,
  ].join('\n');
}

const LAYOUT_CSS = [
  '* { box-sizing: border-box; }',
  'body { margin: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg-canvas); color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1.5; }',
  '.topbar { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; justify-content: space-between; padding: 12px 20px; background: var(--bg-nav); border-bottom: 1px solid var(--border); position: relative; z-index: 20; }',
  '.brand { display: flex; align-items: center; gap: 10px; font-weight: 600; letter-spacing: 0.01em; }',
  '.brand-sub { color: var(--ink-muted); font-size: 12px; font-weight: 400; }',
  '.actions { display: flex; align-items: center; gap: 8px; }',
  'button, .btn { background: var(--bg-surface); color: var(--ink); border: 1px solid var(--border); border-radius: 6px; padding: 6px 12px; font-size: 12px; cursor: pointer; font-weight: 500; }',
  'button:hover { border-color: var(--accent); }',
  '.btn-accent { background: var(--accent); color: #0C0C10; border-color: var(--accent); font-weight: 600; }',
  '#memo-panel button:disabled { opacity: .45; cursor: not-allowed; }',
  '#memo-panel .row { align-items: center; }',
  '#memo-add-client { margin-left: 4px; }',
  '#profile-state { flex: 0 1 76px; min-width: 0; }',
  '#profile-client-id, #profile-client-name { flex: 1 1 0; min-width: 0; }',
  '#profile-panel button { white-space: nowrap; }',
  '.kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; padding: 2px 6px; border: 1px solid var(--border-strong); border-radius: 4px; color: var(--ink-muted); }',
  '.grid { display: grid; grid-template-columns: 1.25fr 1fr; gap: 16px; padding: 18px 20px; max-width: 1440px; margin: 0 auto; }',
  '@media (max-width: 980px) { .grid { grid-template-columns: 1fr; } }',
  '.card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: 10px; padding: 16px; margin-bottom: 16px; }',
  '.card h2 { margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--accent); display: flex; justify-content: space-between; align-items: center; }',
  '.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 16px 20px 0; max-width: 1440px; margin: 0 auto; }',
  '.stat { background: var(--bg-surface); border: 1px solid var(--border); border-radius: 8px; padding: 12px; }',
  '.stat-label { font-size: 11px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.06em; }',
  '.stat-val { font-size: 22px; font-weight: 600; margin-top: 2px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }',
  'input, textarea, select { width: 100%; background: var(--bg-canvas); color: var(--ink); border: 1px solid var(--border); border-radius: 6px; padding: 8px 10px; font-size: 13px; font-family: inherit; }',
  'textarea { min-height: 82px; resize: vertical; }',
  '.row { display: flex; gap: 8px; margin-bottom: 10px; }',
  '.item { border-top: 1px solid var(--border); padding: 10px 0; }',
  '.item:first-child { border-top: none; }',
  '.pill { display: inline-block; font-size: 11px; padding: 2px 7px; border-radius: 999px; border: 1px solid var(--border-strong); color: var(--ink-2); margin-right: 6px; font-family: ui-monospace, monospace; }',
  '.pill-ok { background: var(--emerald-soft); border-color: var(--emerald); color: var(--emerald); }',
  '.pill-warn { border-color: var(--danger); color: var(--danger); }',
  '.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--ink-muted); }',
  '.hint { font-size: 12px; color: var(--ink-muted); margin: 8px 0 0; }',
  '.hint.err { color: var(--danger); }',
  '.modal-backdrop { position: fixed; inset: 0; background: rgba(6, 6, 10, 0.72); display: none; align-items: center; justify-content: center; z-index: 50; }',
  '.modal-backdrop.open { display: flex; }',
  '.modal { background: var(--bg-surface); border: 1px solid var(--border-strong); border-radius: 10px; padding: 18px; width: min(560px, 92vw); max-height: 80vh; overflow: auto; }',
].join('\n');

/** Build the complete inline stylesheet for the local Web UI. */
export function renderStylesheet(): string {
  return `${renderThemeVars()}\n${LAYOUT_CSS}`;
}

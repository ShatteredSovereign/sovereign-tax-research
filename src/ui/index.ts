/**
 * Flagship Web UI barrel export.
 */
export {
  SOVEREIGN_DARK_TOKENS,
  SOVEREIGN_LIGHT_TOKENS,
  escapeHtml,
  renderSovereignEmblemSvg,
} from './brand.ts';
export { renderDashboardHtml, type DashboardViewModel } from './render.ts';
export { startTaxResearchServer, type StartedServer, type TaxResearchServerOptions } from './server.ts';
export { createUiSession, type UiSession } from './session.ts';
export { assertUiPort, loopbackUrl } from './loopback.ts';

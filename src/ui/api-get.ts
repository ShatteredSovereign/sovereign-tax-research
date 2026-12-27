/**
 * Authenticated GET handlers for the loopback Tax Research UI.
 */
import type { ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { BookmarkStore, ClientBookmark } from '../bookmarks/index.ts';
import type { CorpusStore } from '../corpus/index.ts';
import type { PositionStore, TaxPosition } from '../positions/index.ts';
import {
  loadEntityProfile,
  maskEntityProfile,
  resolveActiveClientId,
} from '../profile/index.ts';
import { resolveLicensePublicKey } from '../support/license-public-key.ts';
import { handleLicenseDelete, handleLicenseGet } from './license-routes.ts';
import { sendJson } from './http.ts';

/** Keep bookmarks that belong to the active client. Empty clientId returns none. */
export function bookmarksForClient(items: readonly ClientBookmark[], clientId: string): ClientBookmark[] {
  if (clientId.length === 0) return [];
  return items.filter((b) => b.clientId === clientId);
}

/**
 * Keep firm-wide and partner positions plus client overrides for the active client.
 * Other clients' overrides stay hidden.
 */
export function positionsForClient(items: readonly TaxPosition[], clientId: string): TaxPosition[] {
  return items.filter((p) => p.clientId === null || p.clientId === clientId);
}

const HTTP_OK = 200;

/** Stores and workspace root used by UI API handlers. */
export interface UiStores {
  readonly corpus: CorpusStore;
  readonly bookmarks: BookmarkStore;
  readonly positions: PositionStore;
  readonly workspaceRoot: string;
  readonly dataDir: string;
  readonly licensePublicKey: string | null;
}

function parseOptYear(raw: string | null): { taxYear?: number } {
  if (raw === null || raw.length === 0) return {};
  const n = Number(raw);
  return Number.isSafeInteger(n) ? { taxYear: n } : {};
}

function activeClient(stores: UiStores, url: URL): string {
  return resolveActiveClientId(loadEntityProfile(stores.workspaceRoot), url.searchParams.get('clientId') ?? undefined);
}

function summaryPayload(stores: UiStores, url: URL): unknown {
  const clientId = activeClient(stores, url);
  return {
    authoritiesCount: stores.corpus.listAll().length,
    bookmarksCount: bookmarksForClient(stores.bookmarks.listAll(), clientId).length,
    positionsCount: positionsForClient(stores.positions.listPositions(), clientId).length,
    staleAlertsCount: stores.positions.listStaleReturnAlerts(clientId.length > 0 ? clientId : undefined).length,
    activeClientId: clientId,
  };
}

function profilePayload(stores: UiStores): unknown {
  const profile = loadEntityProfile(stores.workspaceRoot);
  return { ok: true, profile: profile === null ? null : maskEntityProfile(profile) };
}

function bookmarksPayload(stores: UiStores, url: URL): unknown {
  const clientId = activeClient(stores, url);
  return { clientId, bookmarks: bookmarksForClient(stores.bookmarks.listAll(), clientId) };
}

function positionsPayload(stores: UiStores, url: URL): unknown {
  const clientId = activeClient(stores, url);
  return { clientId, positions: positionsForClient(stores.positions.listPositions(), clientId) };
}

const GET_HANDLERS: ReadonlyMap<string, (url: URL, stores: UiStores) => unknown> = new Map([
  ['/api/summary', (u, s) => summaryPayload(s, u)],
  ['/api/search', (u, s) => {
    const q = u.searchParams.get('q') ?? '';
    return { query: q, results: s.corpus.search(q, parseOptYear(u.searchParams.get('taxYear'))) };
  }],
  ['/api/form-line', (u, s) => {
    const line = u.searchParams.get('line') ?? '';
    return { line, authorities: s.corpus.findForFormLine(line) };
  }],
  ['/api/entity-profile', (_u, s) => profilePayload(s)],
  ['/api/bookmarks', (u, s) => bookmarksPayload(s, u)],
  ['/api/positions', (u, s) => positionsPayload(s, u)],
]);

/** Default module data directory when the server is started without an explicit path. */
export function defaultUiDataDir(dataDir: string | undefined, workspaceRoot: string): string {
  return dataDir ?? join(workspaceRoot, 'tax-research');
}

/** Resolve the UI verification key without reading process environment. */
export function resolveUiLicensePublicKey(override: string | null | undefined): string | null {
  if (override !== undefined) return override;
  return resolveLicensePublicKey();
}

function licenseGet(url: URL, res: ServerResponse, stores: UiStores): boolean {
  if (url.pathname !== '/api/license') return false;
  handleLicenseGet(res, { dataDir: stores.dataDir, licensePublicKey: stores.licensePublicKey });
  return true;
}

/** Handle an authenticated DELETE API route. Returns false when the path is unknown. */
export function handleApiDelete(url: URL, res: ServerResponse, stores: UiStores): boolean {
  if (url.pathname !== '/api/license') return false;
  handleLicenseDelete(res, { dataDir: stores.dataDir, licensePublicKey: stores.licensePublicKey });
  return true;
}

/** Handle an authenticated GET API route. Returns false when the path is unknown. */
export function handleApiGet(url: URL, res: ServerResponse, stores: UiStores): boolean {
  if (licenseGet(url, res, stores)) return true;
  const fn = GET_HANDLERS.get(url.pathname);
  if (fn === undefined) return false;
  sendJson(res, HTTP_OK, fn(url, stores));
  return true;
}

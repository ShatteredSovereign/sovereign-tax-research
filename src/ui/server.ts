/**
 * Loopback-only (127.0.0.1) HTTP server for Sovereign Tax Research.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname } from 'node:path';
import { BookmarkStore } from '../bookmarks/index.ts';
import { CorpusStore } from '../corpus/index.ts';
import { PositionStore } from '../positions/index.ts';
import { loadEntityProfile, maskEntityProfile, redactTaxIds, resolveActiveClientId } from '../profile/index.ts';
import {
  bookmarksForClient,
  defaultUiDataDir,
  handleApiDelete,
  handleApiGet,
  positionsForClient,
  resolveUiLicensePublicKey,
  type UiStores,
} from './api-get.ts';
import { handleApiPost } from './api-post.ts';
import { sendHtml, sendJson, sendSessionBootstrap } from './http.ts';
import { LOOPBACK_BIND, assertUiPort, isAllowedOrigin, isLoopbackHostHeader, loopbackUrl } from './loopback.ts';
import { renderDashboardHtml } from './render.ts';
import {
  createUiSession,
  hasValidCsrf,
  hasValidSession,
  isBrowserPagePath,
  isMutatingMethod,
  type UiSession,
} from './session.ts';

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_OK = 200;

/** Configuration options for startTaxResearchServer. */
export interface TaxResearchServerOptions {
  readonly dataDir?: string;
  readonly workspaceRoot?: string;
  readonly port?: number;
  readonly corpus?: CorpusStore;
  readonly bookmarks?: BookmarkStore;
  readonly positions?: PositionStore;
  readonly licensePublicKey?: string | null;
}

/** Handle returned after binding the loopback server. */
export interface StartedServer {
  readonly server: Server;
  readonly url: string;
  readonly port: number;
  readonly sessionToken: string;
  readonly csrfToken: string;
  readonly close: () => Promise<void>;
}

interface ServerState {
  readonly stores: UiStores;
  readonly session: UiSession;
  readonly ownsCorpus: boolean;
  shutdown: (() => void) | null;
}

function workspaceFrom(opts: TaxResearchServerOptions): string {
  if (opts.workspaceRoot !== undefined) return opts.workspaceRoot;
  if (opts.dataDir !== undefined) return dirname(opts.dataDir);
  return '.sovereign-tax-research';
}

function closeOwnedCorpus(state: ServerState): void {
  if (state.ownsCorpus) state.stores.corpus.close();
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolveClose) => {
    server.closeAllConnections();
    server.close(() => { resolveClose(); });
  });
}

function reject(res: ServerResponse, status: number, error: string): void {
  sendJson(res, status, { error });
}

function authorize(req: IncomingMessage, url: URL, res: ServerResponse, session: UiSession): boolean {
  if (!isLoopbackHostHeader(req.headers.host)) {
    reject(res, HTTP_BAD_REQUEST, 'Loopback Host header required');
    return false;
  }
  if (!hasValidSession(req, url, session)) {
    reject(res, HTTP_UNAUTHORIZED, 'Session token required');
    return false;
  }
  if (!isMutatingMethod(req.method)) return true;
  if (!isAllowedOrigin(typeof req.headers.origin === 'string' ? req.headers.origin : undefined)) {
    reject(res, HTTP_FORBIDDEN, 'Origin rejected');
    return false;
  }
  if (!hasValidCsrf(req, session)) {
    reject(res, HTTP_FORBIDDEN, 'CSRF token required');
    return false;
  }
  return true;
}

function dashboardHtml(state: ServerState): string {
  const profile = loadEntityProfile(state.stores.workspaceRoot);
  const clientId = resolveActiveClientId(profile);
  return renderDashboardHtml({
    authorities: state.stores.corpus.listAll(),
    bookmarks: bookmarksForClient(state.stores.bookmarks.listAll(), clientId),
    positions: positionsForClient(state.stores.positions.listPositions(), clientId),
    staleAlerts: state.stores.positions.listStaleReturnAlerts(clientId.length > 0 ? clientId : undefined),
    profile: profile === null ? null : maskEntityProfile(profile),
    sessionToken: state.session.sessionToken,
    csrfToken: state.session.csrfToken,
    licenseDataDir: state.stores.dataDir,
    licensePublicKey: state.stores.licensePublicKey,
  });
}

function handleShutdown(res: ServerResponse, state: ServerState): void {
  sendJson(res, HTTP_OK, { ok: true, shuttingDown: true });
  state.shutdown?.();
}

function needsSessionBootstrap(req: IncomingMessage, url: URL): boolean {
  return req.method === 'GET' && isBrowserPagePath(url.pathname) && url.searchParams.has('token');
}

function routeGet(url: URL, res: ServerResponse, state: ServerState): boolean {
  if (isBrowserPagePath(url.pathname)) {
    sendHtml(res, dashboardHtml(state), state.session.sessionToken);
    return true;
  }
  return handleApiGet(url, res, state.stores);
}

async function routePost(url: URL, req: IncomingMessage, res: ServerResponse, state: ServerState): Promise<boolean> {
  if (url.pathname === '/api/shutdown') {
    handleShutdown(res, state);
    return true;
  }
  return handleApiPost(url.pathname, req, res, state.stores);
}

async function routeAuthorized(req: IncomingMessage, url: URL, res: ServerResponse, state: ServerState): Promise<boolean> {
  if (req.method === 'GET') return routeGet(url, res, state);
  if (req.method === 'POST') return await routePost(url, req, res, state);
  if (req.method === 'DELETE') return handleApiDelete(url, res, state.stores);
  return false;
}

async function routeRequest(req: IncomingMessage, res: ServerResponse, state: ServerState): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (!authorize(req, url, res, state.session)) return;
  if (needsSessionBootstrap(req, url)) {
    sendSessionBootstrap(res, state.session.sessionToken);
    return;
  }
  if (await routeAuthorized(req, url, res, state)) return;
  sendJson(res, HTTP_NOT_FOUND, { error: 'Not found' });
}

async function dispatchRequest(req: IncomingMessage, res: ServerResponse, state: ServerState): Promise<void> {
  try {
    await routeRequest(req, res, state);
  } catch (err) {
    const message = err instanceof Error ? redactTaxIds(err.message) : 'Bad request';
    sendJson(res, HTTP_BAD_REQUEST, { error: message });
  }
}

function listenLoopback(server: Server, port: number): Promise<AddressInfo> {
  return new Promise((resolveStart, rejectStart) => {
    server.once('error', rejectStart);
    server.listen(port, LOOPBACK_BIND, () => {
      resolveStart(server.address() as AddressInfo);
    });
  });
}

/** Start the loopback-only (127.0.0.1) Sovereign Tax Research Web UI server. */
export async function startTaxResearchServer(opts: TaxResearchServerOptions = {}): Promise<StartedServer> {
  const ownsCorpus = opts.corpus === undefined;
  const workspaceRoot = workspaceFrom(opts);
  const stores: UiStores = {
    corpus: opts.corpus ?? new CorpusStore(opts.dataDir),
    bookmarks: opts.bookmarks ?? new BookmarkStore(opts.dataDir),
    positions: opts.positions ?? new PositionStore(opts.dataDir),
    workspaceRoot,
    dataDir: defaultUiDataDir(opts.dataDir, workspaceRoot),
    licensePublicKey: resolveUiLicensePublicKey(opts.licensePublicKey),
  };
  const session = createUiSession();
  const state: ServerState = { stores, session, ownsCorpus, shutdown: null };
  const server = createServer((req, res) => { void dispatchRequest(req, res, state); });
  server.on('close', () => { closeOwnedCorpus(state); });
  try {
    const addr = await listenLoopback(server, assertUiPort(opts.port));
    state.shutdown = () => { void closeServer(server); };
    return {
      server,
      port: addr.port,
      url: loopbackUrl(addr.port),
      sessionToken: session.sessionToken,
      csrfToken: session.csrfToken,
      close: () => closeServer(server),
    };
  } catch (err) {
    closeOwnedCorpus(state);
    throw err;
  }
}

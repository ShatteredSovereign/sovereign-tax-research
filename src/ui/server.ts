/**
 * Loopback-only (127.0.0.1) HTTP server for Sovereign Tax Research.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BookmarkStore } from '../bookmarks/index.ts';
import { parseJsonSafe } from '../core/index.ts';
import { CorpusStore } from '../corpus/index.ts';
import { PositionStore } from '../positions/index.ts';
import { verifyMemoCitations } from '../verifier/index.ts';
import { renderDashboardHtml } from './render.ts';

const MAX_BODY_BYTES = 1_048_576;
const DEFAULT_TAX_YEAR = 2026;
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;

/** Configuration options for startTaxResearchServer. */
export interface TaxResearchServerOptions {
  readonly dataDir?: string;
  readonly port?: number;
  readonly corpus?: CorpusStore;
  readonly bookmarks?: BookmarkStore;
  readonly positions?: PositionStore;
}

/** Handle returned after binding the loopback server. */
export interface StartedServer {
  readonly server: Server;
  readonly url: string;
  readonly port: number;
}

function setSecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  setSecurityHeaders(res);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(`${JSON.stringify(body)}\n`);
}

function sendHtml(res: ServerResponse, html: string): void {
  setSecurityHeaders(res);
  res.writeHead(HTTP_OK, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, rejectBody) => {
    let bytes = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        rejectBody(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => { resolveBody(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', rejectBody);
  });
}

interface ServerStores {
  readonly corpus: CorpusStore;
  readonly bookmarks: BookmarkStore;
  readonly positions: PositionStore;
}

async function handleApiPost(pathname: string, req: IncomingMessage, res: ServerResponse, stores: ServerStores): Promise<boolean> {
  if (pathname !== '/api/verify-memo') return false;
  const raw = await readRequestBody(req);
  const parsed = parseJsonSafe(raw) as { memoText?: unknown; taxYear?: unknown };
  const memoText = typeof parsed.memoText === 'string' ? parsed.memoText : '';
  const taxYear = typeof parsed.taxYear === 'number' ? parsed.taxYear : DEFAULT_TAX_YEAR;
  sendJson(res, HTTP_OK, verifyMemoCitations(memoText, stores.corpus, taxYear));
  return true;
}

function parseOptYear(raw: string | null): { taxYear?: number } {
  if (raw === null || raw.length === 0) return {};
  const n = Number(raw);
  return Number.isSafeInteger(n) ? { taxYear: n } : {};
}

const GET_HANDLERS: ReadonlyMap<string, (url: URL, stores: ServerStores) => unknown> = new Map<string, (url: URL, stores: ServerStores) => unknown>([
  ['/api/summary', (_u, s) => ({
    authoritiesCount: s.corpus.listAll().length,
    bookmarksCount: s.bookmarks.listAll().length,
    positionsCount: s.positions.listPositions().length,
    staleAlertsCount: s.positions.listStaleReturnAlerts().length,
  })],
  ['/api/search', (u, s) => {
    const q = u.searchParams.get('q') ?? '';
    return { query: q, results: s.corpus.search(q, parseOptYear(u.searchParams.get('taxYear'))) };
  }],
  ['/api/form-line', (u, s) => {
    const line = u.searchParams.get('line') ?? '';
    return { line, authorities: s.corpus.findForFormLine(line) };
  }],
]);

function handleApiGet(url: URL, res: ServerResponse, stores: ServerStores): boolean {
  const fn = GET_HANDLERS.get(url.pathname);
  if (fn === undefined) return false;
  sendJson(res, HTTP_OK, fn(url, stores));
  return true;
}

function closeOwnedCorpus(ownsCorpus: boolean, corpus: CorpusStore): void {
  if (ownsCorpus) corpus.close();
}

/** Start the loopback-only (127.0.0.1) Sovereign Tax Research Web UI server. */
export function startTaxResearchServer(opts: TaxResearchServerOptions = {}): Promise<StartedServer> {
  const ownsCorpus = opts.corpus === undefined;
  const stores: ServerStores = {
    corpus: opts.corpus ?? new CorpusStore(opts.dataDir),
    bookmarks: opts.bookmarks ?? new BookmarkStore(opts.dataDir),
    positions: opts.positions ?? new PositionStore(opts.dataDir),
  };
  const server = createServer((req, res) => {
    void dispatchRequest(req, res, stores);
  });
  server.on('close', () => { closeOwnedCorpus(ownsCorpus, stores.corpus); });
  return new Promise((resolveStart, rejectStart) => {
    server.once('error', (err) => {
      closeOwnedCorpus(ownsCorpus, stores.corpus);
      rejectStart(err);
    });
    server.listen(opts.port ?? 0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      resolveStart({ server, port: addr.port, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function routeRequest(req: IncomingMessage, res: ServerResponse, stores: ServerStores): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (req.method === 'GET') {
    if (url.pathname === '/') {
      sendHtml(res, renderDashboardHtml({
        authorities: stores.corpus.listAll(),
        bookmarks: stores.bookmarks.listAll(),
        positions: stores.positions.listPositions(),
        staleAlerts: stores.positions.listStaleReturnAlerts(),
      }));
      return;
    }
    if (handleApiGet(url, res, stores)) return;
  }
  if (req.method === 'POST' && await handleApiPost(url.pathname, req, res, stores)) return;
  sendJson(res, HTTP_NOT_FOUND, { error: 'Not found' });
}

async function dispatchRequest(req: IncomingMessage, res: ServerResponse, stores: ServerStores): Promise<void> {
  try {
    await routeRequest(req, res, stores);
  } catch (err) {
    sendJson(res, HTTP_BAD_REQUEST, { error: err instanceof Error ? err.message : 'Bad request' });
  }
}

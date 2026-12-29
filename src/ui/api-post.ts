/**
 * Authenticated mutating handlers for the loopback Tax Research UI.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseJsonSafe } from '../core/index.ts';
import {
  loadEntityProfile,
  maskEntityProfile,
  parseEntityProfile,
  saveEntityProfile,
  ENTITY_PROFILE_SCHEMA,
  type EntityProfileWriteInput,
  type ProfileClient,
} from '../profile/index.ts';
import { verifyMemoCitations } from '../verifier/index.ts';
import { readRequestBody, sendJson } from './http.ts';
import { handleLicensePost } from './license-routes.ts';
import type { UiStores } from './api-get.ts';

const DEFAULT_TAX_YEAR = 2026;
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;

type PostHandler = (req: IncomingMessage, res: ServerResponse, stores: UiStores) => Promise<void>;

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readRequestBody(req);
  const parsed = parseJsonSafe(raw.length === 0 ? '{}' : raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('JSON object required');
  }
  return parsed as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asYear(value: unknown): number {
  return typeof value === 'number' ? value : DEFAULT_TAX_YEAR;
}

function optionalString(parsed: Record<string, unknown>, key: string): string | undefined {
  return typeof parsed[key] === 'string' ? parsed[key] : undefined;
}

function optionalSecret(parsed: Record<string, unknown>, key: string): string | undefined {
  const value = optionalString(parsed, key);
  return value !== undefined && value.length > 0 ? value : undefined;
}

function parseClients(raw: unknown): readonly ProfileClient[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return parseEntityProfile({
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: 'tmp',
    entityType: 'smllc',
    accountingMethod: 'accrual',
    clients: raw,
  }).clients;
}

function assignText(target: Record<string, string>, parsed: Record<string, unknown>, key: string): void {
  const value = optionalString(parsed, key);
  if (value !== undefined) target[key] = value;
}

function profileInput(parsed: Record<string, unknown>): EntityProfileWriteInput {
  const text: Record<string, string> = {};
  for (const key of ['legalName', 'dba', 'dbaName', 'entityType', 'fiscalYearEnd', 'accountingBasis', 'accountingMethod', 'state', 'parish', 'address', 'industry', 'activeClientId', 'companyId', 'clientId']) {
    assignText(text, parsed, key);
  }
  const ein = optionalSecret(parsed, 'ein');
  const tin = optionalSecret(parsed, 'tin');
  const clients = parseClients(parsed['clients']);
  return {
    ...text,
    ...(ein !== undefined ? { ein } : {}),
    ...(tin !== undefined ? { tin } : {}),
    ...(clients !== undefined ? { clients } : {}),
  };
}

async function handleVerify(req: IncomingMessage, res: ServerResponse, stores: UiStores): Promise<void> {
  const parsed = await readJson(req);
  sendJson(res, HTTP_OK, verifyMemoCitations(asString(parsed['memoText']), stores.corpus, asYear(parsed['taxYear'])));
}

function mergeProfileClient(clients: Map<string, ProfileClient>, client: ProfileClient): void {
  const previous = clients.get(client.clientId);
  if (!previous) {
    clients.set(client.clientId, client);
    return;
  }
  clients.set(client.clientId, { ...previous, ...client, tin: client.tin || previous.tin });
}

function withExistingClients(parsed: Record<string, unknown>, input: EntityProfileWriteInput, stores: UiStores): EntityProfileWriteInput {
  if (parsed['preserveExistingClients'] !== true || input.clients === undefined) return input;
  const existing = loadEntityProfile(stores.workspaceRoot)?.clients ?? [];
  const clients = new Map(existing.map((client) => [client.clientId, client]));
  for (const client of input.clients) mergeProfileClient(clients, client);
  return { ...input, clients: [...clients.values()] };
}

async function handleProfileSave(req: IncomingMessage, res: ServerResponse, stores: UiStores): Promise<void> {
  const parsed = await readJson(req);
  const input = withExistingClients(parsed, profileInput(parsed), stores);
  const saved = saveEntityProfile(stores.workspaceRoot, input);
  sendJson(res, HTTP_OK, { ok: true, profile: maskEntityProfile(saved) });
}

async function handleClientSwitch(req: IncomingMessage, res: ServerResponse, stores: UiStores): Promise<void> {
  const parsed = await readJson(req);
  if (loadEntityProfile(stores.workspaceRoot) === null) throw new Error('Create an entity profile before switching clients.');
  const saved = saveEntityProfile(stores.workspaceRoot, { activeClientId: asString(parsed['clientId']) });
  sendJson(res, HTTP_OK, { ok: true, profile: maskEntityProfile(saved) });
}

async function handleBookmarkPin(req: IncomingMessage, res: ServerResponse, stores: UiStores): Promise<void> {
  const parsed = await readJson(req);
  const bookmark = stores.bookmarks.pin({
    clientId: asString(parsed['clientId']),
    taxYear: asYear(parsed['taxYear']),
    citation: asString(parsed['citation']),
    preparerNote: asString(parsed['preparerNote']),
    createdBy: asString(parsed['createdBy']) || 'ui',
  }, stores.corpus);
  sendJson(res, HTTP_OK, { ok: true, bookmark });
}

function citationList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((c): c is string => typeof c === 'string') : [];
}

async function handlePositionMemo(req: IncomingMessage, res: ServerResponse, stores: UiStores): Promise<void> {
  const parsed = await readJson(req);
  if (asString(parsed['clientId']).trim().length === 0) {
    sendJson(res, HTTP_BAD_REQUEST, { ok: false, error: 'Choose a client before saving this position memo.' });
    return;
  }
  const position = stores.positions.publishPosition({
    topicKey: asString(parsed['topicKey']) || 'research-memo',
    layer: 'client_override',
    clientId: asString(parsed['clientId']),
    taxYear: asYear(parsed['taxYear']),
    title: asString(parsed['title']),
    stance: asString(parsed['stance']),
    citations: citationList(parsed['citations']),
    changedBy: asString(parsed['changedBy']) || 'ui',
  });
  sendJson(res, HTTP_OK, { ok: true, position });
}

const POST_HANDLERS: ReadonlyMap<string, PostHandler> = new Map([
  ['/api/verify-memo', handleVerify],
  ['/api/entity-profile', handleProfileSave],
  ['/api/client', handleClientSwitch],
  ['/api/bookmarks', handleBookmarkPin],
  ['/api/positions', handlePositionMemo],
]);

/** Handle an authenticated POST API route. Returns false when the path is unknown. */
export async function handleApiPost(
  pathname: string,
  req: IncomingMessage,
  res: ServerResponse,
  stores: UiStores,
): Promise<boolean> {
  if (pathname === '/api/license') {
    await handleLicensePost(req, res, { dataDir: stores.dataDir, licensePublicKey: stores.licensePublicKey });
    return true;
  }
  const fn = POST_HANDLERS.get(pathname);
  if (fn === undefined) return false;
  await fn(req, res, stores);
  return true;
}

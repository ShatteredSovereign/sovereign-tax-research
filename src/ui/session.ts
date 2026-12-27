/**
 * Per-session auth and CSRF tokens for the loopback Tax Research UI.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

const TOKEN_BYTES = 32;
const TOKEN_HEX = /^[0-9a-f]{64}$/;

/** Cryptographically random session material for one UI process. */
export interface UiSession {
  readonly sessionToken: string;
  readonly csrfToken: string;
}

/** Generate a 32-byte hex session token and a distinct CSRF token. */
export function createUiSession(): UiSession {
  return {
    sessionToken: randomBytes(TOKEN_BYTES).toString('hex'),
    csrfToken: randomBytes(TOKEN_BYTES).toString('hex'),
  };
}

function safeEqual(left: string, right: string): boolean {
  if (!TOKEN_HEX.test(left) || !TOKEN_HEX.test(right)) return false;
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

function bearerToken(header: string | undefined): string | undefined {
  if (header === undefined) return undefined;
  const match = /^Bearer ([0-9a-f]{64})$/i.exec(header.trim());
  return match?.[1]?.toLowerCase();
}

function cookieToken(header: string | undefined): string | undefined {
  if (header === undefined) return undefined;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === 'str_session') return rest.join('=').trim().toLowerCase();
  }
  return undefined;
}

function headerToken(req: IncomingMessage, name: string): string | undefined {
  const raw = req.headers[name];
  return typeof raw === 'string' ? raw.trim().toLowerCase() : undefined;
}

/** Read a presented session token from Authorization, header, cookie, or query. */
export function readSessionToken(req: IncomingMessage, url: URL): string | undefined {
  return bearerToken(typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined)
    ?? headerToken(req, 'x-session-token')
    ?? cookieToken(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined)
    ?? (url.searchParams.get('token') ?? undefined);
}

/** True when the request presents the current session token. */
export function hasValidSession(req: IncomingMessage, url: URL, session: UiSession): boolean {
  const presented = readSessionToken(req, url);
  return presented !== undefined && safeEqual(presented, session.sessionToken);
}

/** True when the request presents the current CSRF token. */
export function hasValidCsrf(req: IncomingMessage, session: UiSession): boolean {
  const presented = headerToken(req, 'x-csrf-token');
  return presented !== undefined && safeEqual(presented, session.csrfToken);
}

/** True for HTTP methods that mutate server state. */
export function isMutatingMethod(method: string | undefined): boolean {
  return method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
}

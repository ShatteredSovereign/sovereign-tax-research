/**
 * Shared HTTP response helpers and strict security headers for the loopback UI.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { redactTaxIds } from '../profile/index.ts';
import { sessionCookieHeader } from './session.ts';

const MAX_BODY_BYTES = 1_048_576;
const HTTP_OK = 200;
const HTTP_FOUND = 302;
const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Apply the required loopback UI security headers. */
export function setSecurityHeaders(res: ServerResponse): void {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
}

/** Write a JSON response with tax-id redaction and security headers. */
export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  setSecurityHeaders(res);
  const raw = redactTaxIds(`${JSON.stringify(body)}\n`);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(raw);
}

/** Write an HTML response with security headers. */
export function sendHtml(res: ServerResponse, html: string, sessionToken?: string): void {
  setSecurityHeaders(res);
  if (sessionToken !== undefined) {
    res.setHeader('Set-Cookie', sessionCookieHeader(sessionToken));
  }
  res.writeHead(HTTP_OK, { 'content-type': 'text/html; charset=utf-8' });
  res.end(redactTaxIds(html));
}

/** Set the session cookie and redirect so the browser drops `?token=` from the URL. */
export function sendSessionBootstrap(res: ServerResponse, sessionToken: string): void {
  setSecurityHeaders(res);
  res.setHeader('Set-Cookie', sessionCookieHeader(sessionToken));
  res.writeHead(HTTP_FOUND, { Location: '/' });
  res.end();
}

/** Read a bounded UTF-8 request body. */
export function readRequestBody(req: IncomingMessage): Promise<string> {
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

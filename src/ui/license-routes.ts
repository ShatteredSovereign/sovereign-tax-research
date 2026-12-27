/**
 * Local Web UI handlers for offline license status and activation.
 * Session, Origin, and CSRF checks run in the loopback server before these handlers.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseJsonSafe } from '../core/index.ts';
import {
  activateLicenseKey,
  deactivateLicenseKey,
  getActiveLicenseStatus,
} from '../support/license-store.ts';
import { readRequestBody, sendJson } from './http.ts';

const HTTP_OK = 200;

/** Per-server license route context. */
export interface LicenseRouteContext {
  readonly licensePublicKey: string | null;
  readonly dataDir: string;
}

function licenseKeyOf(raw: string): string {
  if (raw.trim() === '') return '';
  const parsed: unknown = parseJsonSafe(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return '';
  const value = (parsed as Record<string, unknown>)['licenseKey'];
  return typeof value === 'string' ? value : '';
}

/** GET `/api/license`: current PII-free activation status. */
export function handleLicenseGet(res: ServerResponse, ctx: LicenseRouteContext): void {
  sendJson(res, HTTP_OK, getActiveLicenseStatus(ctx.dataDir, ctx.licensePublicKey));
}

/** POST `/api/license`: verify and persist a SOV1 key offline. */
export async function handleLicensePost(
  req: IncomingMessage,
  res: ServerResponse,
  ctx: LicenseRouteContext,
): Promise<void> {
  if (ctx.licensePublicKey === null) {
    sendJson(res, HTTP_OK, { error: 'Ed25519 license public key is not configured.' });
    return;
  }
  try {
    const licenseKey = licenseKeyOf(await readRequestBody(req));
    sendJson(res, HTTP_OK, activateLicenseKey(ctx.dataDir, licenseKey, ctx.licensePublicKey));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'License activation failed.';
    sendJson(res, HTTP_OK, { error: message });
  }
}

/** DELETE `/api/license`: clear the local activation record. */
export function handleLicenseDelete(res: ServerResponse, ctx: LicenseRouteContext): void {
  sendJson(res, HTTP_OK, deactivateLicenseKey(ctx.dataDir));
}

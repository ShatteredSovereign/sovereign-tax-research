/**
 * Loopback-only bind, port, Host, and Origin checks for the local Tax Research UI.
 */
import { fail } from '../core/index.ts';

const MAX_PORT = 65_535;
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost']);

/** Canonical bind address. The UI never binds 0.0.0.0 or a non-loopback interface. */
export const LOOPBACK_BIND = '127.0.0.1';

/** Parse a UI listen port; 0 asks the OS for an ephemeral port. */
export function assertUiPort(raw: number | undefined): number {
  const port = raw ?? 0;
  if (!Number.isSafeInteger(port) || port < 0 || port > MAX_PORT) {
    fail('INVALID_INPUT', 'Invalid --port: expected an integer 0..65535');
  }
  return port;
}

/** Build the loopback URL for a bound port. */
export function loopbackUrl(port: number): string {
  return `http://${LOOPBACK_BIND}:${String(port)}`;
}

function hostName(header: string): string {
  return header.trim().toLowerCase().replace(/:\d+$/, '');
}

/** True when an HTTP Host header names a loopback UI origin. */
export function isLoopbackHostHeader(header: string | undefined): boolean {
  if (header === undefined || header.trim().length === 0) return false;
  return LOOPBACK_HOSTS.has(hostName(header));
}

function originHost(origin: string): string | null {
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:') return null;
    return url.hostname.toLowerCase();
  } catch {
    // intentional-fallback: a malformed Origin is treated as hostile.
    return null;
  }
}

/** True when Origin is absent or names a loopback HTTP origin. */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (origin === undefined || origin.trim().length === 0) return true;
  const host = originHost(origin);
  return host !== null && LOOPBACK_HOSTS.has(host);
}

/** Accept only http://127.0.0.1:<port>/ or http://localhost:<port>/ URLs. */
export function assertLoopbackOpenUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    fail('INVALID_INPUT', 'Refusing to open a non-loopback browser URL');
  }
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) {
    fail('INVALID_INPUT', 'Refusing to open a non-loopback browser URL');
  }
  return raw;
}

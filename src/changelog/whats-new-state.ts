/**
 * Local first-launch What's New state. Refuses vault paths. Never phones home.
 */
import { lstatSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { writeJsonAtomic } from '../core/index.ts';
import { failUsage } from '../core/errors.ts';
import { compareSemver, normalizeVersion } from './parse.ts';
import { assertSafeUserPath } from './safe-path.ts';

const MAX_STATE_BYTES = 4096;

/** Resolve the default local state path. Override with SOVEREIGN_WHATS_NEW_STATE. */
export function resolveWhatsNewStatePath(
  env: Readonly<Record<string, string | undefined>>,
  home: string = homedir(),
): string {
  const override = env['SOVEREIGN_WHATS_NEW_STATE']?.trim();
  if (override !== undefined && override !== '') return override;
  const xdg = env['XDG_CONFIG_HOME']?.trim();
  const base = xdg !== undefined && xdg !== '' ? xdg : join(home, '.config');
  return join(base, 'sovereign-tax-research', 'whats-new.json');
}

function safeStatePath(statePath: unknown): string {
  if (typeof statePath !== 'string') failUsage('State path must be a string.');
  return assertSafeUserPath(statePath, 'State path');
}

function readStateFile(resolved: string): string | null {
  try {
    const stat = lstatSync(resolved);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.size > MAX_STATE_BYTES) return null;
    return readFileSync(resolved, 'utf8');
  } catch {
    // intentional-fallback: missing or unreadable state is treated as unseen.
    return null;
  }
}

function parseLastSeenVersion(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as { lastSeenVersion?: unknown };
    return normalizeVersion(parsed.lastSeenVersion);
  } catch {
    // intentional-fallback: malformed state is treated as unseen.
    return null;
  }
}

/** Read the last seen version. Missing or malformed state returns null. Unsafe paths throw. */
export function readLastSeenVersion(statePath: unknown): string | null {
  const raw = readStateFile(safeStatePath(statePath));
  return raw === null ? null : parseLastSeenVersion(raw);
}

function ensureStateDir(resolved: string): void {
  const dir = dirname(resolved);
  assertSafeUserPath(dir, 'State path');
  mkdirSync(dir, { recursive: true });
  assertSafeUserPath(dir, 'State path');
}

/** Persist version as seen. Throws when the path is unsafe. Returns false on write failure. */
export function markVersionSeen(statePath: unknown, version: unknown): boolean {
  const resolved = safeStatePath(statePath);
  const normalized = normalizeVersion(version);
  if (normalized === null) failUsage('Cannot record an invalid version as seen.');
  try {
    ensureStateDir(resolved);
    writeJsonAtomic(resolved, { lastSeenVersion: normalized });
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === 'CliUsageError') throw err;
    // intentional-fallback: a failed local write leaves the previous state intact.
    return false;
  }
}

/** True on first launch and after an upgrade until the current version is dismissed. */
export function shouldShowWhatsNew(statePath: unknown, currentVersion: unknown): boolean {
  const current = normalizeVersion(currentVersion);
  if (current === null) return false;
  const lastSeen = readLastSeenVersion(statePath);
  if (lastSeen === null) return true;
  return compareSemver(current, lastSeen) > 0;
}

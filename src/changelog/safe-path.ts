/**
 * Fail-closed path checks for changelog and What's New state files.
 * Refuses vault segments, NUL bytes, encoded traversal, and symlink targets.
 * Ancestor OS symlinks such as macOS /var -> /private/var remain allowed.
 */
import { lstatSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { failUsage } from '../core/errors.ts';

const VAULT_SEGMENTS: ReadonlySet<string> = new Set([
  'vault', 'vaults', '.vault', 'sovereign-vault', '.sovereign-vault',
]);
const ENCODED_TRAVERSAL = /%(?:2e){2}|%(?:2f|5c)2e|2e%(?:2f|5c)/i;
const WIN_DRIVE = /^[A-Za-z]:[\\/]/;

/** True when any path segment is a sensitive vault directory name. */
export function isVaultPath(rawPath: string): boolean {
  return splitSegments(rawPath).some((segment) => isVaultSegment(segment));
}

function isVaultSegment(segment: string): boolean {
  const lower = segment.toLowerCase();
  if (VAULT_SEGMENTS.has(lower)) return true;
  return lower.includes('vault');
}

function splitSegments(rawPath: string): string[] {
  return rawPath.split(/[\\/]/).filter((part) => part.length > 0);
}

function decodePath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath);
  } catch {
    // intentional-fallback: malformed percent-encoding is checked on the raw string.
    return rawPath;
  }
}

function hasEncodedTraversal(rawPath: string): boolean {
  if (ENCODED_TRAVERSAL.test(rawPath)) return true;
  const decoded = decodePath(rawPath);
  return decoded !== rawPath && (decoded.includes('..') || ENCODED_TRAVERSAL.test(decoded));
}

function hasDotDotSegment(rawPath: string): boolean {
  return splitSegments(rawPath).includes('..') || splitSegments(decodePath(rawPath)).includes('..');
}

function windowsDriveKey(rawPath: string): string | null {
  if (!WIN_DRIVE.test(rawPath)) return null;
  return rawPath.slice(0, 2).toLowerCase();
}

function preserveNativePath(rawPath: string, resolved: string): string {
  if (process.platform !== 'win32') return resolved;
  if (rawPath.includes('\\') && !resolved.includes('\\')) return resolved.replaceAll('/', '\\');
  return resolved;
}

function refuseUnsafeText(rawPath: string, label: string): void {
  if (rawPath.trim() === '') failUsage(`${label} must not be empty.`);
  if (rawPath.includes('\0')) failUsage(`${label} contains a NUL byte.`);
  if (hasEncodedTraversal(rawPath) || hasDotDotSegment(rawPath)) {
    failUsage(`${label} contains path traversal.`);
  }
}

function existingRealpath(target: string): string | null {
  try {
    return realpathSync(target);
  } catch {
    // intentional-fallback: a missing path is validated from its nearest existing ancestor.
    return null;
  }
}

function nearestExisting(target: string): string {
  let current = target;
  for (;;) {
    if (existingRealpath(current) !== null) return current;
    const parent = dirname(current);
    if (parent === current) return current;
    current = parent;
  }
}

function refuseSymlinkTarget(resolved: string, label: string): void {
  try {
    if (lstatSync(resolved).isSymbolicLink()) failUsage(`${label} refuses symlink paths.`);
  } catch (err) {
    if (err instanceof Error && err.message.includes('symlink')) throw err;
    // intentional-fallback: a missing target is allowed; ancestors are checked separately.
  }
}

function refuseResolvedVault(resolved: string, label: string): void {
  const real = existingRealpath(nearestExisting(resolved)) ?? resolved;
  if (isVaultPath(resolved) || isVaultPath(real)) failUsage(`${label} refuses vault paths.`);
}

function refuseDriveMismatch(rawPath: string, resolved: string, label: string): void {
  const rawDrive = windowsDriveKey(rawPath);
  const resolvedDrive = windowsDriveKey(resolved);
  if (rawDrive !== null && resolvedDrive !== null && rawDrive !== resolvedDrive) {
    failUsage(`${label} drive letter mismatch.`);
  }
}

/**
 * Resolve and validate a user-supplied changelog or state path.
 * Returns the native resolved path. Throws CliUsageError on refusal.
 */
export function assertSafeUserPath(rawPath: string, label: string): string {
  refuseUnsafeText(rawPath, label);
  const resolved = preserveNativePath(rawPath, resolve(rawPath));
  refuseDriveMismatch(rawPath, resolved, label);
  refuseSymlinkTarget(resolved, label);
  refuseResolvedVault(resolved, label);
  if (isVaultPath(rawPath)) failUsage(`${label} refuses vault paths.`);
  return resolved;
}


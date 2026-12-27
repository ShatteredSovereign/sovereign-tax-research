/**
 * Fail-closed path containment for shared entity-profile.json.
 * Refuses traversal, encoded traversal, and vault/secret paths on POSIX and Windows.
 */
import { resolve } from 'node:path';
import { fail } from '../core/errors.ts';

const VAULT_OR_SECRET = /(?:^|[\\/])(?:\.?(?:sovereign-)?)?(?:vaults?|secrets?)(?:[\\/]|$)/i;
const ENCODED_TRAVERSAL = /%(?:2e){2}|%(?:2f|5c)2e|2e%(?:2f|5c)/i;
const WIN_DRIVE = /^[A-Za-z]:[\\/]/;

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

function hasDotDot(rawPath: string): boolean {
  return splitSegments(rawPath).includes('..') || splitSegments(decodePath(rawPath)).includes('..');
}

function hasEncodedTraversal(rawPath: string): boolean {
  if (ENCODED_TRAVERSAL.test(rawPath)) return true;
  const decoded = decodePath(rawPath);
  return decoded !== rawPath && (decoded.includes('..') || ENCODED_TRAVERSAL.test(decoded));
}

/** True when any path segment is a vault or secret directory name. */
export function isVaultOrSecretPath(rawPath: string): boolean {
  return VAULT_OR_SECRET.test(rawPath) || VAULT_OR_SECRET.test(decodePath(rawPath));
}

function refuseUnsafeText(rawPath: string, label: string): void {
  if (rawPath.trim() === '') fail('FS_SECURITY', `${label} must not be empty.`);
  if (rawPath.includes('\0')) fail('FS_SECURITY', `${label} contains a NUL byte.`);
  if (hasEncodedTraversal(rawPath) || hasDotDot(rawPath)) {
    fail('FS_SECURITY', `${label} contains path traversal.`);
  }
  if (isVaultOrSecretPath(rawPath)) fail('FS_SECURITY', `${label} refuses vault or secret paths.`);
}

function refuseDriveMismatch(rawPath: string, resolved: string, label: string): void {
  if (!WIN_DRIVE.test(rawPath)) return;
  const resolvedDrive = WIN_DRIVE.test(resolved) ? resolved.slice(0, 2).toLowerCase() : null;
  if (resolvedDrive !== null && rawPath.slice(0, 2).toLowerCase() !== resolvedDrive) {
    fail('FS_SECURITY', `${label} drive letter mismatch.`);
  }
}

/**
 * Resolve and validate a workspace or entity-profile path string.
 * Returns the native resolved path. Throws TaxResearchError on refusal.
 */
export function assertSafeProfilePath(rawPath: string, label = 'entity-profile path'): string {
  refuseUnsafeText(rawPath, label);
  const resolved = resolve(rawPath);
  refuseDriveMismatch(rawPath, resolved, label);
  if (isVaultOrSecretPath(resolved)) fail('FS_SECURITY', `${label} refuses vault or secret paths.`);
  return resolved;
}

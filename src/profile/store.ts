/**
 * Atomic, bounded, fail-closed read/write of workspace `entity-profile.json`.
 */
import { existsSync, lstatSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  ensureSafeDir,
  fail,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
} from '../core/index.ts';
import { maskEin, maskTin, redactTaxIds } from './mask.ts';
import { assertSafeProfilePath } from './safe-path.ts';
import {
  ENTITY_PROFILE_FILENAME,
  ENTITY_PROFILE_MAX_BYTES,
  ENTITY_PROFILE_SCHEMA,
  type EntityProfile,
  type EntityProfileWriteInput,
  type MaskedEntityProfile,
  type ProfileClient,
} from './types.ts';
import { parseEntityProfile } from './validate.ts';

function existingLstat(target: string): ReturnType<typeof lstatSync> | undefined {
  try {
    return lstatSync(target);
  } catch {
    // intentional-fallback: a missing path is validated from its nearest existing ancestor.
    return undefined;
  }
}

function refuseSymlink(target: string, label: string): void {
  const st = existingLstat(target);
  if (st !== undefined && st.isSymbolicLink()) fail('FS_SECURITY', `${label} refuses symlink paths.`);
}

function refuseFileAsParent(resolved: string, label: string): void {
  let current = dirname(resolved);
  for (;;) {
    const st = existingLstat(current);
    if (st !== undefined && !st.isDirectory()) {
      fail('FS_SECURITY', `${label} refuses a file as a parent directory.`);
    }
    const parent = dirname(current);
    if (parent === current) return;
    current = parent;
  }
}

/** Resolve a profile path and refuse symlink or file-as-parent filesystem layouts. */
export function assertSafeProfileLocation(rawPath: string, label = 'entity-profile path'): string {
  const resolved = assertSafeProfilePath(rawPath, label);
  refuseSymlink(resolved, label);
  refuseFileAsParent(resolved, label);
  return resolved;
}

/** Absolute path of entity-profile.json inside a workspace root. */
export function entityProfilePath(workspaceRoot: string): string {
  const root = assertSafeProfileLocation(workspaceRoot, 'workspace root');
  return assertSafeProfileLocation(join(root, ENTITY_PROFILE_FILENAME), 'entity-profile path');
}

function parseProfileJson(raw: string): EntityProfile {
  try {
    return parseEntityProfile(parseJsonSafe(raw));
  } catch (err) {
    const message = err instanceof Error ? redactTaxIds(err.message) : 'entity-profile.json is invalid.';
    fail('INVALID_INPUT', message);
  }
}

function refuseNonRegular(path: string): void {
  const st = lstatSync(path);
  if (st.isSymbolicLink() || !st.isFile()) {
    fail('FS_SECURITY', 'entity-profile.json must be a regular file.');
  }
}

/** Loads the shared entity profile, or null when the file is absent. */
export function loadEntityProfile(workspaceRoot: string): EntityProfile | null {
  const path = entityProfilePath(workspaceRoot);
  if (!existsSync(path)) return null;
  refuseNonRegular(path);
  return parseProfileJson(readBoundedUtf8(path, ENTITY_PROFILE_MAX_BYTES));
}

function pickString(next: string | undefined, fallback: string): string {
  return next !== undefined ? next : fallback;
}

function mergeClients(
  existing: readonly ProfileClient[],
  next: readonly ProfileClient[] | undefined,
): readonly ProfileClient[] {
  return next ?? existing;
}

function mergeProfile(existing: EntityProfile | null, input: EntityProfileWriteInput): unknown {
  const base = existing ?? emptyProfile();
  return {
    ...base.extras,
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: pickString(input.legalName, base.legalName),
    dba: pickString(input.dba, base.dba),
    ein: pickString(input.ein, base.ein),
    tin: pickString(input.tin, base.tin),
    entityType: pickString(input.entityType, base.entityType),
    fiscalYearEnd: pickString(input.fiscalYearEnd, base.fiscalYearEnd),
    accountingBasis: pickString(input.accountingBasis, base.accountingBasis),
    state: pickString(input.state, base.state),
    parish: pickString(input.parish, base.parish),
    address: pickString(input.address, base.address),
    industry: pickString(input.industry, base.industry),
    updatedAt: new Date().toISOString(),
    clients: mergeClients(base.clients, input.clients),
    activeClientId: pickString(input.activeClientId, base.activeClientId),
  };
}

function emptyProfile(): EntityProfile {
  return {
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: '',
    dba: '',
    ein: '',
    tin: '',
    entityType: 'llc',
    fiscalYearEnd: '12-31',
    accountingBasis: 'cash',
    state: '',
    parish: '',
    address: '',
    industry: '',
    updatedAt: new Date().toISOString(),
    clients: [],
    activeClientId: '',
    extras: {},
  };
}

function serializeProfile(profile: EntityProfile): Record<string, unknown> {
  return {
    ...profile.extras,
    schemaVersion: profile.schemaVersion,
    legalName: profile.legalName,
    dba: profile.dba,
    ein: profile.ein,
    tin: profile.tin,
    entityType: profile.entityType,
    fiscalYearEnd: profile.fiscalYearEnd,
    accountingBasis: profile.accountingBasis,
    state: profile.state,
    parish: profile.parish,
    address: profile.address,
    industry: profile.industry,
    updatedAt: profile.updatedAt,
    clients: profile.clients,
    activeClientId: profile.activeClientId,
  };
}

/** Atomically writes a validated entity profile to the workspace root. */
export function saveEntityProfile(workspaceRoot: string, input: EntityProfileWriteInput): EntityProfile {
  const root = ensureSafeDir(assertSafeProfilePath(workspaceRoot, 'workspace root'));
  const existing = loadEntityProfile(root);
  const validated = parseEntityProfile(mergeProfile(existing, input));
  writeJsonAtomic(entityProfilePath(root), serializeProfile(validated));
  return validated;
}

/** Masked profile view for CLI, logs, exports, and UI. */
export function maskEntityProfile(profile: EntityProfile): MaskedEntityProfile {
  return {
    schemaVersion: profile.schemaVersion,
    legalName: profile.legalName,
    dba: profile.dba,
    maskedEin: profile.ein.length === 0 ? '' : maskEin(profile.ein),
    maskedTin: profile.tin.length === 0 ? '' : maskTin(profile.tin),
    entityType: profile.entityType,
    fiscalYearEnd: profile.fiscalYearEnd,
    accountingBasis: profile.accountingBasis,
    state: profile.state,
    parish: profile.parish,
    address: profile.address,
    industry: profile.industry,
    updatedAt: profile.updatedAt,
    clients: profile.clients.map((c) => ({
      clientId: c.clientId,
      displayName: c.displayName,
      maskedTin: c.tin.length === 0 ? '' : maskTin(c.tin),
    })),
    activeClientId: profile.activeClientId,
  };
}

/** Resolve the active clientId, falling back to the first listed client. */
export function resolveActiveClientId(profile: EntityProfile | null, requested?: string): string {
  if (requested !== undefined && requested.trim().length > 0) return requested.trim();
  if (profile === null) return '';
  if (profile.activeClientId.length > 0) return profile.activeClientId;
  return profile.clients[0]?.clientId ?? '';
}

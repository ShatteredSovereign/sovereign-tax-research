/**
 * Atomic, bounded, fail-closed read/write of workspace `entity-profile.json`.
 * Writers read-modify-write the raw document so sibling module keys stay intact.
 */
import { existsSync, lstatSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  ensureSafeDir,
  fail,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
} from '../core/index.ts';
import { maskAccountNumber, maskEin, redactTaxIds } from './mask.ts';
import { asRecord, rejectDangerousKeys } from './read.ts';
import { assertSafeProfilePath } from './safe-path.ts';
import { normalizeEin } from './shape.ts';
import {
  ENTITY_PROFILE_FILENAME,
  ENTITY_PROFILE_MAX_BYTES,
  ENTITY_PROFILE_SCHEMA,
  type EntityProfile,
  type EntityProfileWriteInput,
  type MaskedEntityProfile,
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

function parentIsNonDirectory(current: string): boolean {
  const st = existingLstat(current);
  if (st === undefined || st.isDirectory()) return false;
  if (!st.isSymbolicLink()) return true;
  try {
    return !statSync(current).isDirectory();
  } catch {
    // intentional-fallback: a broken ancestor symlink cannot be a usable parent directory.
    return true;
  }
}

function refuseFileAsParent(resolved: string, label: string): void {
  let current = dirname(resolved);
  for (;;) {
    if (parentIsNonDirectory(current)) {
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

function readRawDocument(path: string): Record<string, unknown> {
  const parsed = parseJsonSafe(readBoundedUtf8(path, ENTITY_PROFILE_MAX_BYTES));
  rejectDangerousKeys(parsed);
  return asRecord(parsed, 'entity-profile.json');
}

/** Loads the shared entity profile, or null when the file is absent. */
export function loadEntityProfile(workspaceRoot: string): EntityProfile | null {
  const path = entityProfilePath(workspaceRoot);
  if (!existsSync(path)) return null;
  refuseNonRegular(path);
  return parseProfileJson(readBoundedUtf8(path, ENTITY_PROFILE_MAX_BYTES));
}

function assignText(doc: Record<string, unknown>, key: string, value: string | undefined): boolean {
  if (value === undefined) return false;
  doc[key] = value;
  return true;
}

function assignEin(doc: Record<string, unknown>, input: EntityProfileWriteInput): boolean {
  const raw = input.ein ?? input.tin;
  if (raw === undefined) return false;
  const normalized = normalizeEin(raw.trim());
  doc['ein'] = normalized;
  if ('tin' in doc) doc['tin'] = normalized;
  return true;
}

function assignMethod(doc: Record<string, unknown>, input: EntityProfileWriteInput): boolean {
  const raw = input.accountingMethod ?? input.accountingBasis;
  if (raw === undefined) return false;
  doc['accountingMethod'] = raw;
  if ('accountingBasis' in doc) doc['accountingBasis'] = raw;
  return true;
}

function assignDba(doc: Record<string, unknown>, input: EntityProfileWriteInput): boolean {
  const raw = input.dbaName ?? input.dba;
  if (raw === undefined) return false;
  doc['dbaName'] = raw;
  if ('dba' in doc) doc['dba'] = raw;
  return true;
}

function applyWriteInput(
  raw: Record<string, unknown>,
  input: EntityProfileWriteInput,
  creating: boolean,
): Record<string, unknown> {
  const doc: Record<string, unknown> = { ...raw, schemaVersion: ENTITY_PROFILE_SCHEMA };
  const changed = [
    assignText(doc, 'legalName', input.legalName),
    assignDba(doc, input),
    assignText(doc, 'companyId', input.companyId),
    assignText(doc, 'clientId', input.clientId),
    assignEin(doc, input),
    assignText(doc, 'entityType', input.entityType),
    assignText(doc, 'fiscalYearEnd', input.fiscalYearEnd),
    assignMethod(doc, input),
    assignText(doc, 'state', input.state),
    assignText(doc, 'parish', input.parish),
    assignText(doc, 'industry', input.industry),
    assignText(doc, 'activeClientId', input.activeClientId),
    input.taxYear !== undefined ? ((doc['taxYear'] = input.taxYear), true) : false,
    input.address !== undefined ? ((doc['address'] = input.address), true) : false,
    input.clients !== undefined ? ((doc['clients'] = input.clients), true) : false,
    input.stateRegistrations !== undefined ? ((doc['stateRegistrations'] = input.stateRegistrations), true) : false,
  ].some(Boolean);
  if (creating || changed) doc['updatedAt'] = new Date().toISOString();
  return doc;
}

/** Atomically writes a validated entity profile to the workspace root. */
export function saveEntityProfile(workspaceRoot: string, input: EntityProfileWriteInput): EntityProfile {
  const root = ensureSafeDir(assertSafeProfilePath(workspaceRoot, 'workspace root'));
  const path = entityProfilePath(root);
  const existing = existsSync(path) ? readRawDocument(path) : null;
  if (existing !== null) refuseNonRegular(path);
  const merged = applyWriteInput(existing ?? {}, input, existing === null);
  const validated = parseEntityProfile(merged);
  writeJsonAtomic(path, merged);
  return validated;
}

/** Masked profile view for CLI, logs, exports, and UI. */
export function maskEntityProfile(profile: EntityProfile): MaskedEntityProfile {
  return {
    schemaVersion: profile.schemaVersion,
    legalName: profile.legalName,
    dbaName: profile.dbaName,
    dba: profile.dba,
    companyId: profile.companyId,
    clientId: profile.clientId,
    maskedEin: profile.ein.length === 0 ? '' : maskEin(profile.ein),
    maskedTin: profile.tin.length === 0 ? '' : maskEin(profile.tin),
    entityType: profile.entityType,
    fiscalYearEnd: profile.fiscalYearEnd,
    accountingMethod: profile.accountingMethod,
    accountingBasis: profile.accountingBasis,
    state: profile.state,
    taxYear: profile.taxYear,
    address: profile.address,
    addressText: profile.addressText,
    stateRegistrations: profile.stateRegistrations.map((row) => ({
      state: row.state,
      accountType: row.accountType,
      maskedAccountNumber: row.accountNumber.length === 0 ? '' : maskAccountNumber(row.accountNumber),
      effectiveDate: row.effectiveDate,
    })),
    parish: profile.parish,
    industry: profile.industry,
    updatedAt: profile.updatedAt,
    clients: profile.clients.map((c) => ({
      clientId: c.clientId,
      displayName: c.displayName,
      maskedTin: c.tin.length === 0 ? '' : maskEin(c.tin),
    })),
    activeClientId: profile.activeClientId,
  };
}

/** Resolve the active clientId, falling back to profile.clientId or the first client. */
export function resolveActiveClientId(profile: EntityProfile | null, requested?: string): string {
  if (requested !== undefined && requested.trim().length > 0) return requested.trim();
  if (profile === null) return '';
  if (profile.activeClientId.length > 0) return profile.activeClientId;
  if (profile.clients[0] !== undefined) return profile.clients[0].clientId;
  return profile.clientId;
}

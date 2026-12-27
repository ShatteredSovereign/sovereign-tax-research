/**
 * Fail-closed validation for sovereign.entity-profile.v1 documents.
 */
import { assertSafeId, fail } from '../core/index.ts';
import { maskEin, maskTin } from './mask.ts';
import {
  ENTITY_PROFILE_SCHEMA,
  type AccountingBasis,
  type EntityProfile,
  type EntityType,
  type ProfileClient,
} from './types.ts';

const UNSAFE_TEXT = /[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u;
const EIN_DIGITS = /^\d{9}$/;
const TIN_DIGITS = /^\d{9}$/;
const FISCAL_MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const STATE_CODE = /^[A-Z]{2}$/;
const MAX_NAME = 120;
const MAX_SHORT = 80;
const MAX_ADDRESS = 240;
const MAX_UPDATED_AT = 40;
const MAX_CLIENTS = 200;
const MAX_CLIENT_ID = 64;
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);
const KNOWN_KEYS: ReadonlySet<string> = new Set([
  'schemaVersion', 'legalName', 'dba', 'ein', 'tin', 'entityType', 'fiscalYearEnd',
  'accountingBasis', 'state', 'parish', 'address', 'industry', 'updatedAt',
  'clients', 'activeClientId',
]);
const ENTITY_TYPES: ReadonlySet<string> = new Set<EntityType>([
  'sole_proprietorship', 'partnership', 'llc', 'corporation', 's_corporation', 'nonprofit',
]);
const BASES: ReadonlySet<string> = new Set<AccountingBasis>(['cash', 'accrual']);

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail('INVALID_INPUT', `${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function rejectDangerousKeys(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) rejectDangerousKeys(item);
    return;
  }
  if (typeof value !== 'object' || value === null) return;
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) fail('INVALID_INPUT', 'entity-profile.json contains a reserved key.');
    rejectDangerousKeys((value as Record<string, unknown>)[key]);
  }
}

function missingString(key: string, required: boolean): string {
  if (required) fail('INVALID_INPUT', `entity-profile.json missing ${key}.`);
  return '';
}

function assertSafeText(value: string, key: string, max: number, required: boolean): string {
  if (required && value.length === 0) fail('INVALID_INPUT', `entity-profile.json ${key} is required.`);
  if (value.length > max || UNSAFE_TEXT.test(value)) {
    fail('INVALID_INPUT', `entity-profile.json ${key} is invalid.`);
  }
  return value;
}

function readString(rec: Record<string, unknown>, key: string, max: number, required: boolean): string {
  const raw = rec[key];
  if (raw === undefined || raw === null) return missingString(key, required);
  if (typeof raw !== 'string') fail('INVALID_INPUT', `entity-profile.json ${key} must be a string.`);
  return assertSafeText(raw.trim(), key, max, required);
}

function parseEin(raw: string): string {
  if (raw.length === 0) return '';
  const digits = raw.replaceAll('-', '');
  if (!EIN_DIGITS.test(digits)) fail('INVALID_INPUT', `entity-profile.json ein must be 9 digits (${maskEin(raw)}).`);
  return digits;
}

function parseTin(raw: string): string {
  if (raw.length === 0) return '';
  const digits = raw.replaceAll('-', '');
  if (!TIN_DIGITS.test(digits)) fail('INVALID_INPUT', `entity-profile.json tin must be 9 digits (${maskTin(raw)}).`);
  return digits;
}

function parseEntityType(raw: string): EntityType {
  if (!ENTITY_TYPES.has(raw)) fail('INVALID_INPUT', 'entity-profile.json entityType is invalid.');
  return raw as EntityType;
}

function parseBasis(raw: string): AccountingBasis {
  if (!BASES.has(raw)) fail('INVALID_INPUT', 'entity-profile.json accountingBasis must be cash or accrual.');
  return raw as AccountingBasis;
}

function parseState(raw: string): string {
  if (raw.length === 0) return '';
  const code = raw.toUpperCase();
  if (!STATE_CODE.test(code)) fail('INVALID_INPUT', 'entity-profile.json state must be a 2-letter code.');
  return code;
}

function parseFiscalYearEnd(raw: string): string {
  if (raw.length === 0) return '12-31';
  if (!FISCAL_MD.test(raw)) fail('INVALID_INPUT', 'entity-profile.json fiscalYearEnd must be MM-DD.');
  return raw;
}

function parseUpdatedAt(raw: string): string {
  if (raw.length === 0) return new Date().toISOString();
  if (raw.length > MAX_UPDATED_AT || !ISO_TS.test(raw)) {
    fail('INVALID_INPUT', 'entity-profile.json updatedAt must be an ISO-8601 UTC timestamp.');
  }
  return raw;
}

function parseClient(raw: unknown): ProfileClient {
  const rec = asRecord(raw, 'entity-profile client');
  return {
    clientId: assertSafeId(readString(rec, 'clientId', MAX_CLIENT_ID, true), 'clientId'),
    displayName: readString(rec, 'displayName', MAX_NAME, true),
    tin: parseTin(readString(rec, 'tin', 11, false)),
  };
}

function parseClients(raw: unknown): ProfileClient[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) fail('INVALID_INPUT', 'entity-profile.json clients must be an array.');
  if (raw.length > MAX_CLIENTS) fail('INVALID_INPUT', 'entity-profile.json clients exceeds the maximum count.');
  const clients = raw.map(parseClient);
  const ids = new Set(clients.map((c) => c.clientId));
  if (ids.size !== clients.length) fail('INVALID_INPUT', 'entity-profile.json clients contain duplicate clientId values.');
  return clients;
}

function parseActiveClientId(raw: string, clients: readonly ProfileClient[]): string {
  if (raw.length === 0) return clients[0]?.clientId ?? '';
  const id = assertSafeId(raw, 'activeClientId');
  if (clients.length > 0 && !clients.some((c) => c.clientId === id)) {
    fail('INVALID_INPUT', 'entity-profile.json activeClientId is not in clients.');
  }
  return id;
}

function collectExtras(rec: Record<string, unknown>): Record<string, unknown> {
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rec)) {
    if (!KNOWN_KEYS.has(key)) extras[key] = value;
  }
  return extras;
}

/** Validates an unknown JSON value as a sovereign.entity-profile.v1 document. */
export function parseEntityProfile(value: unknown): EntityProfile {
  rejectDangerousKeys(value);
  const rec = asRecord(value, 'entity-profile.json');
  if (rec['schemaVersion'] !== ENTITY_PROFILE_SCHEMA) {
    fail('INVALID_INPUT', 'entity-profile.json schemaVersion must be sovereign.entity-profile.v1.');
  }
  const clients = parseClients(rec['clients']);
  return {
    schemaVersion: ENTITY_PROFILE_SCHEMA,
    legalName: readString(rec, 'legalName', MAX_NAME, true),
    dba: readString(rec, 'dba', MAX_NAME, false),
    ein: parseEin(readString(rec, 'ein', 11, false)),
    tin: parseTin(readString(rec, 'tin', 11, false)),
    entityType: parseEntityType(readString(rec, 'entityType', MAX_SHORT, true)),
    fiscalYearEnd: parseFiscalYearEnd(readString(rec, 'fiscalYearEnd', 5, false)),
    accountingBasis: parseBasis(readString(rec, 'accountingBasis', MAX_SHORT, true)),
    state: parseState(readString(rec, 'state', 2, false)),
    parish: readString(rec, 'parish', MAX_SHORT, false),
    address: readString(rec, 'address', MAX_ADDRESS, false),
    industry: readString(rec, 'industry', MAX_SHORT, false),
    updatedAt: parseUpdatedAt(readString(rec, 'updatedAt', MAX_UPDATED_AT, false)),
    clients,
    activeClientId: parseActiveClientId(readString(rec, 'activeClientId', MAX_CLIENT_ID, false), clients),
    extras: collectExtras(rec),
  };
}

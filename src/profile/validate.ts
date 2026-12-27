/**
 * Fail-closed validation for sovereign.entity-profile.v1 documents.
 * Unknown keys are preserved. Alias conflicts and invalid identifiers fail closed.
 */
import { assertSafeId, fail } from '../core/index.ts';
import { asRecord, readAliasedString, readSchemaVersion, readString, rejectDangerousKeys } from './read.ts';
import {
  normalizeEntityType,
  parseAccountingMethod,
  parseAddress,
  parseFiscalYearEnd,
  parseState,
  parseStateRegistrations,
  parseTaxYear,
  parseUpdatedAt,
  readEin,
} from './shape.ts';
import {
  type EntityProfile,
  type ProfileClient,
} from './types.ts';

const MAX_NAME = 200;
const MAX_SHORT = 80;
const MAX_CLIENTS = 200;
const MAX_CLIENT_ID = 64;
const MAX_UPDATED_AT = 40;
const KNOWN_KEYS: ReadonlySet<string> = new Set([
  'schema', 'schemaVersion', 'legalName', 'entityName', 'dbaName', 'dba',
  'companyId', 'clientId', 'ein', 'tin', 'entityType', 'fiscalYearEnd',
  'fiscalYearStart', 'accountingMethod', 'accountingBasis', 'state', 'filingState',
  'taxYear', 'address', 'stateRegistrations', 'stateTaxIds', 'payrollAccountIds',
  'parish', 'industry', 'updatedAt', 'clients', 'activeClientId',
]);

function parseClient(raw: unknown): ProfileClient {
  const rec = asRecord(raw, 'entity-profile client');
  return {
    clientId: assertSafeId(readString(rec, 'clientId', MAX_CLIENT_ID, true), 'clientId'),
    displayName: readString(rec, 'displayName', MAX_NAME, true),
    tin: readString(rec, 'tin', 11, false),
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

function parseActiveClientId(raw: string, clients: readonly ProfileClient[], clientId: string): string {
  if (raw.length === 0) return clients[0]?.clientId ?? clientId;
  const id = assertSafeId(raw, 'activeClientId');
  if (clients.length > 0 && !clients.some((c) => c.clientId === id)) {
    fail('INVALID_INPUT', 'entity-profile.json activeClientId is not in clients.');
  }
  return id;
}

function collectExtras(rec: Record<string, unknown>): Record<string, unknown> {
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rec)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      fail('INVALID_INPUT', 'entity-profile.json contains a reserved key.');
    }
    if (!KNOWN_KEYS.has(key)) extras[key] = value;
  }
  return extras;
}

function readBooks(rec: Record<string, unknown>): Pick<EntityProfile, 'fiscalYearEnd' | 'fiscalYearStart' | 'accountingMethod' | 'accountingBasis' | 'state' | 'taxYear'> {
  const method = parseAccountingMethod(readAliasedString(rec, {
    primary: 'accountingMethod', alias: 'accountingBasis', max: MAX_SHORT, required: false,
  }));
  return {
    fiscalYearEnd: parseFiscalYearEnd(readString(rec, 'fiscalYearEnd', 10, false)),
    fiscalYearStart: readString(rec, 'fiscalYearStart', 10, false),
    accountingMethod: method,
    accountingBasis: method,
    state: parseState(readAliasedString(rec, { primary: 'state', alias: 'filingState', max: 2, required: false })),
    taxYear: parseTaxYear(rec['taxYear']),
  };
}

/** Validates an unknown JSON value as a sovereign.entity-profile.v1 document. */
export function parseEntityProfile(value: unknown): EntityProfile {
  rejectDangerousKeys(value);
  const rec = asRecord(value, 'entity-profile.json');
  const clients = parseClients(rec['clients']);
  const clientId = readString(rec, 'clientId', MAX_CLIENT_ID, false);
  const dbaName = readAliasedString(rec, { primary: 'dbaName', alias: 'dba', max: MAX_NAME, required: false });
  const ein = readEin(rec);
  const entityTypeRaw = readString(rec, 'entityType', MAX_SHORT, false);
  const parsedAddress = parseAddress(rec['address']);
  return {
    schemaVersion: readSchemaVersion(rec),
    legalName: readAliasedString(rec, { primary: 'legalName', alias: 'entityName', max: MAX_NAME, required: true }),
    dbaName,
    dba: dbaName,
    companyId: readString(rec, 'companyId', MAX_CLIENT_ID, false),
    clientId,
    ein,
    tin: ein,
    entityType: normalizeEntityType(entityTypeRaw),
    entityTypeRaw,
    ...readBooks(rec),
    address: parsedAddress.address,
    addressText: parsedAddress.addressText,
    stateRegistrations: parseStateRegistrations(rec),
    parish: readString(rec, 'parish', MAX_SHORT, false),
    industry: readString(rec, 'industry', MAX_SHORT, false),
    updatedAt: parseUpdatedAt(readString(rec, 'updatedAt', MAX_UPDATED_AT, false)),
    clients,
    activeClientId: parseActiveClientId(readString(rec, 'activeClientId', MAX_CLIENT_ID, false), clients, clientId),
    extras: collectExtras(rec),
  };
}

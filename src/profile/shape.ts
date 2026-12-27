/**
 * Canonical field parsers for sovereign.entity-profile.v1 documents.
 */
import { fail } from '../core/index.ts';
import { maskEin } from './mask.ts';
import { asRecord, readAliasedString, readString } from './read.ts';
import type {
  AccountingMethod,
  EntityType,
  ProfileAddress,
  StateRegistration,
} from './types.ts';

const EIN_DASHED = /^\d{2}-\d{7}$/;
const EIN_DIGITS = /^\d{9}$/;
const FISCAL_MD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const FISCAL_YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const STATE_CODE = /^[A-Z]{2}$/;
const MAX_SHORT = 80;
const MAX_ADDRESS = 240;
const MAX_UPDATED_AT = 40;
const MAX_REGS = 51;
const MIN_TAX_YEAR = 1900;
const MAX_TAX_YEAR = 2100;
const CANONICAL_TYPES: ReadonlySet<string> = new Set([
  'sole_prop', 'smllc', 'partnership', 's_corp', 'c_corp', 'llc_multi',
  'nonprofit', 'trust', 'individual', 'estate',
]);
const TYPE_ALIASES: ReadonlyMap<string, EntityType> = new Map([
  ['llc', 'smllc'], ['llc_single', 'smllc'], ['single_member_llc', 'smllc'],
  ['single_member', 'smllc'], ['disregarded_entity', 'smllc'],
  ['multi_member_llc', 'llc_multi'], ['llc_partnership', 'llc_multi'],
  ['scorp', 's_corp'], ['s_corporation', 's_corp'],
  ['ccorp', 'c_corp'], ['c_corporation', 'c_corp'], ['corporation', 'c_corp'],
  ['sole_proprietor', 'sole_prop'], ['sole_proprietorship', 'sole_prop'],
]);
const METHODS: ReadonlySet<string> = new Set<AccountingMethod>(['cash', 'accrual', 'hybrid']);

/** Normalize an entityType spelling to the canonical enum. */
export function normalizeEntityType(raw: string): EntityType {
  if (raw.length === 0) return '';
  const key = raw.trim().toLowerCase().replaceAll(/[-\s]+/g, '_');
  if (CANONICAL_TYPES.has(key)) return key as EntityType;
  const aliased = TYPE_ALIASES.get(key);
  if (aliased !== undefined) return aliased;
  fail('INVALID_INPUT', `entity-profile.json entityType is invalid (${raw}).`);
}

/** Normalize EIN/TIN text to `XX-XXXXXXX`. Empty input stays omitted. */
export function normalizeEin(raw: string): string {
  if (raw.length === 0) return '';
  if (!EIN_DASHED.test(raw) && !EIN_DIGITS.test(raw)) {
    fail('INVALID_INPUT', `entity-profile.json ein must be 9 digits (${maskEin(raw)}).`);
  }
  const digits = raw.replaceAll('-', '');
  return `${digits.slice(0, 2)}-${digits.slice(2)}`;
}

/** Read ein, accepting tin as a read alias. */
export function readEin(value: unknown): string {
  const ein = readString(value, 'ein', 11, false);
  const tin = readString(value, 'tin', 11, false);
  const left = normalizeEin(ein);
  const right = normalizeEin(tin);
  if (left.length > 0 && right.length > 0 && left !== right) {
    fail('INVALID_INPUT', 'entity-profile.json ein and tin must match.');
  }
  return left.length > 0 ? left : right;
}

function emptyAddress(): ProfileAddress {
  return { line1: '', line2: '', city: '', state: '', postalCode: '', country: '' };
}

function readAddressObject(raw: Record<string, unknown>): ProfileAddress {
  return {
    line1: readAliasedString(raw, { primary: 'line1', alias: 'street', max: MAX_ADDRESS, required: false }),
    line2: readString(raw, 'line2', MAX_ADDRESS, false),
    city: readString(raw, 'city', MAX_SHORT, false),
    state: parseState(readString(raw, 'state', 2, false)),
    postalCode: readAliasedString(raw, { primary: 'postalCode', alias: 'zip', max: 16, required: false }),
    country: readString(raw, 'country', MAX_SHORT, false),
  };
}

/** Parse a canonical address object or a string fallback exposed as line1. */
export function parseAddress(raw: unknown): { address: ProfileAddress; addressText: string } {
  if (raw === undefined || raw === null || raw === '') return { address: emptyAddress(), addressText: '' };
  if (typeof raw === 'string') {
    const line1 = raw.trim();
    if (line1.length > MAX_ADDRESS) fail('INVALID_INPUT', 'entity-profile.json address is invalid.');
    return { address: { ...emptyAddress(), line1 }, addressText: line1 };
  }
  const address = readAddressObject(asRecord(raw, 'entity-profile.json address'));
  return { address, addressText: address.line1 };
}

/** Uppercase a 2-letter state code when present. */
export function parseState(raw: string): string {
  if (raw.length === 0) return '';
  const code = raw.toUpperCase();
  if (!STATE_CODE.test(code)) fail('INVALID_INPUT', 'entity-profile.json state must be a 2-letter code.');
  return code;
}

/** Parse fiscalYearEnd as MM-DD, accepting YYYY-MM-DD and defaulting to 12-31. */
export function parseFiscalYearEnd(raw: string): string {
  if (raw.length === 0) return '12-31';
  if (FISCAL_MD.test(raw)) return raw;
  if (FISCAL_YMD.test(raw)) return raw.slice(5);
  fail('INVALID_INPUT', 'entity-profile.json fiscalYearEnd must be MM-DD.');
}

/** Parse accountingMethod, defaulting to accrual. */
export function parseAccountingMethod(raw: string): AccountingMethod {
  if (raw.length === 0) return 'accrual';
  if (!METHODS.has(raw)) fail('INVALID_INPUT', 'entity-profile.json accountingMethod must be cash, accrual, or hybrid.');
  return raw as AccountingMethod;
}

/** Parse optional taxYear in 1900..2100. */
export function parseTaxYear(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < MIN_TAX_YEAR || raw > MAX_TAX_YEAR) {
    fail('INVALID_INPUT', 'entity-profile.json taxYear must be an integer from 1900 to 2100.');
  }
  return raw;
}

/** Parse optional updatedAt, defaulting to now when omitted. */
export function parseUpdatedAt(raw: string): string {
  if (raw.length === 0) return new Date().toISOString();
  if (raw.length > MAX_UPDATED_AT || !ISO_TS.test(raw)) {
    fail('INVALID_INPUT', 'entity-profile.json updatedAt must be an ISO-8601 UTC timestamp.');
  }
  return raw;
}

function parseRegistration(raw: unknown, index: number): StateRegistration {
  const rec = asRecord(raw, `entity-profile.json stateRegistrations[${index}]`);
  return {
    state: parseState(readString(rec, 'state', 2, true)),
    accountType: readString(rec, 'accountType', MAX_SHORT, false),
    accountNumber: readAliasedString(rec, { primary: 'accountNumber', alias: 'registrationId', max: MAX_SHORT, required: false }),
    effectiveDate: readString(rec, 'effectiveDate', 10, false),
  };
}

function requireMapAccount(accountNumber: unknown, accountType: string): string {
  if (typeof accountNumber !== 'string') {
    fail('INVALID_INPUT', `entity-profile.json ${accountType} values must be strings.`);
  }
  return accountNumber;
}

function mapRegistrations(raw: unknown, accountType: string): StateRegistration[] {
  if (raw === undefined || raw === null) return [];
  const rec = asRecord(raw, `entity-profile.json ${accountType}`);
  return Object.entries(rec).map(([state, accountNumber]) => ({
    state: parseState(state),
    accountType,
    accountNumber: requireMapAccount(accountNumber, accountType),
    effectiveDate: '',
  }));
}

/** Parse stateRegistrations plus stateTaxIds/payrollAccountIds aliases. */
export function parseStateRegistrations(value: unknown): StateRegistration[] {
  const rec = asRecord(value, 'entity-profile.json');
  const listed = rec['stateRegistrations'];
  const rows = listed === undefined || listed === null
    ? []
    : readRegistrationArray(listed);
  return [
    ...rows,
    ...mapRegistrations(rec['stateTaxIds'], 'stateTaxIds'),
    ...mapRegistrations(rec['payrollAccountIds'], 'payrollAccountIds'),
  ];
}

function readRegistrationArray(listed: unknown): StateRegistration[] {
  if (!Array.isArray(listed)) fail('INVALID_INPUT', 'entity-profile.json stateRegistrations must be an array.');
  if (listed.length > MAX_REGS) fail('INVALID_INPUT', 'entity-profile.json stateRegistrations exceeds the maximum count.');
  return listed.map(parseRegistration);
}

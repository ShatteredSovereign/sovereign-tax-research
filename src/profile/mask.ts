/**
 * Last-4 EIN/TIN and state-account masking for logs, CLI output, exports, and UI.
 * Raw taxpayer identifiers never leave this module in user-facing text.
 */

const EIN_DASHED = /\b\d{2}-\d{7}\b/g;
const SSN_DASHED = /\b\d{3}-\d{2}-\d{4}\b/g;
const LABELED_NINE = /\b(EIN|TIN|SSN|ein|tin|ssn)\b([^0-9]{0,12})(\d{9})\b/g;
const JSON_TAX_FIELD = /"(ein|tin|ssn|EIN|TIN|SSN)"\s*:\s*"([^"]*)"/g;
const JSON_ACCOUNT_FIELD = /"(accountNumber|registrationId)"\s*:\s*"([^"]*)"/g;
const TAX_KEYS: ReadonlySet<string> = new Set(['ein', 'tin', 'ssn']);
const ACCOUNT_KEYS: ReadonlySet<string> = new Set(['accountNumber', 'registrationId']);
const ACCOUNT_MAPS: ReadonlySet<string> = new Set(['stateTaxIds', 'payrollAccountIds']);

function lastFour(raw: string): string {
  const digits = raw.replaceAll(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
}

/** Mask an EIN or TIN to `**-***1234`. Never returns the raw identifier. */
export function maskEin(raw: string): string {
  const tail = lastFour(raw);
  return tail.length === 0 ? '**-*******' : `**-***${tail}`;
}

/** Mask a TIN/SSN with the same last-4 EIN form required by the suite contract. */
export function maskTin(raw: string): string {
  const tail = lastFour(raw);
  return tail.length === 0 ? '**-*******' : `**-***${tail}`;
}

/** Mask a state account number to `****1234`. Never returns the raw identifier. */
export function maskAccountNumber(raw: string): string {
  const tail = lastFour(raw);
  return tail.length === 0 ? '****' : `****${tail}`;
}

function maskLabeledNine(_m: string, label: string, sep: string, digits: string): string {
  return `${label}${sep}${maskEin(digits)}`;
}

function maskJsonTaxField(_m: string, key: string, value: string): string {
  return `"${key}":"${maskEin(value)}"`;
}

function maskJsonAccountField(_m: string, key: string, value: string): string {
  return `"${key}":"${maskAccountNumber(value)}"`;
}

function isBlockedKey(key: string): boolean {
  return key === '__proto__' || key === 'constructor' || key === 'prototype';
}

function maskMapEntry(item: unknown): unknown {
  return typeof item === 'string' ? maskAccountNumber(item) : maskProfileTree(item);
}

function maskMapValues(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (!isBlockedKey(key)) out[key] = maskMapEntry(item);
  }
  return out;
}

/** Recursively mask EIN/TIN and state-account fields in JSON-like trees. */
export function maskProfileTree(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(maskProfileTree);
  if (typeof value !== 'object' || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (isBlockedKey(key)) continue;
    out[key] = maskTreeEntry(key, item);
  }
  return out;
}

function maskTreeEntry(key: string, item: unknown): unknown {
  const lower = key.toLowerCase();
  if (TAX_KEYS.has(lower) && typeof item === 'string') return item.length === 0 ? '' : maskEin(item);
  if (ACCOUNT_KEYS.has(key) && typeof item === 'string') return item.length === 0 ? '' : maskAccountNumber(item);
  if (ACCOUNT_MAPS.has(key)) return maskMapValues(item);
  return maskProfileTree(item);
}

/** Redact EIN/TIN/SSN and state-account patterns in free text, JSON, logs, and errors. */
export function redactTaxIds(raw: string): string {
  return raw
    .replace(JSON_TAX_FIELD, maskJsonTaxField)
    .replace(JSON_ACCOUNT_FIELD, maskJsonAccountField)
    .replace(EIN_DASHED, (match) => maskEin(match))
    .replace(SSN_DASHED, (match) => maskEin(match))
    .replace(LABELED_NINE, maskLabeledNine);
}

/** True when text still contains a raw formatted EIN or SSN. */
export function containsRawTaxId(raw: string): boolean {
  return /\b\d{2}-\d{7}\b/.test(raw) || /\b\d{3}-\d{2}-\d{4}\b/.test(raw);
}

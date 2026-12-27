/**
 * Last-4 EIN/TIN masking for logs, CLI output, exports, and UI displays.
 * Raw taxpayer identifiers never leave this module in user-facing text.
 */

const EIN_DASHED = /\b\d{2}-\d{7}\b/g;
const SSN_DASHED = /\b\d{3}-\d{2}-\d{4}\b/g;
const LABELED_NINE = /\b(EIN|TIN|SSN|ein|tin|ssn)\b([^0-9]{0,12})(\d{9})\b/g;
const JSON_TAX_FIELD = /"(ein|tin|ssn|EIN|TIN|SSN)"\s*:\s*"([^"]*)"/g;

function lastFour(raw: string): string {
  const digits = raw.replaceAll(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
}

/** Mask an EIN to `**-***1234`. Never returns the raw identifier. */
export function maskEin(raw: string): string {
  const tail = lastFour(raw);
  return tail.length === 0 ? '**-*******' : `**-***${tail}`;
}

/** Mask a TIN/SSN to `***-**-1234`. Never returns the raw identifier. */
export function maskTin(raw: string): string {
  const tail = lastFour(raw);
  return tail.length === 0 ? '***-**-****' : `***-**-${tail}`;
}

function maskLabeledNine(_m: string, label: string, sep: string, digits: string): string {
  const masked = label.toUpperCase() === 'EIN' ? maskEin(digits) : maskTin(digits);
  return `${label}${sep}${masked}`;
}

function maskJsonTaxField(_m: string, key: string, value: string): string {
  const masked = key.toLowerCase() === 'ein' ? maskEin(value) : maskTin(value);
  return `"${key}":"${masked}"`;
}

/** Redact EIN/TIN/SSN patterns in free text, JSON, logs, and error messages. */
export function redactTaxIds(raw: string): string {
  return raw
    .replace(JSON_TAX_FIELD, maskJsonTaxField)
    .replace(EIN_DASHED, (match) => maskEin(match))
    .replace(SSN_DASHED, (match) => maskTin(match))
    .replace(LABELED_NINE, maskLabeledNine);
}

/** True when text still contains a raw formatted EIN or SSN. */
export function containsRawTaxId(raw: string): boolean {
  return /\b\d{2}-\d{7}\b/.test(raw) || /\b\d{3}-\d{2}-\d{4}\b/.test(raw);
}

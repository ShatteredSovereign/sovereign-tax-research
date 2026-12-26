/**
 * Jurisdiction catalog for federal, 50 states, and DC (FM-026).
 * Two-letter codes only; corpus records never invent local-tax localities here.
 */
import { fail } from '../core/index.ts';

/** Federal plus 50 states and the District of Columbia. */
export const US_JURISDICTIONS: ReadonlySet<string> = new Set([
  'US', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC',
  'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA',
  'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV',
  'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV',
  'WI', 'WY',
]);

const JURISDICTION_RE = /^[A-Z]{2}$/;

/** Normalize and validate a 2-letter US / state / DC jurisdiction code. */
export function assertJurisdiction(raw: string): string {
  const jurisdiction = raw.trim().toUpperCase();
  if (!JURISDICTION_RE.test(jurisdiction) || !US_JURISDICTIONS.has(jurisdiction)) {
    fail('INVALID_INPUT', `jurisdiction must be US, DC, or a 2-letter state code: "${raw}"`);
  }
  return jurisdiction;
}

/** True when the code is a supported research jurisdiction. */
export function isSupportedJurisdiction(raw: string): boolean {
  return US_JURISDICTIONS.has(raw.trim().toUpperCase());
}

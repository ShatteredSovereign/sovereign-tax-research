/**
 * Tax-year applicability for standing, single-year, and ranged authorities.
 * Snapshot placeholder dates are not treated as enactment lower bounds.
 */
import type { AuthorityKind, AuthorityRecord, TemporalScope } from './types.ts';

const STANDING_KINDS: ReadonlySet<AuthorityKind> = new Set([
  'irc_section', 'treasury_reg', 'tax_court', 'court_opinion', 'federal_appellate', 'supreme_court',
  'state_statute', 'circular_230', 'gaap_asc', 'aicpa_standard', 'gasb_standard',
]);

const ANNUAL_CITATIONS: ReadonlySet<string> = new Set([
  'Rev. Proc. 2021-45', 'Rev. Proc. 2022-38', 'Rev. Proc. 2023-34', 'Rev. Proc. 2024-40', 'Rev. Proc. 2025-32',
]);

/** Derive a temporal scope for records written before temporal fields existed. */
export function legacyScope(rec: Pick<AuthorityRecord, 'kind' | 'normalizedCitation' | 'effectiveTo'>): TemporalScope {
  if (STANDING_KINDS.has(rec.kind)) return 'standing';
  if (rec.kind === 'irs_pub' || rec.kind === 'state_bulletin') return 'tax_year';
  if (ANNUAL_CITATIONS.has(rec.normalizedCitation)) return 'tax_year';
  if (rec.effectiveTo !== null) return 'range';
  return 'standing';
}

function yearBoundOk(rec: AuthorityRecord, year: number): boolean {
  const from = rec.effectiveFromTaxYear;
  const to = rec.effectiveToTaxYear;
  if (from !== null && year < from) return false;
  if (to !== null && year > to) return false;
  return true;
}

function dateBoundOk(rec: AuthorityRecord, year: number, scope: TemporalScope): boolean {
  if (rec.effectiveTo !== null && rec.effectiveTo < `${year}-01-01`) return false;
  if (scope !== 'standing' && rec.effectiveFrom > `${year}-12-31`) return false;
  return true;
}

/** True when the authority applies to the requested tax year. */
export function appliesToTaxYear(rec: AuthorityRecord, year: number): boolean {
  const scope = rec.temporalScope;
  if (scope === 'tax_year' && rec.taxYear !== year) return false;
  if (!yearBoundOk(rec, year)) return false;
  return dateBoundOk(rec, year, scope);
}

/** Rank applicable records: exact tax-year, then range, then standing. */
export function compareApplicability(a: AuthorityRecord, b: AuthorityRecord, year: number): number {
  const keys = [scopeRank(a, year) - scopeRank(b, year), yearMatchRank(a, year) - yearMatchRank(b, year)];
  for (const key of keys) {
    if (key !== 0) return key;
  }
  const snap = (b.snapshotDate ?? '').localeCompare(a.snapshotDate ?? '');
  return snap !== 0 ? snap : a.id.localeCompare(b.id);
}

function scopeRank(rec: AuthorityRecord, year: number): number {
  if (rec.temporalScope === 'tax_year' && rec.taxYear === year) return 0;
  return rec.temporalScope === 'range' ? 1 : 2;
}

function yearMatchRank(rec: AuthorityRecord, year: number): number {
  return rec.taxYear === year ? 0 : 1;
}

/** Snapshot warning when current codification postdates the memo year. */
export function snapshotWarning(rec: AuthorityRecord, year: number): string | null {
  if (rec.snapshotDate === null || rec.temporalScope !== 'standing') return null;
  if (rec.snapshotDate <= `${year}-12-31`) return null;
  return `Corpus text is the ${rec.snapshotDate} codification; confirm no amendment changed it for TY ${year}.`;
}

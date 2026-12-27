/**
 * Expand year-agnostic seed templates across open audit years TY2022-TY2026.
 * Bundled entries are reference summaries, never official statutory text.
 */
import type { AuthorityInput, AuthorityKind, TemporalScope } from './types.ts';

const FIRST_OPEN_AUDIT_YEAR = 2022;
const TAX_YEAR_2023 = 2023;
const TAX_YEAR_2024 = 2024;
const TAX_YEAR_2025 = 2025;
const LAST_OPEN_AUDIT_YEAR = 2026;

/** Open IRS examination years covered by the built-in multi-year seed (CPA REVIEW ITEM). */
export const OPEN_AUDIT_YEARS: readonly number[] = [
  FIRST_OPEN_AUDIT_YEAR, TAX_YEAR_2023, TAX_YEAR_2024, TAX_YEAR_2025, LAST_OPEN_AUDIT_YEAR,
];

/** Years after Publication 535 was discontinued. */
export const POST_PUB_535_YEARS: readonly number[] = [TAX_YEAR_2023, TAX_YEAR_2024, TAX_YEAR_2025, LAST_OPEN_AUDIT_YEAR];

/** Louisiana Act 11 flat-rate years in the open-audit window. */
export const LA_FLAT_RATE_YEARS: readonly number[] = [TAX_YEAR_2025, LAST_OPEN_AUDIT_YEAR];

const DISCLAIMER =
  'Reference summary (not official statutory, regulatory, or opinion text). CPA REVIEW ITEM. Import OLRC USLM Title 26 and eCFR 26 CFR packs for full official text.';

/** Join disclaimer plus substantive paragraphs into a seed body. */
export function seedBody(paragraphs: readonly string[]): string {
  return [DISCLAIMER, ...paragraphs].join('\n\n');
}

/** Inflation-adjustment Revenue Procedure that governs a given open-audit tax year. */
export function inflationProcForYear(taxYear: number): string {
  if (taxYear === FIRST_OPEN_AUDIT_YEAR) return 'Rev. Proc. 2021-45';
  if (taxYear === TAX_YEAR_2023) return 'Rev. Proc. 2022-38';
  if (taxYear === TAX_YEAR_2024) return 'Rev. Proc. 2023-34';
  if (taxYear === TAX_YEAR_2025) return 'Rev. Proc. 2024-40';
  return 'Rev. Proc. 2025-32';
}

const ANNUAL_KINDS: ReadonlySet<AuthorityKind> = new Set(['irs_pub', 'state_bulletin']);
const SNAPSHOT_TAX_YEAR = 2026;
const SNAPSHOT_DATE = '2026-12-26';

/** Template cloned once per applicable tax year. */
export interface SeedTemplate extends Omit<AuthorityInput, 'taxYear' | 'id'> {
  readonly slug: string;
  readonly years?: readonly number[];
}

function defaultScope(template: SeedTemplate): TemporalScope {
  if (template.temporalScope !== undefined) return template.temporalScope;
  if (template.kind === 'state_statute' && template.years !== undefined) return 'standing';
  if (template.years !== undefined) return template.years.length === 1 ? 'tax_year' : 'range';
  if (ANNUAL_KINDS.has(template.kind)) return 'tax_year';
  if (template.citation.startsWith('Rev. Proc. 202')) return 'tax_year';
  return 'standing';
}

/** Compact IRC seed specification used to avoid copy-paste template clones. */
export interface IrcSeedSpec {
  readonly slug: string;
  readonly section: string;
  readonly from: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly crossLinks: readonly string[];
  readonly formLines: readonly string[];
  readonly extra?: Partial<SeedTemplate>;
}

/** Compact Treasury Regulation seed specification. */
export interface RegSeedSpec {
  readonly slug: string;
  readonly citation: string;
  readonly from: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly crossLinks: readonly string[];
  readonly formLines: readonly string[];
}

/** Build an IRC SeedTemplate from a compact spec. */
export function ircSeed(spec: IrcSeedSpec): SeedTemplate {
  return {
    slug: spec.slug,
    kind: 'irc_section',
    citation: `IRC §${spec.section}`,
    jurisdiction: 'US',
    effectiveFrom: spec.from,
    effectiveTo: null,
    title: spec.title,
    body: seedBody(spec.paragraphs),
    crossLinks: spec.crossLinks,
    formLines: spec.formLines,
    ...(spec.extra ?? {}),
  };
}

/** Build a Treasury Regulation SeedTemplate from a compact spec. */
export function regSeed(spec: RegSeedSpec): SeedTemplate {
  return {
    slug: spec.slug,
    kind: 'treasury_reg',
    citation: spec.citation,
    jurisdiction: 'US',
    effectiveFrom: spec.from,
    effectiveTo: null,
    title: spec.title,
    body: seedBody(spec.paragraphs),
    crossLinks: spec.crossLinks,
    formLines: spec.formLines,
  };
}

function yearEffectiveFrom(template: SeedTemplate, taxYear: number): string {
  const yearStart = `${taxYear}-01-01`;
  return template.effectiveFrom > yearStart ? template.effectiveFrom : yearStart;
}

function yearEffectiveTo(template: SeedTemplate, taxYear: number): string | null {
  if (template.effectiveTo === null) return null;
  const yearEnd = `${taxYear}-12-31`;
  return template.effectiveTo < yearEnd ? template.effectiveTo : null;
}

function optionalSeedFields(template: SeedTemplate): Partial<AuthorityInput> {
  return {
    ...(template.crossLinks !== undefined ? { crossLinks: template.crossLinks } : {}),
    ...(template.formLines !== undefined ? { formLines: template.formLines } : {}),
    ...(template.citatorStatus !== undefined ? { citatorStatus: template.citatorStatus } : {}),
    ...(template.supersededBy !== undefined ? { supersededBy: template.supersededBy } : {}),
    ...(template.citatorNotes !== undefined ? { citatorNotes: template.citatorNotes } : {}),
    ...(template.verifiedSubsections !== undefined ? { verifiedSubsections: template.verifiedSubsections } : {}),
  };
}

function yearBounds(template: SeedTemplate, taxYear: number, scope: TemporalScope): {
  effectiveFromTaxYear: number | null;
  effectiveToTaxYear: number | null;
} {
  return {
    effectiveFromTaxYear: template.effectiveFromTaxYear ?? (scope === 'standing' ? null : taxYear),
    effectiveToTaxYear: template.effectiveToTaxYear ?? (scope === 'tax_year' ? taxYear : null),
  };
}

function materializeYear(template: SeedTemplate, taxYear: number, scope: TemporalScope): AuthorityInput {
  const standing = scope === 'standing';
  return {
    id: `${template.jurisdiction.toLowerCase()}-${template.slug}-${taxYear}`,
    kind: template.kind,
    citation: template.citation,
    jurisdiction: template.jurisdiction,
    taxYear,
    effectiveFrom: standing ? template.effectiveFrom : yearEffectiveFrom(template, taxYear),
    effectiveTo: standing ? template.effectiveTo : yearEffectiveTo(template, taxYear),
    title: template.title,
    body: template.body,
    ...optionalSeedFields(template),
    contentKind: template.contentKind ?? 'reference_summary',
    cpaReviewRequired: template.cpaReviewRequired ?? true,
    temporalScope: scope,
    ...yearBounds(template, taxYear, scope),
    snapshotDate: template.snapshotDate ?? SNAPSHOT_DATE,
  };
}

function standingWindow(template: SeedTemplate): AuthorityInput {
  const rec = materializeYear(template, SNAPSHOT_TAX_YEAR, 'standing');
  if (template.years === undefined) return rec;
  const from = Math.min(...template.years);
  const to = template.effectiveTo === null ? null : Math.max(...template.years);
  return { ...rec, effectiveFromTaxYear: from, effectiveToTaxYear: to };
}

/** Materialize standing authorities once, and year-bound authorities per applicable year. */
export function expandSeedTemplate(template: SeedTemplate): AuthorityInput[] {
  const scope = defaultScope(template);
  if (scope === 'standing') return [standingWindow(template)];
  const years = template.years ?? OPEN_AUDIT_YEARS;
  return years.map((taxYear) => materializeYear(template, taxYear, scope));
}

/** Expand every template and flatten into the seed list. */
export function expandSeedTemplates(templates: readonly SeedTemplate[]): AuthorityInput[] {
  const out: AuthorityInput[] = [];
  for (const template of templates) {
    out.push(...expandSeedTemplate(template));
  }
  return out;
}

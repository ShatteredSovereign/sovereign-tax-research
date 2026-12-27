/**
 * Louisiana primary-authority summaries plus a DC individual-income-tax reference.
 * Jurisdiction modeling supports US, DC, and all 50 states; only sourced entries are bundled.
 * CPA REVIEW ITEM.
 */
import { LA_FLAT_RATE_YEARS, seedBody, type SeedTemplate } from './seed-expand.ts';
import { louisianaAct11Sentence, louisianaSalesTaxSentence, louisianaWithholdingSentence } from './statutory-figures.ts';

const LA_ACT11_START_YEAR = 2025;
const LA_ACT11_INDEX_YEAR = 2026;

/** Louisiana and DC seed templates. Pre-2025 Louisiana rates are year-scoped. */
export const SEED_STATES: readonly SeedTemplate[] = [
  {
    slug: 'rs-47-32-graduated', kind: 'state_statute', citation: 'LA R.S. 47:32', jurisdiction: 'LA',
    years: [2022, 2023, 2024], effectiveFrom: '2022-01-01', effectiveTo: '2024-12-31',
    title: 'Louisiana individual income tax rates (pre-Act 11 graduated regime)',
    body: seedBody([
      'For taxable periods beginning before January 1, 2025, Louisiana R.S. 47:32 imposed a graduated individual income tax. This seed record is the pre-Act 11 year-scoped reference for open audit years TY2022-TY2024.',
      'Do not apply the later 3 percent flat rate to TY2022-TY2024 returns. Confirm brackets and deductions against the LDR instructions for the specific year. CPA REVIEW ITEM.',
    ]),
    crossLinks: ['LA LDR IT-540B'], formLines: ['LA-IT540:L10'],
    citatorNotes: 'Year-scoped pre-Act 11 record. Act 11 applies to periods beginning on or after January 1, 2025. CPA REVIEW ITEM.',
  },
  {
    slug: 'rs-47-32', kind: 'state_statute', citation: 'LA R.S. 47:32', jurisdiction: 'LA',
    years: LA_FLAT_RATE_YEARS, effectiveFrom: '2025-01-01', effectiveTo: null,
    temporalScope: 'standing', effectiveFromTaxYear: LA_ACT11_START_YEAR, effectiveToTaxYear: null,
    title: 'Louisiana Act 11 — flat individual income tax rate',
    body: seedBody([
      'Louisiana Act 11 of the 2024 Third Extraordinary Session amended R.S. 47:32 to impose a flat individual income tax rate for taxable periods beginning on or after January 1, 2025, together with an increased standard deduction.',
      `${louisianaAct11Sentence(LA_ACT11_START_YEAR)} ${louisianaAct11Sentence(LA_ACT11_INDEX_YEAR)} Confirm the LDR form instructions for the filing year before computing tax. CPA REVIEW ITEM.`,
    ]),
    crossLinks: ['LA LDR IT-540B'], formLines: ['LA-IT540:L10', 'LA-IT540:L12'],
  },
  {
    slug: 'ldr-it540b', kind: 'state_bulletin', citation: 'LA LDR IT-540B', jurisdiction: 'LA',
    effectiveFrom: '2022-01-01', effectiveTo: null,
    title: 'Louisiana Nonresident and Part-Year Resident Individual Income Tax (IT-540B)',
    body: seedBody([
      'Form IT-540B is the Louisiana nonresident and part-year resident individual income tax return. Residency, domicile, and Louisiana-source income determine the Louisiana tax base.',
      'Pass-through K-1 Louisiana-source amounts and the ratio of Louisiana income to total income affect the computation. Use the IT-540B instructions for the filing year. CPA REVIEW ITEM.',
    ]),
    crossLinks: ['LA R.S. 47:32'], formLines: ['LA-IT540B:L8', 'LA-IT540B:L10'],
  },
  {
    slug: 'rs-47-287', kind: 'state_statute', citation: 'LA R.S. 47:287', jurisdiction: 'LA',
    effectiveFrom: '2022-01-01', effectiveTo: null,
    title: 'Louisiana corporation income tax — imposition (reference)',
    body: seedBody([
      'Louisiana corporation income tax is imposed under Title 47, including R.S. 47:287 and following sections. Corporate rate and base changes enacted in the 2024 reform package are year-specific.',
      'This entry is a research pointer, not the statutory text. Confirm the rate, federal-income starting point, and Louisiana modifications for the year. CPA REVIEW ITEM.',
    ]),
    formLines: ['LA-CIFT620:L1'],
  },
  {
    slug: 'dc-code-47-1806', kind: 'state_statute', citation: 'DC Code §47-1806.03', jurisdiction: 'DC',
    effectiveFrom: '2022-01-01', effectiveTo: null,
    title: 'District of Columbia individual income tax — rates (reference)',
    body: seedBody([
      'D.C. Code §47-1806.03 is the District individual income tax rate provision. The District is a distinct jurisdiction (DC) in this corpus, separate from the 50 states.',
      'Confirm current brackets and standard deduction against the D.C. Code and OTR instructions for the year. CPA REVIEW ITEM.',
    ]),
    formLines: ['DC-D40:L1'],
  },
  {
    slug: 'rs-47-302', kind: 'state_statute', citation: 'LA R.S. 47:302', jurisdiction: 'LA',
    effectiveFrom: '2022-01-01', effectiveTo: null,
    title: 'Louisiana state sales tax imposition (Act 11 rate schedule)',
    body: seedBody([
      'Louisiana R.S. 47:302 imposes the state sales tax. Act 11 and related 2024 legislation set the state rate schedule used with local sales taxes.',
      `${louisianaSalesTaxSentence()} CPA REVIEW ITEM.`,
    ]),
    crossLinks: ['LA R.S. 47:306'], formLines: ['LA-R-1029:L1'],
  },
  {
    slug: 'rs-47-306', kind: 'state_statute', citation: 'LA R.S. 47:306', jurisdiction: 'LA',
    effectiveFrom: '2022-01-01', effectiveTo: null,
    title: 'Louisiana sales tax returns and vendor compensation',
    body: seedBody([
      'Louisiana R.S. 47:306 governs sales-tax returns and the dealer/vendor compensation allowance for timely filed and paid returns.',
      `${louisianaSalesTaxSentence()} CPA REVIEW ITEM.`,
    ]),
    crossLinks: ['LA R.S. 47:302'], formLines: ['LA-R-1029:L1'],
  },
  {
    slug: 'rs-47-112', kind: 'state_statute', citation: 'LA R.S. 47:112', jurisdiction: 'LA',
    years: LA_FLAT_RATE_YEARS, effectiveFrom: '2025-01-01', effectiveTo: null,
    temporalScope: 'standing', effectiveFromTaxYear: LA_ACT11_START_YEAR, effectiveToTaxYear: null,
    title: 'Louisiana income tax withholding — flat rate',
    body: seedBody([
      'Louisiana R.S. 47:112 requires employers to withhold Louisiana income tax from wages. For periods beginning on or after January 1, 2025, withholding follows the Act 11 flat-rate regime.',
      `${louisianaWithholdingSentence()} Confirm LDR withholding tables for the payroll year. CPA REVIEW ITEM.`,
    ]),
    crossLinks: ['LA R.S. 47:32'], formLines: ['LA-L1:L1'],
  },
];

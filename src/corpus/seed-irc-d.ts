/**
 * Built-in IRC reference summaries, part D (OBBBA and information-reporting cores).
 * CPA REVIEW ITEM — not official Code text.
 */
import { LA_FLAT_RATE_YEARS, ircSeed } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';
import {
  childTaxCreditSentence,
  informationReturnThresholdSentence,
  oasdiWageBaseSentence,
  section280FCapSentence,
  seniorDeductionSentence,
} from './statutory-figures.ts';

/** IRC templates covering §§24, 151, 168(k), 280F, 3121, and 1099 reporting sections. */
export const SEED_IRC_D: readonly SeedTemplate[] = [
  ircSeed({
    slug: 'irc-24', section: '24', from: '1997-01-01', title: 'Child tax credit',
    paragraphs: [
      'Section 24 allows a child tax credit for each qualifying child, subject to identification, residency, and income phaseout rules. The credit amount and refundable additional child tax credit are statutory and year-specific.',
      `${childTaxCreditSentence()} Confirm Form 1040 and Schedule 8812 instructions for the filing year. CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRC §24', 'IRS Pub. 972'], formLines: ['1040:L19', '8812:L1'],
  }),
  ircSeed({
    slug: 'irc-151-d-5-c', section: '151(d)(5)(C)', from: '2025-01-01', title: 'OBBBA senior deduction',
    paragraphs: [
      'Section 151(d)(5)(C), as added by P.L. 119-21 (OBBBA), provides an additional senior deduction for eligible individuals for taxable years 2025 through 2028. The deduction is separate from the additional standard-deduction amount for age.',
      `${seniorDeductionSentence()} Married filing separately taxpayers receive $0. CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRC §151', 'IRC §63'], formLines: ['1040:L12'],
    extra: { years: LA_FLAT_RATE_YEARS, temporalScope: 'range', effectiveFromTaxYear: 2025, effectiveToTaxYear: 2028 },
  }),
  ircSeed({
    slug: 'irc-168k', section: '168(k)', from: '2017-09-28', title: 'Additional first-year depreciation (bonus depreciation)',
    paragraphs: [
      'Section 168(k) allows an additional first-year depreciation deduction for qualified property. TCJA set a 40 percent allowance for qualified property acquired before January 20, 2025, subject to the statutory phase-down rules then in force.',
      'OBBBA restored 100 percent bonus depreciation on a permanent basis for qualified property acquired and placed in service after January 19, 2025. Confirm acquisition date, placed-in-service date, and any election out under section 168(k)(7). CPA REVIEW ITEM.',
    ],
    crossLinks: ['IRC §168', 'IRC §179', 'IRS Pub. 946'], formLines: ['4562:L14'],
  }),
  ircSeed({
    slug: 'irc-280f', section: '280F', from: '1984-01-01', title: 'Limitation on depreciation for luxury automobiles',
    paragraphs: [
      'Section 280F limits depreciation deductions for passenger automobiles and other listed property. The dollar caps are inflation-adjusted annually under section 280F(d)(7) and published in an IRS revenue procedure.',
      `${section280FCapSentence()} CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRC §168(k)', 'Rev. Proc. 2025-16', 'Rev. Proc. 2026-15'], formLines: ['4562:L25'],
  }),
  ircSeed({
    slug: 'irc-3121', section: '3121', from: '1954-08-16', title: 'FICA wages and OASDI wage base',
    paragraphs: [
      'Section 3121 defines wages for FICA purposes. The OASDI portion of Social Security tax applies only up to the annual contribution and benefit base, which is announced separately from the Medicare wage rules.',
      `${oasdiWageBaseSentence()} Confirm Pub 15 for the payroll year. CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRS Pub. 15', 'IRC §3101'], formLines: ['941:L5A', 'W2:L3'],
  }),
  ircSeed({
    slug: 'irc-6041', section: '6041', from: '1954-08-16', title: 'Information reporting for payments of $600 or more / OBBBA threshold',
    paragraphs: [
      'Section 6041 requires information returns for certain payments of rent, salaries, and other fixed or determinable gains, profits, and income. The reporting threshold is statutory and was raised for payments after 2025.',
      `${informationReturnThresholdSentence()} CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRC §6041A', 'IRC §6050W'], formLines: ['1099-NEC:L1', '1099-MISC:L1'],
  }),
  ircSeed({
    slug: 'irc-6041a', section: '6041A', from: '1982-01-01', title: 'Returns regarding payments of remuneration for services and direct sales',
    paragraphs: [
      'Section 6041A requires information returns for remuneration paid for services in the course of a trade or business, and for certain direct sales of consumer products, when statutory thresholds are met.',
      `${informationReturnThresholdSentence()} CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRC §6041', 'IRC §6050W'], formLines: ['1099-NEC:L1'],
  }),
  ircSeed({
    slug: 'irc-6050w', section: '6050W', from: '2011-01-01', title: 'Returns relating to payments made in settlement of payment card and third party network transactions',
    paragraphs: [
      'Section 6050W requires payment settlement entities and third-party settlement organizations to report payment-card and third-party network transactions on Form 1099-K when statutory thresholds are met.',
      `${informationReturnThresholdSentence()} CPA REVIEW ITEM.`,
    ],
    crossLinks: ['IRC §6041', 'IRC §6041A'], formLines: ['1099-K:L1A'],
  }),
];

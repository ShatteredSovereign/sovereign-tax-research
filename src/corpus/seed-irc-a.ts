/**
 * Built-in IRC reference summaries, part A (core deduction, capitalization, and timing sections).
 * CPA REVIEW ITEM — not official Code text.
 */
import { ircSeed } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';
import { section179LimitSentence } from './statutory-figures.ts';

/** IRC templates covering §§162 through 280A high-frequency practice sections. */
export const SEED_IRC_A: readonly SeedTemplate[] = [
  ircSeed({
    slug: 'irc-162', section: '162', from: '1954-08-16', title: 'Trade or business expenses',
    paragraphs: [
      'Section 162(a) allows a deduction for ordinary and necessary expenses paid or incurred during the taxable year in carrying on any trade or business, including a reasonable allowance for salaries, traveling expenses while away from home, and rentals or other payments for property used in the trade or business.',
      'Personal, living, and family expenses remain nondeductible under section 262. Capital expenditures are recovered under the capitalization and depreciation rules rather than as current section 162 deductions. Section 162(m) separately limits the deduction for certain employee remuneration of publicly held corporations.',
      'Entertainment expenses are generally nondeductible after TCJA amendments to section 274; meal and travel deductions remain subject to the section 274 substantiation regime. The Cohan estimation doctrine does not override statutory substantiation where section 274 applies.',
    ],
    crossLinks: ['Treas. Reg. §1.162-1', 'IRC §274', '39 F.2d 540'],
    formLines: ['1040-SCH-C:L28', '1120:L26', '1120S:L19', '1065:L20'],
  }),
  ircSeed({
    slug: 'irc-162m', section: '162(m)', from: '1994-01-01', title: 'Limitation on excessive employee remuneration',
    paragraphs: [
      'Section 162(m) limits the deduction a publicly held corporation may take for applicable employee remuneration paid to a covered employee. The dollar cap and the definition of covered employee have been amended by TCJA and later legislation; confirm the text in force for the research year.',
      'The limitation is applied after determining whether the amount is otherwise deductible under section 162(a) as reasonable compensation. Coordination with deferred compensation, commissions, and performance-based grandfather rules is year-specific.',
    ],
    crossLinks: ['IRC §162', 'Treas. Reg. §1.162-7'], formLines: ['1120:L12'],
  }),
  ircSeed({
    slug: 'irc-163j', section: '163(j)', from: '2018-01-01', title: 'Limitation on business interest',
    paragraphs: [
      'Section 163(j) limits the deduction for business interest to the sum of business interest income, a statutory percentage of adjusted taxable income, and floor-plan financing interest. Disallowed interest is carried forward.',
      'Small-business, electing real-property, and electing farming exceptions exist. ATI computation (EBIT vs EBITDA) changed across TCJA years; CARES Act and later amendments must be checked for the specific tax year. Form 8990 is the computational form.',
    ],
    crossLinks: ['Treas. Reg. §1.163(j)-1', 'Notice 2018-76'], formLines: ['8990:L1', '1120:L18', '1065:L15'],
  }),
  ircSeed({
    slug: 'irc-168', section: '168', from: '1986-01-01', title: 'Accelerated cost recovery system (MACRS)',
    paragraphs: [
      'Section 168 prescribes MACRS recovery periods, conventions, and methods for most tangible depreciable property. Bonus depreciation under section 168(k) is a separate additional first-year allowance whose percentage is year-specific and legislation-specific.',
      'Listed property, ADS elections, and real-property recovery periods (27.5-year residential rental and 39-year nonresidential real property) are determined under section 168 together with section 168(i) conventions. Confirm bonus percentages and phase-down for the placed-in-service year.',
    ],
    crossLinks: ['IRC §179', 'IRC §167', 'IRS Pub. 946'], formLines: ['4562:L19', '4562:L14'],
    extra: { verifiedSubsections: ['IRC §168(k)'] },
  }),
  ircSeed({
    slug: 'irc-179', section: '179', from: '1958-01-01', title: 'Election to expense certain depreciable business assets',
    paragraphs: [
      'Section 179 permits a taxpayer to elect to expense the cost of qualifying section 179 property placed in service during the year, subject to a dollar limitation, an investment-based phaseout, and a taxable-income limitation. Unused amounts caused by the taxable-income limit carry forward.',
      'Dollar and investment thresholds are inflation-adjusted. Use the inflation-adjustment Revenue Procedure for the research year rather than a prior-year cap. Sport-utility vehicle limits and qualified real property rules are statutory and year-sensitive.',
      section179LimitSentence(),
    ],
    crossLinks: ['IRC §168', 'Rev. Proc. 2024-40', 'Rev. Proc. 2025-32'], formLines: ['4562:L12', '1040-SCH-C:L13'],
    extra: { verifiedSubsections: ['IRC §179(b)(1)', 'IRC §179(b)(2)'] },
  }),
  ircSeed({
    slug: 'irc-199a', section: '199A', from: '2018-01-01', title: 'Qualified business income deduction',
    paragraphs: [
      'Section 199A allows a deduction of up to 20 percent of qualified business income from a domestic qualified trade or business, plus 20 percent of qualified REIT dividends and PTP income, subject to taxable-income thresholds.',
      'Above the threshold, the deduction is limited by W-2 wages and UBIA of qualified property. Specified service trades or businesses (SSTBs) are phased out and then excluded. SSTB definitions, including the reputation-or-skill clause, are in section 199A(d)(2) and Treas. Reg. §1.199A-5.',
      'Aggregation, SSTB de minimis rules, and the treatment of the deduction on Forms 8995 and 8995-A are regulation-driven. Confirm whether later legislation altered sunset or computational rules for the research year.',
    ],
    crossLinks: ['Treas. Reg. §1.199A-1', 'Treas. Reg. §1.199A-5'], formLines: ['1040:L13', '8995:L15', '8995A:L1'],
    extra: { verifiedSubsections: ['IRC §199A(d)(2)'] },
  }),
  ircSeed({
    slug: 'irc-263a', section: '263A', from: '1986-01-01', title: 'Uniform capitalization rules',
    paragraphs: [
      'Section 263A requires capitalization of direct costs and an allocable share of indirect costs of real or tangible personal property produced by the taxpayer or acquired for resale. Interest capitalization applies in specified cases.',
      'Small-reseller exceptions, simplified production and resale methods, and farming exceptions are statutory. UNICAP interacts with inventory methods under section 471 and long-term contracts under section 460.',
    ],
    crossLinks: ['Treas. Reg. §1.263A-1', 'IRC §471'], formLines: ['1125A:L1', '1040-SCH-C:L35'],
  }),
  ircSeed({
    slug: 'irc-274', section: '274', from: '1962-01-01', title: 'Disallowance of certain entertainment, meal, and travel expenses',
    paragraphs: [
      'Section 274 disallows entertainment deductions and imposes strict substantiation for traveling, meal, gift, and listed-property expenses. Contemporaneous records of amount, time, place, business purpose, and business relationship are required.',
      'The Cohan rule does not apply to expenses subject to section 274(d). Meal deductibility percentages and employer-provided meal rules changed under TCJA and subsequent legislation; confirm the percentage and exceptions for the research year.',
    ],
    crossLinks: ['Treas. Reg. §1.274-5T', '39 F.2d 540', 'IRS Pub. 463'], formLines: ['1040-SCH-C:L24B'],
    extra: {
      citatorStatus: 'modified',
      citatorNotes: 'TCJA and later acts amended meal and entertainment rules. Confirm year-specific percentages. CPA REVIEW ITEM.',
    },
  }),
  ircSeed({
    slug: 'irc-280a', section: '280A', from: '1976-01-01', title: 'Business use of home and vacation homes',
    paragraphs: [
      'Section 280A generally disallows deductions for a dwelling unit used as a residence unless a portion is used exclusively and regularly as the principal place of business, as a place to meet clients, or in other listed circumstances. Employee home-office deductions are further restricted.',
      'The deduction cannot exceed gross income from the business use, with ordering rules and a carryover. A simplified optional method may be available by administrative guidance. Vacation-home rental limitations also live in section 280A.',
    ],
    crossLinks: ['IRC §162', 'IRS Pub. 587'], formLines: ['8829:L36', '1040-SCH-C:L30'],
  }),
];

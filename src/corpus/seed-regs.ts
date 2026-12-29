/**
 * Built-in Treasury Regulation reference summaries. CPA REVIEW ITEM — not official CFR text.
 */
import { regSeed, seedBody } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';

/** Companion Treasury Regulations for high-frequency IRC sections. */
export const SEED_REGS: readonly SeedTemplate[] = [
  regSeed({
    slug: 'reg-1-162-1', citation: 'Treas. Reg. §1.162-1', from: '1958-01-01', title: 'Business expenses — general rule',
    paragraphs: [
      'Treas. Reg. §1.162-1 states that business expenses deductible from gross income include ordinary and necessary expenditures directly connected with or pertaining to the taxpayer trade or business.',
      'The regulation cross-references the disallowance of personal, living, and family expenses and coordinates with other Code sections that limit otherwise ordinary business deductions.',
    ],
    crossLinks: ['IRC §162'], formLines: ['1040-SCH-C:L28'],
  }),
  regSeed({
    slug: 'reg-1-162-7', citation: 'Treas. Reg. §1.162-7', from: '1958-01-01', title: 'Compensation for personal services',
    paragraphs: [
      'Treas. Reg. §1.162-7 provides that compensation is deductible only to the extent it is reasonable and is in fact payment purely for services. Contingent compensation arrangements are tested on the facts at the time of the contract.',
      'The regulation is the classic administrative statement of the reasonable-compensation inquiry used with section 162(a) and, for covered employees of public companies, alongside section 162(m).',
    ],
    crossLinks: ['IRC §162', 'IRC §162(m)'], formLines: ['1120:L12'],
  }),
  regSeed({
    slug: 'reg-1-163j-1', citation: 'Treas. Reg. §1.163(j)-1', from: '2020-01-01', title: 'Business interest expense limitation — definitions',
    paragraphs: [
      'Treas. Reg. §1.163(j)-1 defines business interest, adjusted taxable income, floor-plan financing, and related terms used to compute the section 163(j) limitation.',
      'Later regulation packages refined partnership, CFC, and CARES-period computations. Confirm which regulation text is effective for the research year.',
    ],
    crossLinks: ['IRC §163(j)'], formLines: ['8990:L1'],
  }),
  regSeed({
    slug: 'reg-1-168a-1', citation: 'Treas. Reg. §1.168(a)-1', from: '1987-01-01', title: 'Modified accelerated cost recovery system',
    paragraphs: [
      'Treas. Reg. §1.168(a)-1 introduces the MACRS rules for determining depreciation of tangible property. Recovery period, method, and convention are applied under section 168 and the accompanying regulations.',
      'Bonus depreciation, listed property, and ADS elections are addressed in companion section 168 regulations and annual IRS guidance.',
    ],
    crossLinks: ['IRC §168'], formLines: ['4562:L19'],
  }),
  regSeed({
    slug: 'reg-1-179-1', citation: 'Treas. Reg. §1.179-1', from: '1958-01-01', title: 'Election to expense certain depreciable assets',
    paragraphs: [
      'Treas. Reg. §1.179-1 describes the election to expense qualifying property, the taxable-income limitation, and recapture if business use drops. Partnership and S corporation allocations are addressed in companion regulations.',
      'Dollar caps themselves are statutory and inflation-adjusted; the regulation does not freeze a particular year amount.',
    ],
    crossLinks: ['IRC §179'], formLines: ['4562:L12'],
  }),
  {
    slug: 'prop-reg-1-199a-1', kind: 'treasury_reg', citation: 'Prop. Treas. Reg. §1.199A-1', jurisdiction: 'US',
    effectiveFrom: '2018-08-16', effectiveTo: null, title: 'Proposed operational rules for the QBI deduction (not final)',
    body: seedBody([
      'Prop. Treas. Reg. §1.199A-1 is a proposed regulation and is not final. Proposed regulations do not have the force of final Treasury Regulations and are not binding primary authority.',
      'Use the final Treas. Reg. §1.199A-1 text for operational QBI computations. Proposed regulation; not final. CPA REVIEW ITEM.',
    ]),
    crossLinks: ['Treas. Reg. §1.199A-1', 'IRC §199A'], formLines: ['8995:L1'],
    cpaReviewRequired: true,
  },
  regSeed({
    slug: 'reg-1-199a-1', citation: 'Treas. Reg. §1.199A-1', from: '2018-01-01', title: 'Operational rules for the QBI deduction',
    paragraphs: [
      'Treas. Reg. §1.199A-1 provides operational rules for computing the section 199A deduction, including the taxable-income threshold, netting of QBI, and coordination with SSTB and wage/UBIA limitations.',
      'Relevant passthrough entities, PTP income, and REIT dividends are defined here and in companion 199A regulations.',
    ],
    crossLinks: ['IRC §199A', 'Treas. Reg. §1.199A-5'], formLines: ['8995:L1'],
  }),
  regSeed({
    slug: 'reg-1-199a-5', citation: 'Treas. Reg. §1.199A-5', from: '2018-01-01', title: 'Specified service trades or businesses and SSTB anti-abuse rules',
    paragraphs: [
      'Treas. Reg. §1.199A-5 defines specified service trades or businesses listed in section 199A(d)(2), including the reputation-or-skill clause, and provides de minimis and anti-abuse rules.',
      'Whether a trade or business is an SSTB is fact-specific. The regulation examples are the primary administrative gloss; they are not a substitute for the Code list.',
    ],
    crossLinks: ['IRC §199A'], formLines: ['8995A:L1'],
  }),
  regSeed({
    slug: 'reg-1-263a-1', citation: 'Treas. Reg. §1.263A-1', from: '1994-01-01', title: 'Uniform capitalization of costs',
    paragraphs: [
      'Treas. Reg. §1.263A-1 sets the UNICAP framework: taxpayers must capitalize direct costs and properly allocable indirect costs of property produced or acquired for resale.',
      'Simplified methods, de minimis exceptions, and coordination with inventory and long-term contract rules appear in the section 263A regulations.',
    ],
    crossLinks: ['IRC §263A'], formLines: ['1125A:L1'],
  }),
  regSeed({
    slug: 'reg-1-274-5t', citation: 'Treas. Reg. §1.274-5T', from: '1985-01-01', title: 'Substantiation requirements (temporary)',
    paragraphs: [
      'Treas. Reg. §1.274-5T prescribes the substantiation elements for travel, gifts, and listed property: amount, time and place, business purpose, and business relationship, supported by adequate records or sufficient corroborating evidence.',
      'Sampling and reconstruction rules are limited. This temporary regulation remains the principal substantiation authority cited with section 274(d).',
    ],
    crossLinks: ['IRC §274'], formLines: ['1040-SCH-C:L24B'],
  }),
  regSeed({
    slug: 'reg-1-460-4', citation: 'Treas. Reg. §1.460-4', from: '1986-01-01', title: 'Methods of accounting for long-term contracts',
    paragraphs: [
      'Treas. Reg. §1.460-4 details the percentage-of-completion method, including the cost-to-cost computation, and the methods available for exempt contracts such as certain home construction and small construction contracts.',
      'Look-back, mid-contract changes, and classification of contracts are covered in companion section 460 regulations.',
    ],
    crossLinks: ['IRC §460'], formLines: ['8697:L1'],
  }),
  {
    slug: 'reg-1-461-1', kind: 'treasury_reg', citation: 'Treas. Reg. §1.461-1', jurisdiction: 'US',
    effectiveFrom: '1957-01-01', effectiveTo: null, title: 'General rule for taxable year of deduction',
    body: seedBody([
      'This regulation states cash-method and accrual-method timing for deductions, including the all-events test and its relationship to economic performance.',
      'Prepaid items, contested liabilities, and the recurring-item exception are coordinated with Treas. Reg. §1.461-4 and §1.461-5. Economic-performance timing remains a CPA REVIEW ITEM.',
    ]),
    crossLinks: ['IRC §461'], formLines: ['1120:L26'],
  },
  regSeed({
    slug: 'reg-1-469-5t', citation: 'Treas. Reg. §1.469-5T', from: '1988-01-01', title: 'Material participation (temporary)',
    paragraphs: [
      'Treas. Reg. §1.469-5T sets the seven material-participation tests, including the 500-hour test, the substantially-all test, and the facts-and-circumstances test, plus limited-partner restrictions.',
      'Participation of spouses is combined. Real-estate-professional status is a separate section 469(c)(7) inquiry.',
    ],
    crossLinks: ['IRC §469'], formLines: ['8582:L1'],
  }),
  regSeed({
    slug: 'reg-1-704-1', citation: 'Treas. Reg. §1.704-1', from: '1956-01-01', title: 'Partner distributive share',
    paragraphs: [
      'Treas. Reg. §1.704-1 includes the substantial-economic-effect regulations under section 704(b), covering capital-account maintenance, liquidating distributions, and deficit restoration or qualified income offsets.',
      'Allocations lacking substantial economic effect are reallocated according to the partners interests in the partnership. Tax credits and nonrecourse deductions have specialized rules.',
    ],
    crossLinks: ['IRC §704(b)'], formLines: ['1065:K1'],
  }),
  regSeed({
    slug: 'reg-1-752-1', citation: 'Treas. Reg. §1.752-1', from: '1991-01-01', title: 'Treatment of partnership liabilities',
    paragraphs: [
      'Treas. Reg. §1.752-1 defines recourse and nonrecourse liabilities and states the general rule that liability shares increase or decrease partner basis as contributions or distributions of money.',
      'Economic-risk-of-loss and nonrecourse stacking rules appear in Treas. Reg. §§1.752-2 and 1.752-3.',
    ],
    crossLinks: ['IRC §752'], formLines: ['1065:K1'],
  }),
  regSeed({
    slug: 'reg-1-1031a-1', citation: 'Treas. Reg. §1.1031(a)-1', from: '1956-01-01', title: 'Like-kind property',
    paragraphs: [
      'Treas. Reg. §1.1031(a)-1 explains like-kind real property after the TCJA limitation to real property, including the treatment of real property incidental to a deferred exchange.',
      'Identification, receipt, and qualified-intermediary safe harbors are in Treas. Reg. §1.1031(k)-1.',
    ],
    crossLinks: ['IRC §1031'], formLines: ['8824:L1'],
  }),
  regSeed({
    slug: 'reg-301-7216-3', citation: 'Treas. Reg. §301.7216-3', from: '2008-01-01', title: 'Disclosure or use permitted only with taxpayer consent',
    paragraphs: [
      'Treas. Reg. §301.7216-3 requires written taxpayer consent before a preparer discloses or uses return information for a purpose other than preparation, unless another regulatory exception applies.',
      'Consent must contain mandatory elements, be knowing and voluntary, and cannot be a condition of preparing the return. Format rules differ for Form 1040-series taxpayers.',
    ],
    crossLinks: ['IRC §7216'], formLines: ['1040:PREPARER'],
  }),
  regSeed({
    slug: 'reg-1-6662-3', citation: 'Treas. Reg. §1.6662-3', from: '1991-01-01', title: 'Negligence or disregard of rules or regulations',
    paragraphs: [
      'Treas. Reg. §1.6662-3 defines negligence and disregard of rules or regulations for the accuracy-related penalty, including disclosure methods that can avoid the disregard component.',
      'The regulation coordinates with substantial-understatement rules in Treas. Reg. §1.6662-4 and preparer standards under section 6694.',
    ],
    crossLinks: ['IRC §6662', 'IRC §6694'], formLines: ['8275:L1'],
  }),
  regSeed({
    slug: 'reg-1-168d-1', citation: 'Treas. Reg. §1.168(d)-1', from: '1992-10-29',
    title: 'Applicable conventions — half-year and mid-quarter conventions',
    paragraphs: [
      'Treas. Reg. §1.168(d)-1 prescribes rules for applying the half-year and mid-quarter conventions under section 168(d), including the 40-percent fourth-quarter test and section 179 basis adjustments.',
      'Property expensed under section 179 is excluded from the mid-quarter test to the extent of the elected section 179 deduction.',
    ],
    crossLinks: ['IRC §168(d)(3)', 'IRC §168', 'IRC §179'], formLines: ['4562:L19'],
  }),
];

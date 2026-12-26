/**
 * Built-in IRC reference summaries, part B (timing, passive loss, natural resources, partnerships).
 * CPA REVIEW ITEM — not official Code text.
 */
import { ircSeed } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';

/** IRC templates covering §§451 through 752. */
export const SEED_IRC_B: readonly SeedTemplate[] = [
  ircSeed({
    slug: 'irc-451', section: '451', from: '1954-08-16', title: 'General rule for taxable year of inclusion',
    paragraphs: [
      'Section 451 requires inclusion of income in the taxable year of receipt unless, under the taxpayer method of accounting, the amount is properly accounted for in a different period. Accrual-method taxpayers generally include income when the all-events test is met.',
      'Section 451(b) coordinates the all-events test with certain financial-statement revenue for accrual taxpayers. Advance payments may be deferred under section 451(c) if statutory conditions are met. TCJA amendments apply to years after 2017; confirm the year.',
    ],
    crossLinks: ['Treas. Reg. §1.451-1', 'ASC 606'], formLines: ['1040-SCH-C:L1', '1120:L1A'],
  }),
  ircSeed({
    slug: 'irc-460', section: '460', from: '1986-01-01', title: 'Special rules for long-term contracts',
    paragraphs: [
      'Section 460 generally requires taxable income from a long-term contract to be determined under the percentage-of-completion method, using costs incurred to date over estimated total contract costs. Look-back interest under section 460(b) may apply.',
      'Exceptions exist for certain home-construction and small-construction contracts. Residential construction contracts have distinct rules. Exempt-contract methods are detailed in Treas. Reg. §1.460-4.',
    ],
    crossLinks: ['Treas. Reg. §1.460-4'], formLines: ['8697:L1', '1120:L1A'],
  }),
  ircSeed({
    slug: 'irc-461', section: '461', from: '1954-08-16', title: 'General rule for taxable year of deduction',
    paragraphs: [
      'Section 461 places a deduction in the proper taxable year under the taxpayer method of accounting. Accrual-method deductions generally require the all-events test and economic performance under section 461(h).',
      'Section 461(l) limits excess business losses of noncorporate taxpayers; the threshold is inflation-adjusted and has been amended more than once. Confirm the operative limitation and sunset or extension for the research year.',
    ],
    crossLinks: ['Treas. Reg. §1.461-1', 'IRC §465'], formLines: ['461:L1', '1040-SCH-1:L8'],
    extra: {
      citatorStatus: 'modified',
      citatorNotes: 'Section 461(l) excess-business-loss rules have been deferred and amended. CPA REVIEW ITEM.',
    },
  }),
  ircSeed({
    slug: 'irc-469', section: '469', from: '1986-01-01', title: 'Passive activity losses and credits limited',
    paragraphs: [
      'Section 469 suspends passive activity losses and credits, allowing them against passive income and, generally, on a fully taxable disposition of the entire interest. Material participation is defined by statute and Treas. Reg. §1.469-5T.',
      'Rental activities are generally passive, with a limited active-participation allowance for rental real estate and a real-estate-professional exception. Grouping, self-charged items, and publicly traded partnership rules are regulation-driven.',
    ],
    crossLinks: ['Treas. Reg. §1.469-5T', 'IRC §465'], formLines: ['8582:L1', '1040-SCH-E:L22'],
  }),
  ircSeed({
    slug: 'irc-611', section: '611', from: '1954-08-16', title: 'Allowance of deduction for depletion',
    paragraphs: [
      'Section 611 allows a reasonable allowance for depletion and for depreciation of improvements in the case of mines, oil and gas wells, other natural deposits, and timber, according to the peculiar conditions in each case.',
      'The allowance is equitably apportioned among owners of economic interests. Cost depletion under section 612 and percentage depletion under section 613 are the computational regimes; oil and gas percentage depletion is further limited by section 613A.',
    ],
    crossLinks: ['IRC §613', 'Treas. Reg. §1.611-1'], formLines: ['1040-SCH-E:L18', '1120:L20'],
  }),
  ircSeed({
    slug: 'irc-613', section: '613', from: '1954-08-16', title: 'Percentage depletion',
    paragraphs: [
      'Section 613 computes percentage depletion as a statutory percentage of gross income from the property, excluding rents or royalties paid or incurred, and limited by a taxable-income-from-the-property ceiling.',
      'Independent producers and royalty owners of oil and gas must also apply section 613A. Percentage depletion cannot exceed the statutory taxable-income limitation, and cost depletion remains available when larger.',
    ],
    crossLinks: ['IRC §611', 'IRC §613A'], formLines: ['1040-SCH-E:L18'],
  }),
  ircSeed({
    slug: 'irc-704b', section: '704(b)', from: '1954-08-16', title: 'Partner distributive share determined by partnership agreement',
    paragraphs: [
      'Section 704(a) generally allocates items according to the partnership agreement. Section 704(b) reallocates according to the partners interests in the partnership if the agreement lacks substantial economic effect or is silent.',
      'Treas. Reg. §1.704-1(b) supplies the capital-account maintenance, liquidation, and deficit-restoration (or qualified income offset) framework for substantial economic effect, plus targeted allocations and nonrecourse deduction rules.',
    ],
    crossLinks: ['Treas. Reg. §1.704-1', 'IRC §752'], formLines: ['1065:K1'],
  }),
  ircSeed({
    slug: 'irc-752', section: '752', from: '1954-08-16', title: 'Treatment of certain liabilities',
    paragraphs: [
      'Section 752 treats an increase in a partner share of partnership liabilities as a contribution of money, and a decrease as a distribution of money. Basis and deemed-distribution consequences follow from those treatments.',
      'Recourse liabilities are shared according to economic risk of loss; nonrecourse liabilities follow the section 752 regulations stacking rules, including partner nonrecourse deductions. Guarantees and related-party lender rules are fact-intensive.',
    ],
    crossLinks: ['Treas. Reg. §1.752-1', 'IRC §704(b)'], formLines: ['1065:K1'],
  }),
];

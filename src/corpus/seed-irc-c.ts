/**
 * Built-in IRC reference summaries, part C (property, S corporations, penalties, preparer rules).
 * CPA REVIEW ITEM — not official Code text.
 */
import { ircSeed, seedBody } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';

export { SEED_IRC_D } from './seed-irc-d.ts';

/** IRC templates covering §§1031 through 7216. */
export const SEED_IRC_C: readonly SeedTemplate[] = [
  ircSeed({
    slug: 'irc-1031', section: '1031', from: '1921-01-01', title: 'Like-kind exchanges of real property',
    paragraphs: [
      'After TCJA, section 1031 nonrecognition applies to real property held for productive use in a trade or business or for investment that is exchanged solely for real property of like kind. Personal property exchanges generally no longer qualify.',
      'Deferred exchanges must meet the 45-day identification and 180-day receipt periods. Boot is recognized to the extent of gain. Related-party and basis rules in sections 1031(d) and 1031(f) still apply.',
    ],
    crossLinks: ['Treas. Reg. §1.1031(a)-1', 'IRC §1031(d)'], formLines: ['8824:L19', '4797:L5'],
  }),
  ircSeed({
    slug: 'irc-1202', section: '1202', from: '1993-08-10', title: 'Partial exclusion for gain from qualified small business stock',
    paragraphs: [
      'Section 1202 excludes a percentage of gain from the sale of qualified small business stock held more than five years, subject to per-issuer caps and an aggregate gross-assets test at issuance. The exclusion percentage depends on the acquisition date.',
      'The corporation must be a domestic C corporation meeting the active-business requirement; specified service businesses are excluded. Later legislation has amended the exclusion percentage and per-issuer cap; confirm the acquisition-date regime.',
    ],
    crossLinks: ['IRC §1045', 'IRC §1(h)'], formLines: ['8949:L1', '1040-SCH-D:L1'],
    extra: {
      citatorStatus: 'modified',
      citatorNotes: 'Exclusion percentage and per-issuer limits depend on acquisition date and later amendments. CPA REVIEW ITEM.',
    },
  }),
  ircSeed({
    slug: 'irc-1231', section: '1231', from: '1954-08-16', title: 'Property used in the trade or business and involuntary conversions',
    paragraphs: [
      'Section 1231 nets gains and losses from property used in the trade or business and from certain involuntary conversions. Net section 1231 gain is generally long-term capital gain; net section 1231 loss is ordinary.',
      'A five-year lookback recharacterizes current net 1231 gain as ordinary to the extent of unrecaptured net 1231 losses. Depreciation recapture under sections 1245 and 1250 is computed before section 1231 netting.',
    ],
    crossLinks: ['IRC §1245', 'IRC §1250'], formLines: ['4797:L7', '1040-SCH-D:L11'],
  }),
  {
    slug: 'irc-1245', kind: 'irc_section', citation: 'IRC §1245', jurisdiction: 'US',
    effectiveFrom: '1962-01-01', effectiveTo: null, title: 'Gain from dispositions of certain depreciable property',
    body: seedBody([
      'Section 1245 recharacterizes disposition gain as ordinary income to the extent of depreciation or amortization previously allowed or allowable. Any remaining gain may be section 1231 gain.',
      'Covered property is generally depreciable personal property, plus listed real-property components. Installment reporting does not defer the recapture ordinary income. Mixed-use assets remain a CPA REVIEW ITEM.',
    ]),
    crossLinks: ['IRC §1231', 'IRC §1250'], formLines: ['4797:L25'],
  },
  ircSeed({
    slug: 'irc-1250', section: '1250', from: '1964-01-01', title: 'Gain from dispositions of certain depreciable realty',
    paragraphs: [
      'Section 1250 recaptures as ordinary income the excess of depreciation taken over straight-line depreciation on section 1250 real property. For property using straight-line MACRS, additional ordinary recapture is often zero.',
      'Unrecaptured section 1250 gain is taxed at a maximum 25 percent rate under section 1(h). That rate category is distinct from section 1250 ordinary recapture and must be computed separately on Form 4797 and Schedule D.',
    ],
    crossLinks: ['IRC §1231', 'IRC §1(h)'], formLines: ['4797:L26', '1040-SCH-D:L19'],
  }),
  ircSeed({
    slug: 'irc-1361', section: '1361', from: '1983-01-01', title: 'S corporation defined',
    paragraphs: [
      'Section 1361 defines an S corporation as a small business corporation that has a valid election in effect. Eligibility limits cover domestic status, shareholder count and type, one class of stock, and ineligible-corporation categories.',
      'Permitted shareholders include certain trusts and estates. A single class of stock focuses on identical distribution and liquidation rights, not voting differences. QSubs are disregarded when the election is in effect.',
    ],
    crossLinks: ['IRC §1362', 'IRS Pub. 542'], formLines: ['2553:L1', '1120S:L1'],
  }),
  ircSeed({
    slug: 'irc-1362', section: '1362', from: '1983-01-01', title: 'S corporation election; revocation; termination',
    paragraphs: [
      'Section 1362 governs the S election, shareholder consents, revocation, and termination when eligibility fails. Inadvertent termination relief is available when statutory conditions are met.',
      'A terminated S corporation generally cannot re-elect for five years without IRS consent. Built-in gains and LIFO recapture taxes can apply after conversion from C status.',
    ],
    crossLinks: ['IRC §1361', 'IRC §1374'], formLines: ['2553:L1'],
  }),
  ircSeed({
    slug: 'irc-1363', section: '1363', from: '1983-01-01', title: 'Effect of S corporation election on corporation',
    paragraphs: [
      'Section 1363 provides that an S corporation is generally not subject to the corporate income tax, with specified exceptions such as the built-in gains tax and certain LIFO recapture. Taxable income is computed in the same manner as an individual, with listed modifications.',
      'Elections affecting the computation of taxable income are generally made by the S corporation rather than by shareholders. Confirm any C-year carryovers and entity-level taxes for the research year.',
    ],
    crossLinks: ['IRC §1362', 'IRC §1374'], formLines: ['1120S:L1'],
  }),
  ircSeed({
    slug: 'irc-1364', section: '1364', from: '1983-01-01', title: 'Cross references for S corporation elections',
    paragraphs: [
      'Section 1364 is a cross-reference provision pointing to other Code sections that apply to S corporations and their shareholders, including rules on distributions, basis, and related-party transactions.',
      'Use it as a research index, then read the operative sections it cites. It does not itself impose a computational rule.',
    ],
    crossLinks: ['IRC §1363', 'IRC §1366'], formLines: ['1120S:L1'],
  }),
  {
    slug: 'irc-1365', kind: 'irc_section', citation: 'IRC §1365', jurisdiction: 'US',
    effectiveFrom: '1983-01-01', effectiveTo: null, title: 'Cross references relating to S corporation treatment',
    body: seedBody([
      'Section 1365 is a statutory index of additional cross references for S corporation treatment after the election is in effect.',
      'The cited operative provisions control the computation. Confirm the current cross-reference list against the Code before relying on this pointer.',
    ]),
    crossLinks: ['IRC §1363', 'IRC §1368'], formLines: ['1120S:L1'],
  },
  ircSeed({
    slug: 'irc-1366', section: '1366', from: '1983-01-01', title: 'Pass-thru of items to S corporation shareholders',
    paragraphs: [
      'Section 1366 requires each shareholder to take into account a pro-rata share of the S corporation nonseparately computed income or loss and separately stated items. Character is determined at the corporate level.',
      'Losses and deductions are limited by stock and debt basis under section 1366(d) and may be further limited by sections 465 and 469. Form 7203 tracks shareholder basis.',
    ],
    crossLinks: ['IRC §1367', 'IRC §1368'], formLines: ['1120S:K1', '7203:L1'],
  }),
  ircSeed({
    slug: 'irc-1367', section: '1367', from: '1983-01-01', title: 'Adjustments to basis of stock of S corporation shareholders',
    paragraphs: [
      'Section 1367 increases stock basis for income items and decreases basis, but not below zero, for distributions, nondeductible expenses, and loss items, in the statutory order. Debt basis is reduced only after stock basis is exhausted.',
      'Basis adjustments are generally made as of the close of the year, with special rules for terminated interests. Ordering affects the taxability of distributions under section 1368.',
    ],
    crossLinks: ['IRC §1366', 'IRC §1368'], formLines: ['7203:L1'],
  }),
  ircSeed({
    slug: 'irc-1368', section: '1368', from: '1983-01-01', title: 'Distributions by S corporations',
    paragraphs: [
      'Section 1368 provides that distributions by an S corporation without accumulated earnings and profits are tax-free to the extent of stock basis and capital gain thereafter. Corporations with AE&P apply the AAA ordering rules.',
      'AAA, PTI, and AE&P ordering determine whether a distribution is tax-free, dividend, or capital gain. Form 1120-S Schedule M-2 reports AAA and related accounts.',
    ],
    crossLinks: ['IRC §1367', 'IRC §301'], formLines: ['1120S:M2'],
  }),
  ircSeed({
    slug: 'irc-6662', section: '6662', from: '1989-01-01', title: 'Accuracy-related penalty on underpayments',
    paragraphs: [
      'Section 6662 imposes an accuracy-related penalty on underpayments attributable to negligence, substantial understatement, substantial valuation misstatement, and certain other listed items. The usual rate is 20 percent, with 40 percent for specified items.',
      'Substantial-authority and reasonable-basis-plus-disclosure defenses interact with section 6694 preparer standards. Reasonable cause and good faith under section 6664 can abate the penalty.',
    ],
    crossLinks: ['IRC §6694', 'Treas. Reg. §1.6662-3'], formLines: ['1040:PREPARER'],
  }),
  ircSeed({
    slug: 'irc-6694', section: '6694', from: '1976-01-01', title: 'Understatement of taxpayer liability by tax return preparer',
    paragraphs: [
      'Section 6694 penalizes a tax return preparer for an understatement due to an unreasonable position. A non-tax-shelter position generally needs substantial authority, or a reasonable basis with adequate disclosure.',
      'Willful or reckless conduct carries a higher penalty. Circular 230 section 10.34 is the related practice standard. Form 8275 / 8275-R is the disclosure mechanism.',
    ],
    crossLinks: ['IRC §6662', 'Circular 230 §10.34'], formLines: ['8275:L1', '1040:PREPARER'],
  }),
  ircSeed({
    slug: 'irc-7216', section: '7216', from: '1971-01-01', title: 'Disclosure or use of information by preparers of returns',
    paragraphs: [
      'Section 7216 makes it a misdemeanor for a tax return preparer to knowingly or recklessly disclose or use tax return information for a purpose other than preparing the return, unless an exception or valid consent applies.',
      'Treas. Reg. §301.7216-3 prescribes consent content and formatting, including prohibitions on conditioning preparation on consent. Civil penalties under section 6713 operate in parallel.',
    ],
    crossLinks: ['Treas. Reg. §301.7216-3', 'IRC §6713'], formLines: ['1040:PREPARER'],
  }),
];

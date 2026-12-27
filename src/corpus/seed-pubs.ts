/**
 * IRS Publication reference summaries. Non-binding administrative guidance. CPA REVIEW ITEM.
 */
import { POST_PUB_535_YEARS, seedBody } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';
import { oasdiWageBaseSentence } from './statutory-figures.ts';

function pub(spec: {
  slug: string;
  citation: string;
  title: string;
  paragraphs: readonly string[];
  extra?: Partial<SeedTemplate>;
}): SeedTemplate {
  return {
    slug: spec.slug, kind: 'irs_pub', citation: spec.citation, jurisdiction: 'US',
    effectiveFrom: '2022-01-01', effectiveTo: null, title: spec.title,
    body: seedBody(spec.paragraphs),
    ...(spec.extra ?? {}),
  };
}

/** High-frequency IRS Publications used in CPA practice. */
export const SEED_PUBS: readonly SeedTemplate[] = [
  pub({ slug: 'pub-15', citation: 'IRS Pub. 15', title: 'Employer Tax Guide (Circular E)', extra: { formLines: ['941:L1', 'W2:L1'] }, paragraphs: [
    'Publication 15 (Circular E) is the IRS employer guide to withholding, depositing, and reporting federal income tax, social security, and Medicare tax, and to FUTA. It is updated annually.',
    `Use the publication year matching the payroll year. Pub 15-T supplies the computational withholding methods. ${oasdiWageBaseSentence()}`,
  ] }),
  pub({ slug: 'pub-15t', citation: 'IRS Pub. 15-T', title: 'Federal Income Tax Withholding Methods', extra: { formLines: ['W4:L1'] }, paragraphs: [
    'Publication 15-T provides the percentage-method and wage-bracket withholding methods for use with Form W-4, including the 2020-and-later Form W-4 steps.',
    'Employers use Pub 15-T with Pub 15. Computational tables are year-specific.',
  ] }),
  pub({ slug: 'pub-17', citation: 'IRS Pub. 17', title: 'Your Federal Income Tax (For Individuals)', extra: { formLines: ['1040:L1'] }, paragraphs: [
    'Publication 17 is the annual plain-language guide to Form 1040 for individuals, covering filing status, income, adjustments, deductions, and credits.',
    'It is a secondary administrative summary. The Code, regulations, and form instructions control if they differ.',
  ] }),
  pub({ slug: 'pub-334', citation: 'IRS Pub. 334', title: 'Tax Guide for Small Business', extra: { formLines: ['1040-SCH-C:L1'] }, paragraphs: [
    'Publication 334 explains federal income tax rules for sole proprietors filing Schedule C, including income, expenses, self-employment tax, and recordkeeping.',
    'After the IRS discontinued Publication 535, many business-expense topics previously summarized there are covered in Pub 334 and other topical publications.',
  ] }),
  pub({ slug: 'pub-463', citation: 'IRS Pub. 463', title: 'Travel, Gift, and Car Expenses', extra: { formLines: ['1040-SCH-C:L9', '2106:L1'] }, paragraphs: [
    'Publication 463 summarizes deductible travel, gift, and car expenses and the section 274 substantiation rules, including standard mileage rates that are announced separately each year.',
    'Mileage rates are year-specific administrative figures. Confirm the notice for the research year.',
  ] }),
  pub({ slug: 'pub-501', citation: 'IRS Pub. 501', title: 'Dependents, Standard Deduction, and Filing Information', extra: { formLines: ['1040:L12'] }, paragraphs: [
    'Publication 501 covers filing requirements, filing status, dependents, and the standard deduction. Standard-deduction amounts are inflation-adjusted annually.',
    'Use the publication and inflation Revenue Procedure for the research year. Do not carry prior-year standard-deduction amounts forward.',
  ] }),
  pub({ slug: 'pub-525', citation: 'IRS Pub. 525', title: 'Taxable and Nontaxable Income', extra: { formLines: ['1040:L8'] }, paragraphs: [
    'Publication 525 summarizes items that are taxable or nontaxable, including wages, fringe benefits, recoveries, and miscellaneous income items reported on Form 1040.',
    'It is a topical summary. Statutory exclusions in the Code control.',
  ] }),
  pub({ slug: 'pub-527', citation: 'IRS Pub. 527', title: 'Residential Rental Property', extra: { formLines: ['1040-SCH-E:L3'] }, paragraphs: [
    'Publication 527 covers rental income and expenses, depreciation of residential rental property, and the vacation-home rules of section 280A.',
    'Passive-activity limits under section 469 often apply to rental losses and are summarized only briefly in the publication.',
  ] }),
  pub({ slug: 'pub-535', citation: 'IRS Pub. 535', title: 'Business Expenses (discontinued after 2022)', extra: { years: [2022], formLines: ['1040-SCH-C:L28'] }, paragraphs: [
    'Publication 535 historically summarized deductible business expenses. The IRS discontinued Pub 535 after the 2022 edition. Later-year research should use Pub 334, Pub 463, Pub 946, and the Code and regulations.',
    'A TY2023 or later memo should not treat Pub 535 as current administrative guidance.',
  ] }),
  pub({ slug: 'pub-535-obsolete', citation: 'IRS Pub. 535', title: 'Business Expenses (obsolete after 2022)', extra: {
    years: POST_PUB_535_YEARS, citatorStatus: 'obsoleted', supersededBy: 'IRS Pub. 334',
    citatorNotes: 'IRS discontinued Publication 535 after 2022. CPA REVIEW ITEM.', formLines: ['1040-SCH-C:L28'],
  }, paragraphs: [
    'Publication 535 is obsolete for tax years after 2022. The IRS no longer publishes it. Citing Pub 535 as current authority for TY2023-TY2026 is a citator defect.',
    'Use Pub 334, Pub 463, Pub 946, and primary Code/regulation authority instead.',
  ] }),
  pub({ slug: 'pub-541', citation: 'IRS Pub. 541', title: 'Partnerships', extra: { formLines: ['1065:L1'] }, paragraphs: [
    'Publication 541 summarizes partnership filing, partner basis, distributions, and allocations. It is a starting summary for Form 1065 practice.',
    'Sections 704, 722, 731, and 752 and the regulations control allocation and liability questions.',
  ] }),
  pub({ slug: 'pub-542', citation: 'IRS Pub. 542', title: 'Corporations', extra: { formLines: ['1120:L1'] }, paragraphs: [
    'Publication 542 summarizes federal income tax rules for C corporations, including formation, distributions, and filing. S corporation rules are covered mainly in the Form 1120-S instructions and sections 1361-1379.',
    'Entity classification remains governed by the check-the-box regulations.',
  ] }),
  pub({ slug: 'pub-550', citation: 'IRS Pub. 550', title: 'Investment Income and Expenses', extra: { formLines: ['1040-SCH-D:L1', '8949:L1'] }, paragraphs: [
    'Publication 550 covers interest, dividends, capital gains and losses, wash sales, and investment expenses. Capital-gain rate categories, including unrecaptured section 1250 gain, are summarized here.',
    'Wash-sale and basis rules are statutory (sections 1091 and 1012) and control over the publication summary.',
  ] }),
  pub({ slug: 'pub-590a', citation: 'IRS Pub. 590-A', title: 'Contributions to Individual Retirement Arrangements', extra: { formLines: ['1040:L20', '8606:L1'] }, paragraphs: [
    'Publication 590-A covers IRA contribution limits, deductibility, Roth eligibility, and rollover contribution rules. Limits are inflation-adjusted.',
    'Use the 590-A edition for the contribution year. Distribution rules are in Pub 590-B.',
  ] }),
  pub({ slug: 'pub-590b', citation: 'IRS Pub. 590-B', title: 'Distributions from Individual Retirement Arrangements', extra: { formLines: ['1040:L4B', '5329:L1'] }, paragraphs: [
    'Publication 590-B covers IRA distributions, required minimum distributions, Roth qualified distributions, and reporting. RMD ages and tables have been amended by recent legislation.',
    'Confirm RMD age and life-expectancy tables for the research year.',
  ] }),
  pub({ slug: 'pub-946', citation: 'IRS Pub. 946', title: 'How To Depreciate Property', extra: { formLines: ['4562:L1'] }, paragraphs: [
    'Publication 946 explains MACRS, section 179, listed property, and bonus depreciation in administrative form, with the MACRS tables.',
    'Bonus percentages and section 179 caps are year-specific. Confirm placed-in-service-year figures against the Code and annual guidance.',
  ] }),
];

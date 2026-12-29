/**
 * IRS administrative guidance, Circular 230, and inflation-adjustment Revenue Procedures.
 * CPA REVIEW ITEM.
 */
import { seedBody } from './seed-expand.ts';
import { ty2025StandardDeductionSentence, ty2026StandardDeductionSentence } from './statutory-figures.ts';
import type { SeedTemplate } from './seed-expand.ts';

/** Year-specific inflation Revenue Procedures plus standing IRS administrative authorities. */
export const SEED_IRS: readonly SeedTemplate[] = [
  {
    slug: 'rev-proc-2021-45', kind: 'rev_proc', citation: 'Rev. Proc. 2021-45', jurisdiction: 'US',
    years: [2022], effectiveFrom: '2022-01-01', effectiveTo: '2022-12-31',
    title: 'Inflation-adjusted items for tax year 2022',
    body: seedBody([
      'Rev. Proc. 2021-45 sets forth inflation-adjusted items for taxable years beginning in 2022, including tax-rate tables, standard deduction amounts, and numerous Code thresholds determined under section 1(f).',
      'Dollar figures in this Revenue Procedure apply to TY2022. Later years are governed by later inflation Revenue Procedures. CPA REVIEW ITEM: confirm each figure against the official IRB text before relying on a number.',
    ]),
    crossLinks: ['IRC §1', 'IRC §63'], formLines: ['1040:L12'],
  },
  {
    slug: 'rev-proc-2022-38', kind: 'rev_proc', citation: 'Rev. Proc. 2022-38', jurisdiction: 'US',
    years: [2023], effectiveFrom: '2023-01-01', effectiveTo: '2023-12-31',
    title: 'Inflation-adjusted items for tax year 2023',
    body: seedBody([
      'Rev. Proc. 2022-38 sets forth inflation-adjusted items for taxable years beginning in 2023. It is the annual inflation Revenue Procedure for TY2023, not for TY2022 or TY2024.',
      'CPA REVIEW ITEM: confirm each figure against the official IRB text before relying on a number.',
    ]),
    crossLinks: ['IRC §1', 'IRC §63'], formLines: ['1040:L12'],
  },
  {
    slug: 'rev-proc-2023-34', kind: 'rev_proc', citation: 'Rev. Proc. 2023-34', jurisdiction: 'US',
    years: [2024], effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31',
    title: 'Inflation-adjusted items for tax year 2024',
    body: seedBody([
      'Rev. Proc. 2023-34 sets forth inflation-adjusted items for taxable years beginning in 2024, including rate tables, standard deductions, and other indexed Code amounts.',
      'CPA REVIEW ITEM: confirm each figure against the official IRB text before relying on a number.',
    ]),
    crossLinks: ['IRC §1', 'IRC §179'], formLines: ['1040:L12', '4562:L12'],
  },
  {
    slug: 'rev-proc-2024-40', kind: 'rev_proc', citation: 'Rev. Proc. 2024-40', jurisdiction: 'US',
    years: [2025], effectiveFrom: '2025-01-01', effectiveTo: '2025-12-31',
    title: 'Inflation-adjusted items for tax year 2025',
    body: seedBody([
      'Rev. Proc. 2024-40 sets forth inflation-adjusted items for taxable years beginning in 2025. It does not govern TY2026. TY2026 inflation adjustments are published in Rev. Proc. 2025-32. P.L. 119-21 (OBBBA) later modified certain TY2025 amounts.',
      `${ty2025StandardDeductionSentence()} CPA REVIEW ITEM: confirm each TY2025 figure against the statutory truth pack before relying on a number.`,
    ]),
    crossLinks: ['IRC §179', 'IRC §199A', 'Rev. Proc. 2025-32'],
    formLines: ['1040:L12', '4562:L12'],
    citatorStatus: 'modified',
    supersededBy: 'Rev. Proc. 2025-32',
    citatorNotes: 'Rev. Proc. 2025-32 modifies certain sections of Rev. Proc. 2024-40. TY2025 inflation items remain a CPA REVIEW ITEM.',
  },
  {
    slug: 'rev-proc-2025-32', kind: 'rev_proc', citation: 'Rev. Proc. 2025-32', jurisdiction: 'US',
    years: [2026], effectiveFrom: '2026-01-01', effectiveTo: '2026-12-31',
    title: 'Inflation-adjusted items for tax year 2026',
    body: seedBody([
      'Rev. Proc. 2025-32 sets forth inflation-adjusted items for taxable years beginning in 2026 and modifies certain sections of Rev. Proc. 2024-40 to reflect Public Law 119-21. It is the TY2026 inflation Revenue Procedure.',
      `${ty2026StandardDeductionSentence()} CPA REVIEW ITEM: confirm each TY2026 figure against the statutory truth pack. Do not copy TY2025 amounts onto a TY2026 return.`,
    ]),
    crossLinks: ['IRC §1', 'IRC §63', 'Rev. Proc. 2024-40'],
    formLines: ['1040:L12', '1040:L13'],
  },
  {
    slug: 'rev-rul-2000-24', kind: 'rev_rul', citation: 'Rev. Rul. 2000-24', jurisdiction: 'US',
    effectiveFrom: '2000-05-08', effectiveTo: null, title: 'Medical conference expenses as medical care',
    body: seedBody([
      'Rev. Rul. 2000-24 holds that amounts paid for admission and transportation to a medical conference relating to the chronic disease of the taxpayer, spouse, or dependent may be deductible medical-care expenses if the conference is primarily for and essential to medical care.',
      'Meals and lodging at the conference are not deductible as medical care. The ruling does not convert ordinary business-education costs into medical expenses.',
    ]),
    crossLinks: ['IRC §213'], formLines: ['1040-SCH-A:L1'],
  },
  {
    slug: 'rev-rul-99-5', kind: 'rev_rul', citation: 'Rev. Rul. 99-5', jurisdiction: 'US',
    effectiveFrom: '1999-01-01', effectiveTo: null, title: 'Conversion of disregarded entity to partnership',
    body: seedBody([
      'Rev. Rul. 99-5 describes the federal tax consequences when a disregarded entity becomes a partnership because a second owner acquires an interest, either by purchase from the owner or by contribution to the entity.',
      'The ruling supplies the deemed sale or contribution constructs used to determine basis and holding period. Classification remains governed by the check-the-box regulations.',
    ]),
    crossLinks: ['Treas. Reg. §301.7701-3'], formLines: ['1065:L1'],
  },
  {
    slug: 'notice-2018-76', kind: 'irs_notice', citation: 'Notice 2018-76', jurisdiction: 'US',
    effectiveFrom: '2018-11-26', effectiveTo: null, title: 'Initial guidance on the section 163(j) limitation',
    body: seedBody([
      'Notice 2018-76 announced intended regulations under section 163(j) after TCJA, including definitions of interest, the treatment of passthrough entities, and elections for real-property and farming trades or businesses.',
      'Final and subsequent proposed regulations later refined these rules. Use the Notice as historical administrative guidance and confirm the regulations in force for the research year.',
    ]),
    crossLinks: ['IRC §163(j)', 'Treas. Reg. §1.163(j)-1'], formLines: ['8990:L1'],
    citatorStatus: 'modified',
    citatorNotes: 'Subsequent section 163(j) regulations refined the Notice 2018-76 framework. CPA REVIEW ITEM.',
  },
  {
    slug: 'circ-10-22', kind: 'circular_230', citation: 'Circular 230 §10.22', jurisdiction: 'US',
    effectiveFrom: '2014-06-12', effectiveTo: null, title: 'Diligence as to accuracy',
    body: seedBody([
      'Circular 230 §10.22 requires a practitioner to exercise due diligence in preparing or assisting in the preparation of returns and other papers relating to IRS matters, and in determining the correctness of oral or written representations to the IRS or to clients.',
      'A practitioner may rely on another person work product only with reasonable care. This is a practice standard, distinct from the section 6694 penalty.',
    ]),
    crossLinks: ['Circular 230 §10.34'], formLines: ['1040:PREPARER'],
  },
  {
    slug: 'circ-10-34', kind: 'circular_230', citation: 'Circular 230 §10.34', jurisdiction: 'US',
    effectiveFrom: '2014-06-12', effectiveTo: null, title: 'Standards with respect to tax returns and documents',
    body: seedBody([
      'Circular 230 §10.34 sets practitioner standards for tax returns, affidavits, and other documents submitted to the IRS, including the prohibition on signing a return that contains an unreasonable position as defined by the regulation.',
      'The section coordinates with IRC §6694. Disclosure and reasonable-basis concepts in the regulation track the statutory preparer standards.',
    ]),
    crossLinks: ['IRC §6694', 'Circular 230 §10.22'], formLines: ['1040:PREPARER'],
  },
  {
    slug: 'circ-10-35', kind: 'circular_230', citation: 'Circular 230 §10.35', jurisdiction: 'US',
    effectiveFrom: '2014-06-12', effectiveTo: null, title: 'Competence',
    body: seedBody([
      'Circular 230 §10.35 requires a practitioner to possess the necessary competence to engage in practice before the IRS. Competence may be acquired through consultation or study during the engagement.',
      'The 2014 revisions replaced the former covered-opinion rules. Competence is now a standalone practice duty.',
    ]),
    crossLinks: ['Circular 230 §10.22'], formLines: ['1040:PREPARER'],
  },
  {
    slug: 'circ-10-37', kind: 'circular_230', citation: 'Circular 230 §10.37', jurisdiction: 'US',
    effectiveFrom: '2014-06-12', effectiveTo: null, title: 'Requirements for written tax advice',
    body: seedBody([
      'Circular 230 §10.37 requires a practitioner giving written federal tax advice to base the advice on reasonable factual and legal assumptions, consider all relevant facts, and not take into account the possibility that a return will not be audited.',
      'The practitioner must not rely on unreasonable representations and must consider the scope of the engagement. These rules apply to written advice, not only to formal opinions.',
    ]),
    crossLinks: ['Circular 230 §10.22', 'Circular 230 §10.34'], formLines: ['1040:PREPARER'],
  },
  {
    slug: 'notice-2008-1', kind: 'irs_notice', citation: 'Notice 2008-1', jurisdiction: 'US',
    effectiveFrom: '2008-01-01', effectiveTo: null,
    title: 'Special rules for health insurance costs of 2-percent shareholder-employees of S corporations',
    body: seedBody([
      'Notice 2008-1 provides that accident and health insurance premiums paid or reimbursed by an S corporation for a more-than-2-percent shareholder-employee are deductible by the S corporation and reportable in Form W-2 Box 1, while exempt from FICA and FUTA under a plan for employees generally.',
      'To claim the section 162(l) above-the-line deduction, the plan must be established under the S corporation business and reported on the shareholder-employee Form W-2.',
    ]),
    crossLinks: ['IRC §1372', 'IRC §162'], formLines: ['1120S:L7', 'W2:BOX1', 'W2:BOX14', '1040-SCH1:L17'],
  },
];

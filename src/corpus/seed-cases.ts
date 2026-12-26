/**
 * Landmark tax cases. Reporter citations are the official public-domain cites.
 * CPA REVIEW ITEM — summaries are not the opinions.
 */
import { seedBody } from './seed-expand.ts';
import type { SeedTemplate } from './seed-expand.ts';

/** SCOTUS and Circuit tax cases commonly cited in CPA memos. */
export const SEED_CASES: readonly SeedTemplate[] = [
  {
    slug: 'cohan-39-f2d-540', kind: 'federal_appellate', citation: '39 F.2d 540', jurisdiction: 'US',
    effectiveFrom: '1930-03-03', effectiveTo: null,
    title: 'Cohan v. Commissioner, 39 F.2d 540 (2d Cir. 1930)',
    body: seedBody([
      'Cohan v. Commissioner, 39 F.2d 540 (2d Cir. 1930), is a Second Circuit decision, not a Tax Court memorandum. The Board of Tax Appeals was not renamed the Tax Court until 1942. The case is commonly cited for the rule that a court may estimate deductible expenses when the taxpayer proves that some deductible amount was spent but records are incomplete, bearing heavily on the taxpayer whose inexactitude is of his own making.',
      'Congress later imposed strict substantiation in section 274(d) for travel, meals, gifts, and listed property. Cohan estimation does not override section 274(d). The opinion remains a leading ordinary-and-necessary / substantiation authority outside that statutory bar.',
    ]),
    crossLinks: ['IRC §162', 'IRC §274'], formLines: ['1040-SCH-C:L28'],
    citatorStatus: 'modified',
    citatorNotes: 'Section 274(d) displaces Cohan estimation for expenses subject to strict substantiation. CPA REVIEW ITEM.',
  },
  {
    slug: 'welch-290-us-111', kind: 'supreme_court', citation: '290 U.S. 111', jurisdiction: 'US',
    effectiveFrom: '1933-11-06', effectiveTo: null,
    title: 'Welch v. Helvering, 290 U.S. 111 (1933)',
    body: seedBody([
      'Welch v. Helvering, 290 U.S. 111 (1933), is the Supreme Court decision holding that payments made to enhance reputation and credit, even if ordinary in the colloquial sense, may still be capital rather than currently deductible business expenses.',
      'The opinion is the classic statement that ordinary and necessary are distinct requirements under the predecessor of section 162, and that the Commissioner determination is presumed correct.',
    ]),
    crossLinks: ['IRC §162', 'IRC §263'], formLines: ['1040-SCH-C:L28'],
  },
  {
    slug: 'indopco-503-us-79', kind: 'supreme_court', citation: '503 U.S. 79', jurisdiction: 'US',
    effectiveFrom: '1992-02-26', effectiveTo: null,
    title: 'INDOPCO, Inc. v. Commissioner, 503 U.S. 79 (1992)',
    body: seedBody([
      'INDOPCO, Inc. v. Commissioner, 503 U.S. 79 (1992), held that investment-banking and legal fees incurred in a friendly acquisition that produced significant long-term benefits had to be capitalized.',
      'Later regulations under sections 263 and 263A refined capitalization of transaction costs. INDOPCO remains the leading Supreme Court discussion of future-benefit capitalization, read together with those regulations.',
    ]),
    crossLinks: ['IRC §263', 'Treas. Reg. §1.263(a)-4'], formLines: ['1120:L26'],
    citatorStatus: 'modified',
    citatorNotes: 'Subsequent capitalization regulations refine INDOPCO future-benefit analysis. CPA REVIEW ITEM.',
  },
  {
    slug: 'groetzinger-480-us-23', kind: 'supreme_court', citation: '480 U.S. 23', jurisdiction: 'US',
    effectiveFrom: '1987-02-24', effectiveTo: null,
    title: 'Commissioner v. Groetzinger, 480 U.S. 23 (1987)',
    body: seedBody([
      'Commissioner v. Groetzinger, 480 U.S. 23 (1987), held that a full-time gambler who gambled for his own account could be engaged in a trade or business. The Court required continuity and regularity, and held that offering goods or services to others is not indispensable.',
      'The case is frequently cited when distinguishing a trade or business from investment activity or a hobby, alongside sections 162 and 183.',
    ]),
    crossLinks: ['IRC §162', 'IRC §183'], formLines: ['1040-SCH-C:L1'],
  },
  {
    slug: 'gregory-293-us-465', kind: 'supreme_court', citation: '293 U.S. 465', jurisdiction: 'US',
    effectiveFrom: '1935-01-07', effectiveTo: null,
    title: 'Gregory v. Helvering, 293 U.S. 465 (1935)',
    body: seedBody([
      'Gregory v. Helvering, 293 U.S. 465 (1935), held that a reorganization undertaken solely to disguise a dividend, with no business or corporate purpose, was not a reorganization within the statute even if the formal steps were followed.',
      'The case is the foundation of the business-purpose and substance-over-form doctrines in federal tax law. It is frequently paired with later economic-substance authorities, including section 7701(o).',
    ]),
    crossLinks: ['IRC §368', 'IRC §7701(o)'], formLines: ['1120:L1A'],
  },
];

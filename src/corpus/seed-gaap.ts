/**
 * Metadata-only citation index for FASB ASC, AICPA AU-C/AR-C, and GASB.
 * Copyrighted standard text is not bundled. CPA REVIEW ITEM.
 * Licensed users may import a local pack with license LicenseRef-UserProvided.
 */
import type { SeedTemplate } from './seed-expand.ts';

const METADATA_NOTICE =
  'Metadata-only citation index. CPA REVIEW ITEM. Copyrighted FASB, AICPA, and GASB standard text is not bundled, scraped, or redistributed. This record stores the identifier, title, and applicability metadata only. Licensed users may import a local pack (license LicenseRef-UserProvided, redistributable false). Full text is not in this corpus.';

function meta(spec: {
  slug: string;
  kind: SeedTemplate['kind'];
  citation: string;
  title: string;
  topics: string;
}): SeedTemplate {
  return {
    slug: spec.slug,
    kind: spec.kind,
    citation: spec.citation,
    jurisdiction: 'US',
    effectiveFrom: '1973-01-01',
    effectiveTo: null,
    title: spec.title,
    body: `${METADATA_NOTICE}\n\nIdentifier: ${spec.citation}. Title: ${spec.title}. Topics: ${spec.topics}. Binding status: reference_only.`,
    contentKind: 'metadata_only',
    cpaReviewRequired: true,
    temporalScope: 'standing',
  };
}

/** Core ASC topics, AICPA assurance / SSARS sections, and GASB identifiers. */
export const SEED_GAAP: readonly SeedTemplate[] = [
  meta({ slug: 'asc-606', kind: 'gaap_asc', citation: 'ASC 606', title: 'Revenue from Contracts with Customers', topics: '606-10 recognition model' }),
  meta({ slug: 'asc-842', kind: 'gaap_asc', citation: 'ASC 842', title: 'Leases', topics: '842-20 lessee; 842-30 lessor' }),
  meta({ slug: 'asc-740', kind: 'gaap_asc', citation: 'ASC 740', title: 'Income Taxes', topics: '740-10 current and deferred tax' }),
  meta({ slug: 'asc-326', kind: 'gaap_asc', citation: 'ASC 326', title: 'Financial Instruments — Credit Losses', topics: '326-20 CECL' }),
  meta({ slug: 'asc-805', kind: 'gaap_asc', citation: 'ASC 805', title: 'Business Combinations', topics: '805-10 acquisition method' }),
  meta({ slug: 'auc-200', kind: 'aicpa_standard', citation: 'AU-C §200', title: 'Overall Objectives of the Independent Auditor', topics: 'AU-C 200' }),
  meta({ slug: 'auc-315', kind: 'aicpa_standard', citation: 'AU-C §315', title: 'Understanding the Entity and Assessing Risks of Material Misstatement', topics: 'AU-C 315' }),
  meta({ slug: 'auc-330', kind: 'aicpa_standard', citation: 'AU-C §330', title: 'Performing Audit Procedures in Response to Assessed Risks', topics: 'AU-C 330' }),
  meta({ slug: 'auc-500', kind: 'aicpa_standard', citation: 'AU-C §500', title: 'Audit Evidence', topics: 'AU-C 500' }),
  meta({ slug: 'arc-70', kind: 'aicpa_standard', citation: 'AR-C §70', title: 'Preparation of Financial Statements', topics: 'AR-C 70' }),
  meta({ slug: 'arc-80', kind: 'aicpa_standard', citation: 'AR-C §80', title: 'Compilation Engagements', topics: 'AR-C 80' }),
  meta({ slug: 'arc-90', kind: 'aicpa_standard', citation: 'AR-C §90', title: 'Review of Financial Statements', topics: 'AR-C 90' }),
  meta({ slug: 'gasb-34', kind: 'gasb_standard', citation: 'GASB 34', title: 'Basic Financial Statements—and Management\'s Discussion and Analysis—for State and Local Governments', topics: 'GASB 34' }),
  meta({ slug: 'gasb-87', kind: 'gasb_standard', citation: 'GASB 87', title: 'Leases', topics: 'GASB 87' }),
];

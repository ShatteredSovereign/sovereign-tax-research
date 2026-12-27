/**
 * Primary-authority corpus barrel export.
 */
export {
  AUTHORITY_KINDS,
  CITATOR_STATUSES,
  CONTENT_KINDS,
  type AuthorityInput,
  type AuthorityKind,
  type AuthorityRecord,
  type CitatorStatus,
  type ContentKind,
  type CorpusImportFailure,
  type CorpusImportReport,
  type CorpusSearchOptions,
  type CorpusSearchResult,
  type ImportLimits,
} from './types.ts';
export { baseCitation, normalizeCitation, normalizeFormLine } from './normalize.ts';
export { Bm25Index, findAuthoritiesForFormLine, tokenizeText } from './bm25.ts';
export {
  buildAuthorityRecord,
  detectPackFormat,
  loadCorpusPackFile,
  parseCorpusPackJson,
  parseCorpusPackXml,
} from './importer.ts';
export { SEED_AUTHORITIES } from './seed.ts';
export {
  BINDING_AUTHORITY_LABEL,
  BINDING_IN_CIRCUIT_LABEL,
  BINDING_NATIONWIDE_LABEL,
  IRS_PUB_NON_BINDING_LABEL,
  PROPOSED_REG_LABEL,
  authorityBindingClass,
  authorityBindingLabel,
  isProposedTreasuryReg,
  type AuthorityBindingClass,
} from './types.ts';
export { recordMatchesCitation } from './normalize.ts';
export { CorpusStore } from './store.ts';
export { US_JURISDICTIONS, assertJurisdiction, isSupportedJurisdiction } from './jurisdictions.ts';
export { defaultCitatorStatus, isCitatorStatus, isCitatorWarning, isFailClosedCitator } from './types.ts';
export { DEFAULT_IMPORT_LIMITS, resolveImportLimits } from './limits.ts';
export { streamNdjsonPack, streamXmlPack } from './stream-import.ts';
export { expandTaxSynonyms } from './synonyms.ts';
export { buildCorpusPack, parseEcfrTitle26, parseUslmTitle26, type PackManifest, type PackSourceKind } from './pack-builder/index.ts';
export { appliesToTaxYear, legacyScope } from './temporal.ts';
export { isSqliteAvailable, setSqliteDisabledForTests } from './sqlite-store.ts';
export { loadDirectoryPack, writeDirectoryPack } from './pack-dir.ts';
export { formatUsdFromCents, TY2025_STANDARD_DEDUCTION_CENTS, TY2026_STANDARD_DEDUCTION_CENTS } from './statutory-figures.ts';

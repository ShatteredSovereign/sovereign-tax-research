/**
 * Primary-authority corpus barrel export.
 */
export {
  AUTHORITY_KINDS,
  type AuthorityInput,
  type AuthorityKind,
  type AuthorityRecord,
  type CorpusImportReport,
  type CorpusSearchOptions,
  type CorpusSearchResult,
} from './types.ts';
export { baseCitation, normalizeCitation, normalizeFormLine } from './normalize.ts';
export { Bm25Index, findAuthoritiesForFormLine, tokenizeText } from './bm25.ts';
export {
  buildAuthorityRecord,
  loadCorpusPackFile,
  parseCorpusPackJson,
  parseCorpusPackXml,
} from './importer.ts';
export { SEED_AUTHORITIES } from './seed.ts';
export { CorpusStore } from './store.ts';

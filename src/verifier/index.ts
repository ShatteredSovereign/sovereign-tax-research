/**
 * Deterministic citation verifier barrel export.
 */
export type {
  CitationFinding,
  CitationStatus,
  ExtractedCitation,
  MemoVerificationResult,
} from './types.ts';
export { extractCitations } from './extract.ts';
export { verifyMemoCitations } from './verify.ts';

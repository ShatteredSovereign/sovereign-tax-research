/**
 * sovereign.module.v1 manifest, onboarding tutorial steps, and storage path resolver.
 */
import { dirname, join } from 'node:path';
import { assertInsideRoot, assertSafeId, ensureSafeDir } from '../core/index.ts';
import {
  SOVEREIGN_MODULE_CONTRACT,
  TAX_RESEARCH_CONTRACT_TAG,
  type ModuleManifest,
  type SuiteContextState,
  type TutorialStep,
} from './types.ts';

/** Per-module interactive walkthrough steps (replayable anytime via Replay Tutorial). */
export const TAX_RESEARCH_TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'search-corpus',
    title: '1. Search Public-Domain Primary Authority',
    body: 'Query IRC sections, Treasury Regulations, IRS Rulings, Tax Court cases, and Louisiana statutes offline with BM25 and automatic citation normalization (IRC 179 = §179 = 26 U.S.C. 179).',
    selector: '#search-input',
  },
  {
    id: 'verify-memo',
    title: '2. Deterministic Citation Verification',
    body: 'Paste any draft research memo or BYOK AI synthesis to verify every citation verbatim against the local corpus. Hallucinated or stale tax-year citations fail closed.',
    selector: '#verifier-panel',
  },
  {
    id: 'client-bookmarks',
    title: '3. Client-Pinned Bookmarks & Carryforward',
    body: 'Pin authorities directly to a client file with preparer notes ("what we did & why") and carry them forward next year with automatic SHA-256 law-change alerts.',
    selector: '#bookmarks-panel',
  },
  {
    id: 'partner-playbooks',
    title: '4. Multi-Partner Playbooks & Staff Debate',
    body: 'Resolve Firm Mandatory rules, per-Signing-Partner playbooks, and Client Overrides. Staff can attach counter-citations and flag Needs Review; updates supersede without overwriting.',
    selector: '#playbooks-panel',
  },
];

/** Canonical module manifest exported for sovereign-accounting bolt-in discovery. */
export const TAX_RESEARCH_MANIFEST: ModuleManifest = {
  contract: SOVEREIGN_MODULE_CONTRACT,
  moduleContractTag: TAX_RESEARCH_CONTRACT_TAG,
  id: 'tax-research',
  name: 'Tax Research',
  version: '0.2.0',
  description: 'Offline primary-authority tax research engine with deterministic citation verification, client-pinned bookmarks, and per-partner playbooks.',
  required: false,
  defaultEnabled: true,
  navRoutes: ['/tax-research', '/tax-research/verifier', '/tax-research/bookmarks', '/tax-research/playbooks'],
  dataTables: [
    'tr_authorities',
    'tr_bookmarks',
    'tr_positions',
    'tr_position_replies',
    'tr_client_ownership',
  ],
  tutorialSteps: TAX_RESEARCH_TUTORIAL_STEPS,
};

function trimmedOrNull(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolve the non-destructive module data directory ('tax-research/') for standalone or bolted-in mode.
 */
export function resolveModuleDataDir(
  baseDir: string,
  context?: Pick<SuiteContextState, 'activeCompanyId' | 'activeBooksPath'>,
): string {
  const booksPath = trimmedOrNull(context?.activeBooksPath);
  if (booksPath !== null) {
    const booksParent = ensureSafeDir(dirname(booksPath));
    return ensureSafeDir(assertInsideRoot(booksParent, 'tax-research'));
  }
  const safeBase = ensureSafeDir(baseDir);
  const companyId = trimmedOrNull(context?.activeCompanyId);
  if (companyId !== null) {
    const cid = assertSafeId(companyId, 'activeCompanyId');
    return ensureSafeDir(assertInsideRoot(safeBase, join('companies', cid, 'tax-research')));
  }
  return ensureSafeDir(assertInsideRoot(safeBase, 'tax-research'));
}

/** Return a standalone default SuiteContextState when running outside sovereign-accounting. */
export function createStandaloneContext(
  companyName = 'Solo CPA Practice',
  taxYear = new Date().getUTCFullYear(),
): SuiteContextState {
  return {
    activeCompanyId: 'standalone',
    activeCompanyName: companyName,
    activeBooksPath: null,
    taxYear,
    activeSeatId: 'partner-local',
    activeSeatName: 'Local Partner',
    activeSeatRole: 'owner',
    updatedAt: new Date().toISOString(),
  };
}

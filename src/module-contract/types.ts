/**
 * sovereign.module.v1 Bolt-In Contract types for sovereign-tax-research.
 * Zero runtime dependency on sovereign-accounting; structurally identical contract.
 */

/** Canonical contract version for Sovereign Suite bolted-in modules. */
export const SOVEREIGN_MODULE_CONTRACT = 'sovereign.module.v1';

/** Module-specific contract tag for sovereign-tax-research. */
export const TAX_RESEARCH_CONTRACT_TAG = 'sovereign.tax-research.v1';

/** Module identifier inside the Sovereign suite. */
export type TaxResearchModuleId = 'tax-research';

/** Interactive walkthrough step exposed for per-module and full-suite onboarding. */
export interface TutorialStep {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly selector: string;
}

/** Declarative manifest for a bolted-in suite module. */
export interface ModuleManifest {
  readonly contract: typeof SOVEREIGN_MODULE_CONTRACT;
  readonly moduleContractTag: typeof TAX_RESEARCH_CONTRACT_TAG;
  readonly id: TaxResearchModuleId;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly required: boolean;
  readonly defaultEnabled: boolean;
  readonly navRoutes: readonly string[];
  readonly dataTables: readonly string[];
  readonly tutorialSteps: readonly TutorialStep[];
}

/** Active seat role carried on the shared top-bar context bus. */
export type ContextSeatRole =
  | 'owner'
  | 'partner'
  | 'reviewer'
  | 'staff'
  | 'bookkeeper'
  | 'readonly';

/** Shared top-bar context state passed by sovereign-accounting or created standalone. */
export interface SuiteContextState {
  readonly activeCompanyId: string;
  readonly activeCompanyName: string;
  readonly activeBooksPath: string | null;
  readonly taxYear: number;
  readonly activeSeatId: string;
  readonly activeSeatName: string;
  readonly activeSeatRole: ContextSeatRole;
  readonly updatedAt: string;
}

/** Fine-grained tax-research actions gated by seat RBAC. */
export type TaxResearchAction =
  | 'corpus:search'
  | 'corpus:import'
  | 'verifier:run'
  | 'bookmark:read'
  | 'bookmark:write'
  | 'position:read'
  | 'position:reply'
  | 'position:publish_partner'
  | 'position:publish_firm_mandatory'
  | 'ownership:assign';

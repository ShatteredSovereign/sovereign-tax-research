/**
 * sovereign.module.v1 bolt-in contract barrel export.
 */
export {
  SOVEREIGN_MODULE_CONTRACT,
  TAX_RESEARCH_CONTRACT_TAG,
  type ContextSeatRole,
  type ModuleManifest,
  type SuiteContextState,
  type TaxResearchAction,
  type TaxResearchModuleId,
  type TutorialStep,
} from './types.ts';
export {
  TAX_RESEARCH_MANIFEST,
  TAX_RESEARCH_TUTORIAL_STEPS,
  createStandaloneContext,
  resolveModuleDataDir,
} from './manifest.ts';
export { assertSeatPermission, canPerformAction } from './rbac.ts';

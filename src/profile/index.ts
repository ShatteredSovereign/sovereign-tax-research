/**
 * Shared sovereign.entity-profile.v1 barrel export.
 */
export { maskAccountNumber, maskEin, maskProfileTree, maskTin, redactTaxIds, containsRawTaxId } from './mask.ts';
export { assertSafeProfilePath, isVaultOrSecretPath } from './safe-path.ts';
export {
  assertSafeProfileLocation,
  entityProfilePath,
  loadEntityProfile,
  maskEntityProfile,
  resolveActiveClientId,
  saveEntityProfile,
} from './store.ts';
export {
  ENTITY_PROFILE_FILENAME,
  ENTITY_PROFILE_MAX_BYTES,
  ENTITY_PROFILE_SCHEMA,
  type AccountingBasis,
  type AccountingMethod,
  type EntityProfile,
  type EntityProfileWriteInput,
  type EntityType,
  type MaskedEntityProfile,
  type MaskedProfileClient,
  type MaskedStateRegistration,
  type ProfileAddress,
  type ProfileClient,
  type StateRegistration,
} from './types.ts';
export { parseEntityProfile } from './validate.ts';
export { normalizeEin, normalizeEntityType } from './shape.ts';

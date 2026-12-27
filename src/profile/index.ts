/**
 * Shared sovereign.entity-profile.v1 barrel export.
 */
export { maskEin, maskTin, redactTaxIds, containsRawTaxId } from './mask.ts';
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
  type EntityProfile,
  type EntityProfileWriteInput,
  type EntityType,
  type MaskedEntityProfile,
  type MaskedProfileClient,
  type ProfileClient,
} from './types.ts';
export { parseEntityProfile } from './validate.ts';

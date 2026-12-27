/**
 * Shared workspace entity profile (`sovereign.entity-profile.v1`).
 * Sibling Sovereign Suite modules read and write the same `entity-profile.json`.
 */

/** Canonical schema tag for the shared workspace entity profile. */
export const ENTITY_PROFILE_SCHEMA = 'sovereign.entity-profile.v1';

/** Filename of the shared workspace entity profile. */
export const ENTITY_PROFILE_FILENAME = 'entity-profile.json';

/** Hard cap for entity-profile.json reads (bytes). */
export const ENTITY_PROFILE_MAX_BYTES = 16_384;

/** Allowed legal entity types for the shared profile. */
export type EntityType =
  | 'sole_proprietorship'
  | 'partnership'
  | 'llc'
  | 'corporation'
  | 's_corporation'
  | 'nonprofit';

/** Cash or accrual books basis recorded on the shared profile. */
export type AccountingBasis = 'cash' | 'accrual';

/** One client scoped under the shared entity profile. */
export interface ProfileClient {
  readonly clientId: string;
  readonly displayName: string;
  readonly tin: string;
}

/** Shared workspace identity used to pre-fill Sovereign suite modules. */
export interface EntityProfile {
  readonly schemaVersion: typeof ENTITY_PROFILE_SCHEMA;
  readonly legalName: string;
  readonly dba: string;
  readonly ein: string;
  readonly tin: string;
  readonly entityType: EntityType;
  readonly fiscalYearEnd: string;
  readonly accountingBasis: AccountingBasis;
  readonly state: string;
  readonly parish: string;
  readonly address: string;
  readonly industry: string;
  readonly updatedAt: string;
  readonly clients: readonly ProfileClient[];
  readonly activeClientId: string;
  readonly extras: Readonly<Record<string, unknown>>;
}

/** Fields accepted when creating or updating a shared entity profile. */
export interface EntityProfileWriteInput {
  readonly legalName?: string;
  readonly dba?: string;
  readonly ein?: string;
  readonly tin?: string;
  readonly entityType?: string;
  readonly fiscalYearEnd?: string;
  readonly accountingBasis?: string;
  readonly state?: string;
  readonly parish?: string;
  readonly address?: string;
  readonly industry?: string;
  readonly clients?: readonly ProfileClient[];
  readonly activeClientId?: string;
}

/** Masked profile view safe for CLI, logs, exports, and UI JSON/HTML. */
export interface MaskedEntityProfile {
  readonly schemaVersion: typeof ENTITY_PROFILE_SCHEMA;
  readonly legalName: string;
  readonly dba: string;
  readonly maskedEin: string;
  readonly maskedTin: string;
  readonly entityType: EntityType;
  readonly fiscalYearEnd: string;
  readonly accountingBasis: AccountingBasis;
  readonly state: string;
  readonly parish: string;
  readonly address: string;
  readonly industry: string;
  readonly updatedAt: string;
  readonly clients: readonly MaskedProfileClient[];
  readonly activeClientId: string;
}

/** Masked client row for UI and CLI display. */
export interface MaskedProfileClient {
  readonly clientId: string;
  readonly displayName: string;
  readonly maskedTin: string;
}

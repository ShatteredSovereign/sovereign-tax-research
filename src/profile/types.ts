/**
 * Shared workspace entity profile (`sovereign.entity-profile.v1`).
 * Sibling Sovereign Suite modules read and write the same `entity-profile.json`.
 */

/** Canonical schema tag for the shared workspace entity profile. */
export const ENTITY_PROFILE_SCHEMA = 'sovereign.entity-profile.v1';

/** Filename of the shared workspace entity profile. */
export const ENTITY_PROFILE_FILENAME = 'entity-profile.json';

/** Hard cap for entity-profile.json reads (bytes). */
export const ENTITY_PROFILE_MAX_BYTES = 65_536;

/** Canonical legal entity types, plus estate passthrough and empty when omitted. */
export type EntityType =
  | 'sole_prop'
  | 'smllc'
  | 'partnership'
  | 's_corp'
  | 'c_corp'
  | 'llc_multi'
  | 'nonprofit'
  | 'trust'
  | 'individual'
  | 'estate'
  | '';

/** Cash, accrual, or hybrid books method recorded on the shared profile. */
export type AccountingMethod = 'cash' | 'accrual' | 'hybrid';

/** Alias kept for modules that still write `accountingBasis`. */
export type AccountingBasis = AccountingMethod;

/** Canonical postal address. A string fallback is exposed as `line1`. */
export interface ProfileAddress {
  readonly line1: string;
  readonly line2: string;
  readonly city: string;
  readonly state: string;
  readonly postalCode: string;
  readonly country: string;
}

/** One state tax or payroll registration. */
export interface StateRegistration {
  readonly state: string;
  readonly accountType: string;
  readonly accountNumber: string;
  readonly effectiveDate: string;
}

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
  readonly dbaName: string;
  readonly dba: string;
  readonly companyId: string;
  readonly clientId: string;
  readonly ein: string;
  readonly tin: string;
  readonly entityType: EntityType;
  readonly entityTypeRaw: string;
  readonly fiscalYearEnd: string;
  readonly fiscalYearStart: string;
  readonly accountingMethod: AccountingMethod;
  readonly accountingBasis: AccountingBasis;
  readonly state: string;
  readonly taxYear: number | null;
  readonly address: ProfileAddress;
  readonly addressText: string;
  readonly stateRegistrations: readonly StateRegistration[];
  readonly parish: string;
  readonly industry: string;
  readonly updatedAt: string;
  readonly clients: readonly ProfileClient[];
  readonly activeClientId: string;
  readonly extras: Readonly<Record<string, unknown>>;
}

/** Fields accepted when creating or updating a shared entity profile. */
export interface EntityProfileWriteInput {
  readonly legalName?: string;
  readonly dbaName?: string;
  readonly dba?: string;
  readonly companyId?: string;
  readonly clientId?: string;
  readonly ein?: string;
  readonly tin?: string;
  readonly entityType?: string;
  readonly fiscalYearEnd?: string;
  readonly accountingMethod?: string;
  readonly accountingBasis?: string;
  readonly state?: string;
  readonly taxYear?: number | null;
  readonly address?: string | ProfileAddress;
  readonly parish?: string;
  readonly industry?: string;
  readonly clients?: readonly ProfileClient[];
  readonly activeClientId?: string;
  readonly stateRegistrations?: readonly StateRegistration[];
}

/** Masked registration row safe for CLI, logs, exports, and UI. */
export interface MaskedStateRegistration {
  readonly state: string;
  readonly accountType: string;
  readonly maskedAccountNumber: string;
  readonly effectiveDate: string;
}

/** Masked profile view safe for CLI, logs, exports, and UI JSON/HTML. */
export interface MaskedEntityProfile {
  readonly schemaVersion: typeof ENTITY_PROFILE_SCHEMA;
  readonly legalName: string;
  readonly dbaName: string;
  readonly dba: string;
  readonly companyId: string;
  readonly clientId: string;
  readonly maskedEin: string;
  readonly maskedTin: string;
  readonly entityType: EntityType;
  readonly fiscalYearEnd: string;
  readonly accountingMethod: AccountingMethod;
  readonly accountingBasis: AccountingBasis;
  readonly state: string;
  readonly taxYear: number | null;
  readonly address: ProfileAddress;
  readonly addressText: string;
  readonly stateRegistrations: readonly MaskedStateRegistration[];
  readonly parish: string;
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

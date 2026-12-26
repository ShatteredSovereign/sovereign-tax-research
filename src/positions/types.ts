/**
 * Multi-partner ownership chain, per-partner playbooks, and versioned staff debate types.
 */

/** Three-layer tax position resolution hierarchy. */
export type PositionLayer = 'firm_mandatory' | 'partner_playbook' | 'client_override';

/** Allowed PositionLayer values (FM-026). */
export const POSITION_LAYERS: ReadonlySet<PositionLayer> = new Set([
  'firm_mandatory',
  'partner_playbook',
  'client_override',
]);

/** Immutable lifecycle status of a tax position version. */
export type PositionStatus = 'active' | 'superseded';

/** Threaded staff feedback or counter-citation on a tax position. */
export interface StaffReply {
  readonly id: string;
  readonly positionId: string;
  readonly authorId: string;
  readonly authorName: string;
  readonly createdAt: string;
  readonly body: string;
  readonly counterCitation: string | null;
  readonly flagsNeedsReview: boolean;
}

/** Versioned, never-overwritten firm, partner, or client tax position. */
export interface TaxPosition {
  readonly id: string;
  readonly topicKey: string;
  readonly layer: PositionLayer;
  readonly status: PositionStatus;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly supersededBy: string | null;
  readonly supersededReason: string | null;
  readonly changedBy: string;
  readonly changedAt: string;
  readonly partnerId: string | null;
  readonly clientId: string | null;
  readonly taxYear: number;
  readonly title: string;
  readonly stance: string;
  readonly citations: readonly string[];
  readonly needsReview: boolean;
  readonly replies: readonly StaffReply[];
}

/** Input for publishing a new tax position. */
export interface PublishPositionInput {
  readonly id?: string;
  readonly topicKey: string;
  readonly layer: PositionLayer;
  readonly partnerId?: string | null;
  readonly clientId?: string | null;
  readonly taxYear: number;
  readonly title: string;
  readonly stance: string;
  readonly citations: readonly string[];
  readonly changedBy: string;
  readonly changedAt?: string;
}

/** Input for superseding an existing active position without overwriting it. */
export interface SupersedePositionInput {
  readonly id?: string;
  readonly title?: string;
  readonly stance: string;
  readonly citations?: readonly string[];
  readonly changedBy: string;
  readonly changedAt?: string;
  readonly reason: string;
}

/** Input for posting a threaded staff reply / counter-citation. */
export interface AddStaffReplyInput {
  readonly authorId: string;
  readonly authorName: string;
  readonly body: string;
  readonly counterCitation?: string | null;
  readonly flagsNeedsReview?: boolean;
  readonly createdAt?: string;
}

/** Explicit client ownership chain (Signing Partner + assigned preparers/reviewers). */
export interface ClientOwnership {
  readonly clientId: string;
  readonly clientName: string;
  readonly signingPartnerId: string;
  readonly preparerIds: readonly string[];
  readonly reviewerIds: readonly string[];
  readonly updatedAt: string;
}

/** Link between an open return and a specific position version for stale-guidance alerts. */
export interface OpenReturnLink {
  readonly returnId: string;
  readonly clientId: string;
  readonly taxYear: number;
  readonly returnType: string;
  readonly positionId: string;
  readonly linkedAt: string;
}

/** Conflict detected when transferring a client from Partner A to Partner B. */
export interface TransferConflict {
  readonly topicKey: string;
  readonly fromPartnerId: string;
  readonly toPartnerId: string;
  readonly priorPositionId: string;
  readonly priorStance: string;
  readonly newPartnerPositionId: string;
  readonly newPartnerStance: string;
  readonly summary: string;
}

/** Stale-guidance alert emitted when an open return references a superseded position. */
export interface StaleReturnAlert {
  readonly returnId: string;
  readonly clientId: string;
  readonly taxYear: number;
  readonly returnType: string;
  readonly stalePositionId: string;
  readonly supersededByPositionId: string;
  readonly topicKey: string;
  readonly reason: string;
}

/** Effective resolved positions for a specific client under the 3-layer hierarchy. */
export interface ResolvedClientPositions {
  readonly clientId: string;
  readonly signingPartnerId: string | null;
  readonly effective: readonly TaxPosition[];
  readonly overriddenCount: number;
}

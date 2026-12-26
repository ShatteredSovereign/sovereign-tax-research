/**
 * Multi-partner positions & ownership barrel export.
 */
export {
  POSITION_LAYERS,
  type AddStaffReplyInput,
  type ClientOwnership,
  type OpenReturnLink,
  type PositionLayer,
  type PositionStatus,
  type PublishPositionInput,
  type ResolvedClientPositions,
  type StaffReply,
  type StaleReturnAlert,
  type SupersedePositionInput,
  type TaxPosition,
  type TransferConflict,
} from './types.ts';
export { detectPartnerTransferConflicts } from './ownership.ts';
export { findStaleReturnAlerts, resolveClientPositions } from './resolution.ts';
export { PositionStore } from './store.ts';

/**
 * Three-layer tax position resolution (firm_mandatory -> partner_playbook -> client_override)
 * and stale-guidance detection for open returns.
 */
import type {
  OpenReturnLink,
  ResolvedClientPositions,
  StaleReturnAlert,
  TaxPosition,
} from './types.ts';

const LAYER_PRIORITY: ReadonlyMap<TaxPosition['layer'], number> = new Map([
  ['firm_mandatory', 3],
  ['client_override', 2],
  ['partner_playbook', 1],
]);

function appliesToClient(
  pos: TaxPosition,
  clientId: string,
  signingPartnerId: string | null,
): boolean {
  if (pos.status !== 'active') return false;
  if (pos.layer === 'firm_mandatory') return true;
  if (pos.layer === 'client_override') return pos.clientId === clientId;
  return signingPartnerId !== null && pos.partnerId === signingPartnerId;
}

/**
 * Resolve effective tax positions for a client.
 * Firm mandatory compliance policies (e.g. §7216) cannot be overridden;
 * otherwise client_override takes precedence over the client's Signing Partner playbook.
 */
function pickHigherPriority(existing: TaxPosition, candidate: TaxPosition): TaxPosition {
  const curPrio = LAYER_PRIORITY.get(existing.layer) ?? 0;
  const nextPrio = LAYER_PRIORITY.get(candidate.layer) ?? 0;
  return nextPrio > curPrio ? candidate : existing;
}

/** Resolve effective 3-layer tax positions for a client. */
export function resolveClientPositions(
  clientId: string,
  signingPartnerId: string | null,
  positions: readonly TaxPosition[],
): ResolvedClientPositions {
  const byTopic = new Map<string, TaxPosition>();
  let overriddenCount = 0;
  const applicable = positions.filter((p) => appliesToClient(p, clientId, signingPartnerId));
  for (const pos of applicable) {
    const existing = byTopic.get(pos.topicKey);
    if (existing !== undefined) {
      byTopic.set(pos.topicKey, pickHigherPriority(existing, pos));
      overriddenCount += 1;
    } else {
      byTopic.set(pos.topicKey, pos);
    }
  }
  const effective = Array.from(byTopic.values()).sort((a, b) => a.topicKey.localeCompare(b.topicKey));
  return { clientId, signingPartnerId, effective, overriddenCount };
}

/**
 * Find every open return still linked to a superseded position version.
 */
export function findStaleReturnAlerts(
  openReturns: readonly OpenReturnLink[],
  positionsById: ReadonlyMap<string, TaxPosition>,
  clientId?: string,
): StaleReturnAlert[] {
  const alerts: StaleReturnAlert[] = [];
  for (const link of openReturns) {
    if (clientId !== undefined && link.clientId !== clientId) continue;
    const pos = positionsById.get(link.positionId);
    if (pos === undefined || pos.status !== 'superseded' || pos.supersededBy === null) continue;
    alerts.push({
      returnId: link.returnId,
      clientId: link.clientId,
      taxYear: link.taxYear,
      returnType: link.returnType,
      stalePositionId: pos.id,
      supersededByPositionId: pos.supersededBy,
      topicKey: pos.topicKey,
      reason: pos.supersededReason ?? 'Superseded by newer partner guidance',
    });
  }
  return alerts;
}

/**
 * Client ownership chain and Partner-Transfer Conflict Detection.
 */
import type { TaxPosition, TransferConflict } from './types.ts';

function activePlaybookByTopic(
  positions: readonly TaxPosition[],
  partnerId: string,
): Map<string, TaxPosition> {
  const map = new Map<string, TaxPosition>();
  for (const p of positions) {
    if (p.status !== 'active' || p.layer !== 'partner_playbook') continue;
    if (p.partnerId !== partnerId) continue;
    map.set(p.topicKey, p);
  }
  return map;
}

function activeClientOverrides(
  positions: readonly TaxPosition[],
  clientId: string,
): Map<string, TaxPosition> {
  const map = new Map<string, TaxPosition>();
  for (const p of positions) {
    if (p.status === 'active' && p.layer === 'client_override' && p.clientId === clientId) {
      map.set(p.topicKey, p);
    }
  }
  return map;
}

/**
 * Detect every tax-position conflict when transferring a client from fromPartnerId to toPartnerId.
 * Compares the outgoing partner's active playbook (and any client override) against the incoming partner's playbook.
 */
export function detectPartnerTransferConflicts(
  clientId: string,
  fromPartnerId: string,
  toPartnerId: string,
  positions: readonly TaxPosition[],
): TransferConflict[] {
  if (fromPartnerId === toPartnerId) return [];
  const fromMap = activePlaybookByTopic(positions, fromPartnerId);
  const toMap = activePlaybookByTopic(positions, toPartnerId);
  const overrides = activeClientOverrides(positions, clientId);
  const topics = new Set<string>([...fromMap.keys(), ...overrides.keys()]);
  const conflicts: TransferConflict[] = [];
  for (const topicKey of Array.from(topics).sort()) {
    const incoming = toMap.get(topicKey);
    const prior = overrides.get(topicKey) ?? fromMap.get(topicKey);
    if (incoming === undefined || prior === undefined) continue;
    if (prior.stance.trim().toLowerCase() === incoming.stance.trim().toLowerCase()) continue;
    conflicts.push({
      topicKey,
      fromPartnerId,
      toPartnerId,
      priorPositionId: prior.id,
      priorStance: prior.stance,
      newPartnerPositionId: incoming.id,
      newPartnerStance: incoming.stance,
      summary: `Topic "${topicKey}" conflicts on transfer to ${toPartnerId}: prior stance differs from incoming partner playbook.`,
    });
  }
  return conflicts;
}

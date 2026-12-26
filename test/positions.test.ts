import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { PositionStore, detectPartnerTransferConflicts } from '../src/positions/index.ts';
import { removeTempDir } from './temp-dir.ts';

describe('multi-partner ownership chain, playbooks, staff debate, and immutable supersede', () => {
  it('resolves 3-layer hierarchy (firm_mandatory > client_override > partner_playbook)', () => {
    const store = new PositionStore();
    store.publishPosition({
      id: 'firm-7216',
      topicKey: 'sec-7216-consent',
      layer: 'firm_mandatory',
      taxYear: 2026,
      title: 'Mandatory §7216 Written Consent',
      stance: 'Zero cloud AI disclosure without signed standalone taxpayer consent.',
      citations: ['IRC §7216', 'Treas. Reg. §301.7216-3'],
      changedBy: 'managing-partner',
    });
    store.publishPosition({
      id: 'partner-a-home-office',
      topicKey: 'home-office-280a',
      layer: 'partner_playbook',
      partnerId: 'partner-a',
      taxYear: 2026,
      title: 'Partner A Conservative Home Office',
      stance: 'Use safe-harbor $5/sqft method unless dedicated room floorplan is documented.',
      citations: ['IRC §280A'],
      changedBy: 'partner-a',
    });
    store.publishPosition({
      id: 'partner-b-home-office',
      topicKey: 'home-office-280a',
      layer: 'partner_playbook',
      partnerId: 'partner-b',
      taxYear: 2026,
      title: 'Partner B Actual Expense Home Office',
      stance: 'Claim actual-expense Form 8829 method with utility substantiation.',
      citations: ['IRC §280A'],
      changedBy: 'partner-b',
    });
    store.publishPosition({
      id: 'client-1-override',
      topicKey: 'home-office-280a',
      layer: 'client_override',
      clientId: 'client-1',
      partnerId: 'partner-a',
      taxYear: 2026,
      title: 'Client 1 Custom Studio Override',
      stance: 'Detached workshop qualifies for actual-expense deduction.',
      citations: ['IRC §280A'],
      changedBy: 'partner-a',
    });
    store.publishPosition({
      id: 'client-1-attempt-override-7216',
      topicKey: 'sec-7216-consent',
      layer: 'client_override',
      clientId: 'client-1',
      taxYear: 2026,
      title: 'Attempted §7216 relaxation',
      stance: 'Should not beat firm_mandatory.',
      citations: ['IRC §7216'],
      changedBy: 'staff-1',
    });

    store.assignClientOwnership({
      clientId: 'client-1',
      clientName: 'Bayou Builders LLC',
      signingPartnerId: 'partner-a',
      preparerIds: ['staff-1'],
      reviewerIds: ['rev-1'],
    });
    const resolved = store.resolveForClient('client-1');
    assert.equal(resolved.signingPartnerId, 'partner-a');
    assert.equal(resolved.overriddenCount, 2);
    const byTopic = new Map(resolved.effective.map((p) => [p.topicKey, p]));
    assert.equal(byTopic.get('sec-7216-consent')?.id, 'firm-7216');
    assert.equal(byTopic.get('home-office-280a')?.id, 'client-1-override');

    // Transfer client-1 from partner-a to partner-b -> detects conflict!
    const transfer = store.assignClientOwnership({
      clientId: 'client-1',
      clientName: 'Bayou Builders LLC',
      signingPartnerId: 'partner-b',
    });
    assert.equal(transfer.transferConflicts.length, 1);
    assert.equal(transfer.transferConflicts[0]!.topicKey, 'home-office-280a');
    assert.deepEqual(detectPartnerTransferConflicts('client-1', 'partner-b', 'partner-b', store.listPositions()), []);
  });

  it('supports threaded staff counter-citations, immutable supersede, and stale open-return alerts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-pos-'));
    try {
      const store = new PositionStore(dir);
      const v1 = store.publishPosition({
        id: 'pos-poc-v1',
        topicKey: 'construction-poc',
        layer: 'partner_playbook',
        partnerId: 'partner-a',
        taxYear: 2026,
        title: 'Construction PCM Threshold',
        stance: 'Apply percentage-of-completion to all jobs over $500k.',
        citations: ['IRC §460'],
        changedBy: 'partner-a',
      });
      store.linkOpenReturn({
        returnId: 'ret-1120s-2026',
        clientId: 'client-const',
        taxYear: 2026,
        returnType: '1120-S',
        positionId: v1.id,
      });

      const reply = store.addStaffReply(v1.id, {
        authorId: 'staff-tyler',
        authorName: 'Tyler',
        body: 'Small-contractor exception under §460(e) applies below gross receipts threshold.',
        counterCitation: 'Treas. Reg. §1.460-4',
        flagsNeedsReview: true,
      });
      assert.equal(reply.counterCitation, 'Treas. Reg. §1.460-4');
      assert.equal(store.getPosition(v1.id)?.needsReview, true);

      const { prior, current } = store.supersedePosition(v1.id, {
        id: 'pos-poc-v2',
        stance: 'Apply §460(e) small-contractor exemption when 3-year average gross receipts qualify.',
        citations: ['IRC §460', 'Treas. Reg. §1.460-4'],
        changedBy: 'partner-a',
        reason: 'Staff counter-citation confirmed small-contractor exception.',
      });
      assert.equal(prior.status, 'superseded');
      assert.equal(prior.supersededBy, 'pos-poc-v2');
      assert.equal(current.status, 'active');
      assert.equal(current.version, 2);
      assert.equal(current.previousVersionId, 'pos-poc-v1');

      const alerts = store.listStaleReturnAlerts('client-const');
      assert.equal(alerts.length, 1);
      assert.equal(alerts[0]!.stalePositionId, 'pos-poc-v1');
      assert.equal(alerts[0]!.supersededByPositionId, 'pos-poc-v2');

      // Reload from disk and confirm immutability
      const reloaded = new PositionStore(dir);
      assert.equal(reloaded.getPosition('pos-poc-v1')?.status, 'superseded');
      assert.equal(reloaded.getPosition('pos-poc-v2')?.status, 'active');
      assert.throws(() => reloaded.supersedePosition('pos-poc-v1', {
        stance: 'Cannot supersede twice',
        changedBy: 'partner-a',
        reason: 'duplicate',
      }), /already superseded/);
    } finally {
      removeTempDir(dir);
    }
  });
});

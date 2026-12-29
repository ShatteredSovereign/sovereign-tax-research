/**
 * PositionStore: versioned playbooks, immutable supersede history, threaded staff debate,
 * client ownership chain, and stale-return alerts with atomic JSON persistence.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  assertInSet,
  assertInsideRoot,
  assertNonEmptyText,
  assertSafeId,
  assertTaxYear,
  ensureSafeDir,
  fail,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
} from '../core/index.ts';
import { normalizeCitation } from '../corpus/index.ts';
import { detectPartnerTransferConflicts } from './ownership.ts';
import { findStaleReturnAlerts, resolveClientPositions } from './resolution.ts';
import {
  POSITION_LAYERS,
  type AddStaffReplyInput,
  type ClientOwnership,
  type OpenReturnLink,
  type PublishPositionInput,
  type ResolvedClientPositions,
  type StaffReply,
  type StaleReturnAlert,
  type SupersedePositionInput,
  type TaxPosition,
  type TransferConflict,
} from './types.ts';

const POSITIONS_FILE = 'positions.json';
const ID_SLICE_LEN = 8;
const MAX_USER_LEN = 120;
const MAX_TITLE_LEN = 300;
const MAX_STANCE_LEN = 8000;
const MAX_REASON_LEN = 1000;
const MAX_REPLY_LEN = 4000;
const MAX_CLIENT_NAME_LEN = 200;
const MAX_RETURN_TYPE_LEN = 40;

interface PersistedPositions {
  readonly version: number;
  readonly positions: TaxPosition[];
  readonly ownership: ClientOwnership[];
  readonly openReturns: OpenReturnLink[];
}

function optSafeId(value: string | null | undefined, label: string): string | null {
  if (value === undefined || value === null || value.trim().length === 0) return null;
  return assertSafeId(value, label);
}

function validateLayerScope(input: PublishPositionInput): { partnerId: string | null; clientId: string | null } {
  if (input.layer === 'firm_mandatory') return { partnerId: null, clientId: null };
  const partnerId = optSafeId(input.partnerId, 'partnerId');
  if (input.layer === 'partner_playbook') {
    if (partnerId === null) fail('INVALID_INPUT', 'Choose a partner before saving this playbook.');
    return { partnerId, clientId: null };
  }
  const clientId = optSafeId(input.clientId, 'clientId');
  if (clientId === null) fail('INVALID_INPUT', 'Choose a client before saving this position memo.');
  return { partnerId, clientId };
}

/** Persistent store for multi-partner tax positions, ownership, and staff debate. */
export class PositionStore {
  private readonly positions = new Map<string, TaxPosition>();
  private readonly ownership = new Map<string, ClientOwnership>();
  private readonly openReturns = new Map<string, OpenReturnLink>();
  private readonly filePath: string | null;

  constructor(dataDir?: string) {
    if (dataDir !== undefined) {
      const safeDir = ensureSafeDir(dataDir);
      this.filePath = assertInsideRoot(safeDir, POSITIONS_FILE);
      if (existsSync(this.filePath)) this.loadFromDisk(this.filePath);
    } else {
      this.filePath = null;
    }
  }

  private loadFromDisk(path: string): void {
    const parsed = parseJsonSafe(readBoundedUtf8(path)) as Partial<PersistedPositions>;
    for (const p of parsed.positions ?? []) this.positions.set(p.id, p);
    for (const o of parsed.ownership ?? []) this.ownership.set(o.clientId, o);
    for (const r of parsed.openReturns ?? []) this.openReturns.set(r.returnId, r);
  }

  private persist(): void {
    if (this.filePath === null) return;
    const payload: PersistedPositions = {
      version: 1,
      positions: this.listPositions(),
      ownership: this.listOwnership(),
      openReturns: Array.from(this.openReturns.values()),
    };
    writeJsonAtomic(this.filePath, payload);
  }

  /** Publish a new active tax position. */
  publishPosition(input: PublishPositionInput): TaxPosition {
    const layer = assertInSet(input.layer, POSITION_LAYERS, 'position layer');
    const topicKey = assertSafeId(input.topicKey, 'topicKey');
    const { partnerId, clientId } = validateLayerScope({ ...input, layer });
    const id = input.id !== undefined ? assertSafeId(input.id, 'id') : `pos-${randomUUID().slice(0, ID_SLICE_LEN)}`;
    if (this.positions.has(id)) fail('STATE_CONFLICT', `Position id already exists: ${id}`);
    const position: TaxPosition = {
      id,
      topicKey,
      layer,
      status: 'active',
      version: 1,
      previousVersionId: null,
      supersededBy: null,
      supersededReason: null,
      changedBy: assertNonEmptyText(input.changedBy, 'changedBy', MAX_USER_LEN),
      changedAt: input.changedAt ?? new Date().toISOString(),
      partnerId,
      clientId,
      taxYear: assertTaxYear(input.taxYear, 'taxYear'),
      title: assertNonEmptyText(input.title, 'title', MAX_TITLE_LEN),
      stance: assertNonEmptyText(input.stance, 'stance', MAX_STANCE_LEN),
      citations: input.citations.map((c) => normalizeCitation(c)).filter((c) => c.length > 0),
      needsReview: false,
      replies: [],
    };
    this.positions.set(id, position);
    this.persist();
    return position;
  }

  /** Supersede an active position without ever overwriting its prior version. */
  supersedePosition(positionId: string, input: SupersedePositionInput): { prior: TaxPosition; current: TaxPosition } {
    const prev = this.positions.get(positionId);
    if (prev === undefined) fail('NOT_FOUND', `Position not found: ${positionId}`);
    if (prev.status === 'superseded') fail('STATE_CONFLICT', `Position ${positionId} is already superseded`);
    const newId = input.id !== undefined ? assertSafeId(input.id, 'id') : `pos-${randomUUID().slice(0, ID_SLICE_LEN)}`;
    if (this.positions.has(newId)) fail('STATE_CONFLICT', `Position id already exists: ${newId}`);
    const changedAt = input.changedAt ?? new Date().toISOString();
    const changedBy = assertNonEmptyText(input.changedBy, 'changedBy', MAX_USER_LEN);
    const reason = assertNonEmptyText(input.reason, 'reason', MAX_REASON_LEN);
    const prior: TaxPosition = { ...prev, status: 'superseded', supersededBy: newId, supersededReason: reason };
    const current: TaxPosition = {
      ...prev,
      id: newId,
      status: 'active',
      version: prev.version + 1,
      previousVersionId: prev.id,
      supersededBy: null,
      supersededReason: null,
      changedBy,
      changedAt,
      title: input.title !== undefined ? assertNonEmptyText(input.title, 'title', MAX_TITLE_LEN) : prev.title,
      stance: assertNonEmptyText(input.stance, 'stance', MAX_STANCE_LEN),
      citations: input.citations !== undefined
        ? input.citations.map((c) => normalizeCitation(c)).filter((c) => c.length > 0)
        : prev.citations,
      needsReview: false,
      replies: [],
    };
    this.positions.set(prior.id, prior);
    this.positions.set(current.id, current);
    this.persist();
    return { prior, current };
  }

  /** Attach a threaded staff reply and optional counter-citation to a position. */
  addStaffReply(positionId: string, input: AddStaffReplyInput): StaffReply {
    const pos = this.positions.get(positionId);
    if (pos === undefined) fail('NOT_FOUND', `Position not found: ${positionId}`);
    const counter = input.counterCitation !== undefined && input.counterCitation !== null && input.counterCitation.trim().length > 0
      ? normalizeCitation(input.counterCitation)
      : null;
    const reply: StaffReply = {
      id: `rep-${randomUUID().slice(0, ID_SLICE_LEN)}`,
      positionId,
      authorId: assertSafeId(input.authorId, 'authorId'),
      authorName: assertNonEmptyText(input.authorName, 'authorName', MAX_USER_LEN),
      createdAt: input.createdAt ?? new Date().toISOString(),
      body: assertNonEmptyText(input.body, 'body', MAX_REPLY_LEN),
      counterCitation: counter,
      flagsNeedsReview: input.flagsNeedsReview === true,
    };
    const updated: TaxPosition = {
      ...pos,
      needsReview: pos.needsReview || reply.flagsNeedsReview,
      replies: [...pos.replies, reply],
    };
    this.positions.set(pos.id, updated);
    this.persist();
    return reply;
  }

  /** Assign or transfer client ownership and detect any Partner-Transfer Conflicts. */
  assignClientOwnership(input: {
    readonly clientId: string;
    readonly clientName: string;
    readonly signingPartnerId: string;
    readonly preparerIds?: readonly string[];
    readonly reviewerIds?: readonly string[];
  }): { ownership: ClientOwnership; transferConflicts: TransferConflict[] } {
    const clientId = assertSafeId(input.clientId, 'clientId');
    const signingPartnerId = assertSafeId(input.signingPartnerId, 'signingPartnerId');
    const prior = this.ownership.get(clientId);
    const ownership: ClientOwnership = {
      clientId,
      clientName: assertNonEmptyText(input.clientName, 'clientName', MAX_CLIENT_NAME_LEN),
      signingPartnerId,
      preparerIds: (input.preparerIds ?? []).map((id) => assertSafeId(id, 'preparerId')),
      reviewerIds: (input.reviewerIds ?? []).map((id) => assertSafeId(id, 'reviewerId')),
      updatedAt: new Date().toISOString(),
    };
    this.ownership.set(clientId, ownership);
    this.persist();
    const transferConflicts = prior !== undefined && prior.signingPartnerId !== signingPartnerId
      ? detectPartnerTransferConflicts(clientId, prior.signingPartnerId, signingPartnerId, this.listPositions())
      : [];
    return { ownership, transferConflicts };
  }

  /** Link an open return to a position version so superseding triggers a stale-guidance alert. */
  linkOpenReturn(input: {
    readonly returnId: string;
    readonly clientId: string;
    readonly taxYear: number;
    readonly returnType: string;
    readonly positionId: string;
  }): OpenReturnLink {
    const returnId = assertSafeId(input.returnId, 'returnId');
    if (!this.positions.has(input.positionId)) {
      fail('NOT_FOUND', `Position not found: ${input.positionId}`);
    }
    const link: OpenReturnLink = {
      returnId,
      clientId: assertSafeId(input.clientId, 'clientId'),
      taxYear: assertTaxYear(input.taxYear, 'taxYear'),
      returnType: assertNonEmptyText(input.returnType, 'returnType', MAX_RETURN_TYPE_LEN),
      positionId: input.positionId,
      linkedAt: new Date().toISOString(),
    };
    this.openReturns.set(returnId, link);
    this.persist();
    return link;
  }

  /** Resolve effective 3-layer positions for a client. */
  resolveForClient(clientId: string): ResolvedClientPositions {
    const owner = this.ownership.get(clientId);
    return resolveClientPositions(clientId, owner?.signingPartnerId ?? null, this.listPositions());
  }

  /** List stale-guidance alerts for open returns pointing at superseded positions. */
  listStaleReturnAlerts(clientId?: string): StaleReturnAlert[] {
    return findStaleReturnAlerts(Array.from(this.openReturns.values()), this.positions, clientId);
  }

  /** Get a position by id. */
  getPosition(id: string): TaxPosition | null {
    return this.positions.get(id) ?? null;
  }

  /** List all positions sorted deterministically by id. */
  listPositions(): TaxPosition[] {
    return Array.from(this.positions.values()).sort((a, b) => a.id.localeCompare(b.id));
  }

  /** List all client ownership records. */
  listOwnership(): ClientOwnership[] {
    return Array.from(this.ownership.values()).sort((a, b) => a.clientId.localeCompare(b.clientId));
  }
}

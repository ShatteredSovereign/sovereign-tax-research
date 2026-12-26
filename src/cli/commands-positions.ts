/**
 * CLI handlers for multi-partner playbooks, supersede, staff replies, and ownership.
 */
import { fail } from '../core/index.ts';
import { PositionStore, type PositionLayer } from '../positions/index.ts';
import { optIntFlag, reqFlag, type ParsedArgs } from './args.ts';

const DEFAULT_TAX_YEAR = 2026;

function splitCsv(raw: string | undefined): string[] {
  if (raw === undefined || raw.trim().length === 0) return [];
  return raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
}

type PlaybookHandler = (store: PositionStore, args: ParsedArgs) => unknown;

const PLAYBOOK_HANDLERS: ReadonlyMap<string, PlaybookHandler> = new Map<string, PlaybookHandler>([
  ['publish', (store, args) => store.publishPosition({
    ...(args.flags.get('id') !== undefined ? { id: reqFlag(args.flags, 'id') } : {}),
    topicKey: reqFlag(args.flags, 'topic'),
    layer: reqFlag(args.flags, 'layer') as PositionLayer,
    partnerId: args.flags.get('partner') ?? null,
    clientId: args.flags.get('client') ?? null,
    taxYear: optIntFlag(args.flags, 'year') ?? DEFAULT_TAX_YEAR,
    title: reqFlag(args.flags, 'title'),
    stance: reqFlag(args.flags, 'stance'),
    citations: splitCsv(args.flags.get('citations')),
    changedBy: reqFlag(args.flags, 'by'),
  })],
  ['supersede', (store, args) => store.supersedePosition(reqFlag(args.flags, 'id'), {
    stance: reqFlag(args.flags, 'stance'),
    changedBy: reqFlag(args.flags, 'by'),
    reason: reqFlag(args.flags, 'reason'),
    ...(args.flags.get('citations') !== undefined ? { citations: splitCsv(args.flags.get('citations')) } : {}),
  })],
  ['reply', (store, args) => store.addStaffReply(reqFlag(args.flags, 'id'), {
    authorId: reqFlag(args.flags, 'author-id'),
    authorName: reqFlag(args.flags, 'author-name'),
    body: reqFlag(args.flags, 'body'),
    counterCitation: args.flags.get('counter-citation') ?? null,
    flagsNeedsReview: args.flags.get('needs-review') === 'true',
  })],
  ['assign-client', (store, args) => store.assignClientOwnership({
    clientId: reqFlag(args.flags, 'client'),
    clientName: reqFlag(args.flags, 'name'),
    signingPartnerId: reqFlag(args.flags, 'partner'),
    preparerIds: splitCsv(args.flags.get('preparers')),
    reviewerIds: splitCsv(args.flags.get('reviewers')),
  })],
  ['resolve', (store, args) => store.resolveForClient(reqFlag(args.flags, 'client'))],
  ['alerts', (store, args) => store.listStaleReturnAlerts(args.flags.get('client'))],
  ['list', (store) => store.listPositions()],
]);

/** Execute "str playbook <subcommand>" actions. */
export function runPlaybookCommand(sub: string, args: ParsedArgs, dataDir: string): unknown {
  const handler = PLAYBOOK_HANDLERS.get(sub);
  if (handler === undefined) fail('INVALID_INPUT', `Unknown playbook subcommand: ${sub}`);
  return handler(new PositionStore(dataDir), args);
}

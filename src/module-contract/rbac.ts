/**
 * Fail-closed seat RBAC for sovereign-tax-research using ReadonlyMap (FM-026).
 */
import { fail } from '../core/index.ts';
import type { ContextSeatRole, TaxResearchAction } from './types.ts';

const ALL_ACTIONS: readonly TaxResearchAction[] = [
  'corpus:search',
  'corpus:import',
  'verifier:run',
  'bookmark:read',
  'bookmark:write',
  'position:read',
  'position:reply',
  'position:publish_partner',
  'position:publish_firm_mandatory',
  'ownership:assign',
];

const ROLE_PERMISSIONS: ReadonlyMap<ContextSeatRole, ReadonlySet<TaxResearchAction>> = new Map([
  ['owner', new Set(ALL_ACTIONS)],
  [
    'partner',
    new Set<TaxResearchAction>([
      'corpus:search',
      'corpus:import',
      'verifier:run',
      'bookmark:read',
      'bookmark:write',
      'position:read',
      'position:reply',
      'position:publish_partner',
      'ownership:assign',
    ]),
  ],
  [
    'reviewer',
    new Set<TaxResearchAction>([
      'corpus:search',
      'verifier:run',
      'bookmark:read',
      'bookmark:write',
      'position:read',
      'position:reply',
    ]),
  ],
  [
    'staff',
    new Set<TaxResearchAction>([
      'corpus:search',
      'verifier:run',
      'bookmark:read',
      'bookmark:write',
      'position:read',
      'position:reply',
    ]),
  ],
  ['bookkeeper', new Set<TaxResearchAction>(['corpus:search', 'bookmark:read', 'position:read'])],
  ['readonly', new Set<TaxResearchAction>(['corpus:search', 'bookmark:read', 'position:read'])],
]);

/** Return true if the seat role may perform the requested action. */
export function canPerformAction(role: ContextSeatRole, action: TaxResearchAction): boolean {
  const allowed = ROLE_PERMISSIONS.get(role);
  return allowed !== undefined && allowed.has(action);
}

/** Assert seat permission; throws RBAC_DENIED when disallowed. */
export function assertSeatPermission(role: ContextSeatRole, action: TaxResearchAction): void {
  if (!canPerformAction(role, action)) {
    fail('RBAC_DENIED', `Role "${role}" is not permitted to perform "${action}"`);
  }
}

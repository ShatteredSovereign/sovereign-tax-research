/**
 * Deterministic tax synonym / thesaurus expansion for BM25 queries.
 * Groups are bidirectional and applied as whole-token or phrase matches.
 */
const GROUPS: readonly (readonly string[])[] = [
  ['s corp', 's corporation', 'subchapter s', '1120-s', '1120s'],
  ['qbi', '199a', 'qualified business income', 'sstb'],
  ['passive loss', 'passive activity', '469', '8582'],
  ['depreciation', 'macrs', '168', 'cost recovery'],
  ['section 179', '179 expensing', 'bonus depreciation'],
  ['like kind', 'like-kind', '1031 exchange', '1031'],
  ['home office', '280a', 'business use of home'],
  ['c corp', 'c corporation', '1120'],
  ['partnership', '1065', 'subchapter k'],
  ['obbba', 'one big beautiful bill'],
];

function normalizeQuery(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Expand a query with deterministic synonym phrases; original query is preserved. */
export function expandTaxSynonyms(query: string): string {
  const norm = normalizeQuery(query);
  if (norm.length === 0) return query;
  const extra: string[] = [];
  for (const group of GROUPS) {
    if (group.some((term) => norm.includes(term))) {
      for (const term of group) extra.push(term);
    }
  }
  return extra.length === 0 ? query : `${query} ${extra.join(' ')}`;
}

/**
 * Stress & performance benchmark:
 * - 5,000 indexed primary authorities (BM25 + citation search)
 * - 2,000 deterministic memo citation verifications
 * - 1,000 client bookmark carryforwards with SHA-256 law-change detection
 */
import assert from 'node:assert/strict';
import { BookmarkStore, CorpusStore, buildAuthorityRecord, verifyMemoCitations } from '../dist/index.js';

const AUTHORITIES_COUNT = 5_000;
const VERIFICATIONS_COUNT = 2_000;
const CARRYFORWARDS_COUNT = 1_000;

const t0 = performance.now();
const corpus = new CorpusStore(undefined, true);
const batch = [];
for (let i = 1; i <= AUTHORITIES_COUNT; i += 1) {
  batch.push(buildAuthorityRecord({
    id: `us-irc-s${i}-2025`,
    kind: 'irc_section',
    citation: `IRC §${10000 + i}`,
    jurisdiction: 'US',
    taxYear: 2025,
    effectiveFrom: '2025-01-01',
    effectiveTo: null,
    title: `Synthetic Section ${10000 + i}`,
    body: `Public-domain primary authority text for section ${10000 + i} covering depreciation, depletion, and allocation.`,
    formLines: [`1040:L${(i % 40) + 1}`],
  }));
}
corpus.upsertMany(batch, 'json');
const tIndex = performance.now();
const searchHits = corpus.search('IRC §12500', { taxYear: 2025 });
assert.equal(searchHits[0].authority.normalizedCitation, 'IRC §12500');
const tSearch = performance.now();

let verifiedOk = 0;
for (let i = 0; i < VERIFICATIONS_COUNT; i += 1) {
  const sec = 10001 + (i % AUTHORITIES_COUNT);
  const res = verifyMemoCitations(`Applying IRC §${sec} to client return.`, corpus, 2025);
  if (res.verified) verifiedOk += 1;
}
assert.equal(verifiedOk, VERIFICATIONS_COUNT);
const tVerify = performance.now();

const bmStore = new BookmarkStore();
for (let i = 0; i < CARRYFORWARDS_COUNT; i += 1) {
  bmStore.pin({
    id: `bm-${i}`,
    clientId: `client-${i % 200}`,
    taxYear: 2025,
    citation: `IRC §${10001 + (i % 500)}`,
    preparerNote: 'Annual permanent position carryforward.',
    createdBy: 'partner-a',
    permanent: true,
  }, corpus);
}
const cf = bmStore.carryforward(2025, 2026, corpus);
assert.equal(cf.totalCarried, CARRYFORWARDS_COUNT);
assert.equal(cf.lawChangedCount, CARRYFORWARDS_COUNT);
const tCarry = performance.now();

const memMb = (process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1);
console.log(JSON.stringify({
  status: 'PASS',
  authoritiesIndexed: corpus.listAll().length,
  indexAndSearchMs: Number((tSearch - t0).toFixed(1)),
  bm25BuildAndQueryMs: Number((tSearch - tIndex).toFixed(1)),
  memoVerifications: VERIFICATIONS_COUNT,
  verifyMs: Number((tVerify - tSearch).toFixed(1)),
  bookmarkCarryforwards: CARRYFORWARDS_COUNT,
  carryforwardMs: Number((tCarry - tVerify).toFixed(1)),
  totalMs: Number((tCarry - t0).toFixed(1)),
  heapUsedMb: Number(memMb),
}, null, 2));

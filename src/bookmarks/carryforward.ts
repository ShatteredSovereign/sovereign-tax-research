/**
 * Next-year client bookmark carryforward with automatic SHA-256 law-change alerts.
 */
import { assertTaxYear, fail } from '../core/index.ts';
import type { CorpusStore } from '../corpus/index.ts';
import type { CarryforwardItem, CarryforwardReport, ClientBookmark } from './types.ts';

function evaluateLawChange(
  bm: ClientBookmark,
  toYear: number,
  corpus: CorpusStore,
): { authorityId: string | null; sha256: string | null; lawChanged: boolean; reason: string | null } {
  const nextAuth = corpus.findByCitation(bm.normalizedCitation, toYear);
  if (nextAuth === null) {
    return {
      authorityId: null,
      sha256: null,
      lawChanged: true,
      reason: `Authority ${bm.normalizedCitation} is not present in the TY ${toYear} corpus — review before filing.`,
    };
  }
  if (bm.authoritySha256 !== null && nextAuth.sha256 !== bm.authoritySha256) {
    return {
      authorityId: nextAuth.id,
      sha256: nextAuth.sha256,
      lawChanged: true,
      reason: `Authority ${bm.normalizedCitation} text/hash changed between TY ${bm.taxYear} and TY ${toYear}.`,
    };
  }
  return { authorityId: nextAuth.id, sha256: nextAuth.sha256, lawChanged: false, reason: null };
}

function buildCarryItem(bm: ClientBookmark, dstYear: number, corpus: CorpusStore): CarryforwardItem {
  const check = evaluateLawChange(bm, dstYear, corpus);
  const newBookmark: ClientBookmark = {
    ...bm,
    id: `${bm.id}-ty${dstYear}`,
    taxYear: dstYear,
    authorityId: check.authorityId,
    authoritySha256: check.sha256,
    carriedFromId: bm.id,
    lawChanged: check.lawChanged,
    lawChangeReason: check.reason,
  };
  return { sourceBookmarkId: bm.id, newBookmark, lawChanged: check.lawChanged, lawChangeReason: check.reason };
}

/**
 * Carry forward permanent client bookmarks from fromYear to toYear and flag any authority whose SHA-256 changed.
 */
export function carryforwardClientBookmarks(
  bookmarks: readonly ClientBookmark[],
  years: { readonly fromYear: number; readonly toYear: number; readonly clientId?: string },
  corpus: CorpusStore,
): CarryforwardReport {
  const srcYear = assertTaxYear(years.fromYear, 'fromYear');
  const dstYear = assertTaxYear(years.toYear, 'toYear');
  if (dstYear <= srcYear) {
    fail('INVALID_INPUT', `toYear (${dstYear}) must be greater than fromYear (${srcYear})`);
  }
  const eligible = bookmarks.filter(
    (b) => b.taxYear === srcYear && b.permanent && (years.clientId === undefined || b.clientId === years.clientId),
  );
  const items = eligible.map((bm) => buildCarryItem(bm, dstYear, corpus));
  const lawChangedCount = items.filter((i) => i.lawChanged).length;
  return { fromYear: srcYear, toYear: dstYear, totalCarried: items.length, lawChangedCount, items };
}

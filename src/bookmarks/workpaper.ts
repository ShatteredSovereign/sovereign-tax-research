/**
 * Deterministic IRC §6694 audit-defense workpaper exporter (Markdown + JSON + SHA-256 integrity hash).
 */
import { assertSafeId, assertTaxYear, sha256Canonical } from '../core/index.ts';
import { redactTaxIds } from '../profile/index.ts';
import type { CorpusStore } from '../corpus/index.ts';
import type { ClientBookmark, WorkpaperPacket } from './types.ts';

function renderBookmarkMarkdown(bm: ClientBookmark, corpus: CorpusStore): string {
  const auth = corpus.findByCitation(bm.normalizedCitation, bm.taxYear);
  const lines: string[] = [
    `### ${bm.normalizedCitation} (${bm.id})`,
    `- **Return Line:** ${bm.returnLine ?? 'N/A'} | **GL Account:** ${bm.glAccount ?? 'N/A'}`,
    `- **Preparer:** ${bm.createdBy} | **Date:** ${bm.createdAt}`,
    `- **Authority SHA-256:** ${bm.authoritySha256 ?? 'unlinked'}`,
    `- **Law-Change Alert:** ${bm.lawChanged ? `YES — ${bm.lawChangeReason ?? 'Review required'}` : 'No'}`,
    `- **Preparer Note:** ${bm.preparerNote}`,
  ];
  if (auth !== null) {
    lines.push(`- **Primary Authority Title:** ${auth.title}`);
    lines.push(`- **Excerpt:** ${auth.body}`);
  }
  return lines.join('\n');
}

/**
 * Export a deterministic §6694 substantial-authority workpaper packet for a client and tax year.
 */
export function exportAuditDefenseWorkpaper(
  scope: { readonly clientId: string; readonly taxYear: number; readonly generatedAt?: string },
  bookmarks: readonly ClientBookmark[],
  corpus: CorpusStore,
): WorkpaperPacket {
  const { clientId, taxYear } = scope;
  const generatedAt = scope.generatedAt ?? new Date().toISOString();
  const cid = assertSafeId(clientId, 'clientId');
  const year = assertTaxYear(taxYear, 'taxYear');
  const scoped = bookmarks
    .filter((b) => b.clientId === cid && b.taxYear === year)
    .sort((a, b) => a.id.localeCompare(b.id));
  const lawChangedCount = scoped.filter((b) => b.lawChanged).length;
  const payload = { clientId: cid, taxYear: year, bookmarks: scoped };
  const sha256 = sha256Canonical(payload);
  const header = [
    `# IRC §6694 Audit-Defense Research Workpaper`,
    `- **Client ID:** ${cid}`,
    `- **Tax Year:** ${year}`,
    `- **Bookmarks:** ${scoped.length} (Law-Change Alerts: ${lawChangedCount})`,
    `- **Integrity SHA-256:** ${sha256}`,
    '',
  ].join('\n');
  const sections = scoped.length === 0
    ? '_No pinned research bookmarks recorded for this tax year._'
    : scoped.map((b) => renderBookmarkMarkdown(b, corpus)).join('\n\n');
  return {
    clientId: cid,
    taxYear: year,
    generatedAt,
    bookmarkCount: scoped.length,
    lawChangedCount,
    sha256,
    markdown: redactTaxIds(`${header}${sections}\n`),
    json: redactTaxIds(`${JSON.stringify({ ...payload, sha256, generatedAt }, null, 2)}\n`),
  };
}

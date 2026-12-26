/**
 * Client-pinned BookmarkStore with atomic JSON persistence.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  assertInsideRoot,
  assertNonEmptyText,
  assertSafeId,
  assertTaxYear,
  ensureSafeDir,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
} from '../core/index.ts';
import { normalizeCitation, normalizeFormLine, type CorpusStore } from '../corpus/index.ts';
import { carryforwardClientBookmarks } from './carryforward.ts';
import { exportAuditDefenseWorkpaper } from './workpaper.ts';
import type { CarryforwardReport, ClientBookmark, PinBookmarkInput, WorkpaperPacket } from './types.ts';

const BOOKMARKS_FILE = 'bookmarks.json';
const MAX_CITATION_LEN = 200;
const MAX_NOTE_LEN = 4000;
const MAX_USER_LEN = 120;
const MAX_GL_LEN = 64;
const ID_SLICE_LEN = 8;

/** Persistent store for client-pinned tax research bookmarks. */
export class BookmarkStore {
  private readonly items = new Map<string, ClientBookmark>();
  private readonly filePath: string | null;

  constructor(dataDir?: string) {
    if (dataDir !== undefined) {
      const safeDir = ensureSafeDir(dataDir);
      this.filePath = assertInsideRoot(safeDir, BOOKMARKS_FILE);
      if (existsSync(this.filePath)) this.loadFromDisk(this.filePath);
    } else {
      this.filePath = null;
    }
  }

  private loadFromDisk(path: string): void {
    const parsed = parseJsonSafe(readBoundedUtf8(path)) as { bookmarks?: ClientBookmark[] };
    for (const bm of parsed.bookmarks ?? []) {
      this.items.set(bm.id, bm);
    }
  }

  private persist(): void {
    if (this.filePath === null) return;
    writeJsonAtomic(this.filePath, { version: 1, bookmarks: this.listAll() });
  }

  /** Pin an authority or partner memo to a client file. */
  pin(input: PinBookmarkInput, corpus: CorpusStore): ClientBookmark {
    const taxYear = assertTaxYear(input.taxYear, 'taxYear');
    const citation = assertNonEmptyText(input.citation, 'citation', MAX_CITATION_LEN);
    const normalizedCitation = normalizeCitation(citation);
    const auth = corpus.findByCitation(normalizedCitation, taxYear);
    const bookmark: ClientBookmark = {
      id: input.id !== undefined ? assertSafeId(input.id, 'id') : `bm-${randomUUID().slice(0, ID_SLICE_LEN)}`,
      clientId: assertSafeId(input.clientId, 'clientId'),
      taxYear,
      citation,
      normalizedCitation,
      authorityId: auth !== null ? auth.id : null,
      authoritySha256: auth !== null ? auth.sha256 : null,
      positionId: input.positionId ?? null,
      returnLine: optLine(input.returnLine),
      glAccount: optGl(input.glAccount),
      preparerNote: assertNonEmptyText(input.preparerNote, 'preparerNote', MAX_NOTE_LEN),
      createdBy: assertNonEmptyText(input.createdBy, 'createdBy', MAX_USER_LEN),
      createdAt: input.createdAt ?? new Date().toISOString(),
      permanent: input.permanent !== false,
      carriedFromId: null,
      lawChanged: false,
      lawChangeReason: null,
    };
    this.items.set(bookmark.id, bookmark);
    this.persist();
    return bookmark;
  }

  /** Carry forward permanent bookmarks from fromYear to toYear and persist the new year's entries. */
  carryforward(fromYear: number, toYear: number, corpus: CorpusStore, clientId?: string): CarryforwardReport {
    const report = carryforwardClientBookmarks(
      this.listAll(),
      { fromYear, toYear, ...(clientId !== undefined ? { clientId } : {}) },
      corpus,
    );
    for (const item of report.items) {
      this.items.set(item.newBookmark.id, item.newBookmark);
    }
    this.persist();
    return report;
  }

  /** Export a deterministic §6694 audit-defense workpaper packet. */
  exportWorkpaper(clientId: string, taxYear: number, corpus: CorpusStore): WorkpaperPacket {
    return exportAuditDefenseWorkpaper({ clientId, taxYear }, this.listAll(), corpus);
  }

  /** List all bookmarks, optionally filtered by clientId and/or taxYear. */
  list(filter?: { readonly clientId?: string; readonly taxYear?: number }): ClientBookmark[] {
    return this.listAll().filter((b) => {
      if (filter?.clientId !== undefined && b.clientId !== filter.clientId) return false;
      if (filter?.taxYear !== undefined && b.taxYear !== filter.taxYear) return false;
      return true;
    });
  }

  /** List all bookmarks sorted deterministically by id. */
  listAll(): ClientBookmark[] {
    return Array.from(this.items.values()).sort((a, b) => a.id.localeCompare(b.id));
  }
}

function optLine(val: string | null | undefined): string | null {
  return val !== undefined && val !== null && val.trim().length > 0 ? normalizeFormLine(val) : null;
}

function optGl(val: string | null | undefined): string | null {
  return val !== undefined && val !== null && val.trim().length > 0 ? assertNonEmptyText(val, 'glAccount', MAX_GL_LEN) : null;
}

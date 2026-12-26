/**
 * Client-pinned research bookmarks, next-year carryforward, and §6694 workpaper export types.
 */

/** Research authority or partner memo pinned to a client file. */
export interface ClientBookmark {
  readonly id: string;
  readonly clientId: string;
  readonly taxYear: number;
  readonly citation: string;
  readonly normalizedCitation: string;
  readonly authorityId: string | null;
  readonly authoritySha256: string | null;
  readonly positionId: string | null;
  readonly returnLine: string | null;
  readonly glAccount: string | null;
  readonly preparerNote: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly permanent: boolean;
  readonly carriedFromId: string | null;
  readonly lawChanged: boolean;
  readonly lawChangeReason: string | null;
}

/** Input for pinning a bookmark to a client file. */
export interface PinBookmarkInput {
  readonly id?: string;
  readonly clientId: string;
  readonly taxYear: number;
  readonly citation: string;
  readonly positionId?: string | null;
  readonly returnLine?: string | null;
  readonly glAccount?: string | null;
  readonly preparerNote: string;
  readonly createdBy: string;
  readonly createdAt?: string;
  readonly permanent?: boolean;
}

/** Single carried-forward bookmark item with law-change detection status. */
export interface CarryforwardItem {
  readonly sourceBookmarkId: string;
  readonly newBookmark: ClientBookmark;
  readonly lawChanged: boolean;
  readonly lawChangeReason: string | null;
}

/** Report returned by carryforwardClientBookmarks. */
export interface CarryforwardReport {
  readonly fromYear: number;
  readonly toYear: number;
  readonly totalCarried: number;
  readonly lawChangedCount: number;
  readonly items: readonly CarryforwardItem[];
}

/** Deterministic IRC §6694 audit-defense workpaper packet. */
export interface WorkpaperPacket {
  readonly clientId: string;
  readonly taxYear: number;
  readonly generatedAt: string;
  readonly bookmarkCount: number;
  readonly lawChangedCount: number;
  readonly sha256: string;
  readonly markdown: string;
  readonly json: string;
}

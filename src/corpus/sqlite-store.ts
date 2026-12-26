/**
 * Persistent SQLite/FTS5 corpus index via Node's built-in node:sqlite.
 * Falls back to the caller when the module cannot be loaded.
 */
import { createRequire } from 'node:module';
import { buildExcerpt } from './excerpt.ts';
import { baseCitation, normalizeCitation } from './normalize.ts';
import { appliesToTaxYear } from './temporal.ts';
import type { AuthorityRecord, CorpusSearchOptions, CorpusSearchResult } from './types.ts';

const require = createRequire(import.meta.url);
const EXACT_CITATION_BOOST = 25;
const DEFAULT_LIMIT = 10;

interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): {
    run: (...params: unknown[]) => unknown;
    all: (...params: unknown[]) => unknown[];
    get: (...params: unknown[]) => unknown;
  };
  close(): void;
}

interface SqliteModule {
  DatabaseSync: new (path: string) => SqliteDb;
}

let sqliteDisabled = false;

/** Test injection: disable node:sqlite so the BM25 fallback path runs. */
export function setSqliteDisabledForTests(disabled: boolean): void {
  sqliteDisabled = disabled;
}

function loadSqlite(): SqliteModule | null {
  if (sqliteDisabled) return null;
  try {
    return require('node:sqlite') as SqliteModule;
  } catch {
    return null;
  }
}

/** True when Node's built-in SQLite module can be loaded. */
export function isSqliteAvailable(): boolean {
  return loadSqlite() !== null;
}

function rowToRecord(row: Record<string, unknown>): AuthorityRecord {
  return JSON.parse(String(row['record_json'])) as AuthorityRecord;
}

function configureSqlite(db: SqliteDb): void {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
}

function writeAllRecords(db: SqliteDb, records: readonly AuthorityRecord[]): void {
  db.exec('DELETE FROM authorities; DELETE FROM authorities_fts;');
  const insert = db.prepare(
    'INSERT INTO authorities(id, normalized_citation, base_citation, record_json) VALUES (?, ?, ?, ?)',
  );
  const fts = db.prepare(
    'INSERT INTO authorities_fts(id, citation, normalized_citation, title, body, form_lines) VALUES (?, ?, ?, ?, ?, ?)',
  );
  for (const rec of records) {
    insert.run(rec.id, rec.normalizedCitation, baseCitation(rec.normalizedCitation), JSON.stringify(rec));
    fts.run(rec.id, rec.citation, rec.normalizedCitation, rec.title, rec.body, rec.formLines.join(' '));
  }
}

/** SQLite-backed authority store with FTS5 search. */
export class SqliteCorpusIndex {
  private readonly db: SqliteDb;

  private closed = false;

  constructor(path: string) {
    const mod = loadSqlite();
    if (mod === null) throw new Error('node:sqlite is unavailable');
    this.db = new mod.DatabaseSync(path);
    try {
      configureSqlite(this.db);
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS authorities (
          id TEXT PRIMARY KEY,
          normalized_citation TEXT NOT NULL,
          base_citation TEXT NOT NULL,
          record_json TEXT NOT NULL
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS authorities_fts USING fts5(
          id, citation, normalized_citation, title, body, form_lines
        );
      `);
      this.db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('schema_version', '2');
    } catch (err) {
      this.close();
      throw err;
    }
  }

  /** Replace all stored authorities and rebuild FTS inside one transaction. */
  replaceAll(records: readonly AuthorityRecord[]): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      writeAllRecords(this.db, records);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /** Load every stored authority. */
  loadAll(): AuthorityRecord[] {
    const rows = this.db.prepare('SELECT record_json FROM authorities').all() as Record<string, unknown>[];
    return rows.map(rowToRecord);
  }

  /** FTS5 search with exact-citation boost and tax-year window filtering. */
  search(query: string, recordsById: ReadonlyMap<string, AuthorityRecord>, opts: CorpusSearchOptions): CorpusSearchResult[] {
    const scored = collectFtsHits(this.db, query, recordsById, opts);
    addExactCitationHits(scored, query, recordsById, opts);
    scored.sort((a, b) => compareHits(a, b));
    return scored.slice(0, opts.limit ?? DEFAULT_LIMIT);
  }

  /** Close the database handle. Safe to call more than once. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.db.close();
  }
}

function collectFtsHits(
  db: SqliteDb,
  query: string,
  recordsById: ReadonlyMap<string, AuthorityRecord>,
  opts: CorpusSearchOptions,
): CorpusSearchResult[] {
  const match = ftsMatch(query);
  if (match.length === 0) return [];
  const hits = db.prepare(
    'SELECT id, bm25(authorities_fts) AS rank FROM authorities_fts WHERE authorities_fts MATCH ? LIMIT 200',
  ).all(match) as { id: string; rank: number }[];
  const exact = normalizeCitation(query);
  const scored: CorpusSearchResult[] = [];
  for (const hit of hits) {
    const rec = recordsById.get(hit.id);
    if (rec === undefined || !matchesOpts(rec, opts)) continue;
    const isExact = rec.normalizedCitation === exact || rec.normalizedCitation === baseCitation(exact);
    scored.push(toResult(rec, query, -hit.rank, isExact));
  }
  return scored;
}

function addExactCitationHits(
  scored: CorpusSearchResult[],
  query: string,
  recordsById: ReadonlyMap<string, AuthorityRecord>,
  opts: CorpusSearchOptions,
): void {
  const seen = new Set(scored.map((s) => s.authority.id));
  const exact = normalizeCitation(query);
  for (const rec of recordsById.values()) {
    if (seen.has(rec.id) || !matchesOpts(rec, opts)) continue;
    if (rec.normalizedCitation === exact || rec.normalizedCitation === baseCitation(exact)) {
      scored.push(toResult(rec, query, EXACT_CITATION_BOOST, true));
    }
  }
}

function matchesOpts(rec: AuthorityRecord, opts: CorpusSearchOptions): boolean {
  if (opts.taxYear !== undefined && !appliesToTaxYear(rec, opts.taxYear)) return false;
  if (opts.jurisdiction !== undefined && rec.jurisdiction !== opts.jurisdiction) return false;
  if (opts.kind !== undefined && rec.kind !== opts.kind) return false;
  return true;
}

function toResult(rec: AuthorityRecord, query: string, score: number, exact: boolean): CorpusSearchResult {
  const excerpt = buildExcerpt(rec.body, query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2));
  return {
    authority: rec,
    score: Number((score + (exact ? EXACT_CITATION_BOOST : 0)).toFixed(4)),
    exactCitationMatch: exact,
    matchedTerms: [],
    excerpt: excerpt.excerpt,
    highlights: excerpt.highlights,
  };
}

function compareHits(a: CorpusSearchResult, b: CorpusSearchResult): number {
  if (a.exactCitationMatch !== b.exactCitationMatch) return a.exactCitationMatch ? -1 : 1;
  if (b.score !== a.score) return b.score - a.score;
  return a.authority.id.localeCompare(b.authority.id);
}

function ftsMatch(query: string): string {
  const tokens = query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  return tokens.map((t) => `"${t}"`).join(' OR ');
}

/** Open a SQLite index or return null when node:sqlite is unavailable. */
export function openSqliteIndex(path: string): SqliteCorpusIndex | null {
  if (!isSqliteAvailable()) return null;
  try {
    return new SqliteCorpusIndex(path);
  } catch {
    return null;
  }
}

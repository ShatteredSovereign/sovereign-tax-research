/**
 * Primary-authority CorpusStore with temporal lookup, SQLite/FTS5 persistence, and BM25 fallback.
 */
import { existsSync, renameSync } from 'node:fs';
import {
  assertInsideRoot,
  ensureSafeDir,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
} from '../core/index.ts';
import { Bm25Index, findAuthoritiesForFormLine } from './bm25.ts';
import { withBindingMetadata } from './types.ts';
import {
  isDirectoryPack,
  isLegacyCorpusVersion,
  loadCorpusPackFile,
  loadDirectoryPack,
  loadIndexCache,
  mergeMissingSeedRecords,
  migratePersistedAuthority,
  overlaySeedVerifiedSubsections,
  openSqliteIndex,
  parseCorpusPackJson,
  parseCorpusPackXml,
  saveIndexCache,
  streamNdjsonPack,
  streamXmlPack,
  type SqliteCorpusIndex,
} from './corpus-backends.ts';
import { DEFAULT_IMPORT_LIMITS } from './limits.ts';
import { normalizeCitation, recordMatchesCitation } from './normalize.ts';
import { appliesToTaxYear, compareApplicability } from './temporal.ts';
import { buildAuthorityRecord } from './record.ts';
import { SEED_AUTHORITIES } from './seed.ts';
import type {
  AuthorityInput,
  AuthorityRecord,
  CorpusImportReport,
  CorpusSearchOptions,
  CorpusSearchResult,
  ImportLimits,
} from './types.ts';

const CORPUS_FILE = 'corpus.json';
const SQLITE_FILE = 'corpus.sqlite';

/** Versioned local primary-authority corpus store. */
export class CorpusStore {
  private readonly records = new Map<string, AuthorityRecord>();
  private index: Bm25Index | null = null;
  private readonly filePath: string | null;
  private readonly dataDir: string | null;
  private sqlite: SqliteCorpusIndex | null;

  constructor(dataDir?: string, includeSeed = true) {
    if (dataDir !== undefined) {
      const safeDir = ensureSafeDir(dataDir);
      this.dataDir = safeDir;
      this.filePath = assertInsideRoot(safeDir, CORPUS_FILE);
      this.sqlite = openSqliteIndex(assertInsideRoot(safeDir, SQLITE_FILE));
      try {
        this.loadPersisted(includeSeed);
      } catch (err) {
        this.close();
        throw err;
      }
    } else {
      this.filePath = null;
      this.dataDir = null;
      this.sqlite = null;
      if (includeSeed) this.seedDefaults();
    }
  }

  /** Close the SQLite handle so Windows can delete the data directory. */
  close(): void {
    if (this.sqlite === null) return;
    this.sqlite.close();
    this.sqlite = null;
  }

  private loadSqliteRecords(): boolean {
    if (this.sqlite === null) return false;
    const loaded = this.sqlite.loadAll();
    if (loaded.length === 0) return false;
    const overlaid = overlaySeedVerifiedSubsections(loaded, DEFAULT_IMPORT_LIMITS.maxBodyLen);
    for (const rec of overlaid) this.records.set(rec.id, withBindingMetadata(rec));
    return true;
  }

  private loadPersisted(includeSeed: boolean): void {
    if (this.loadSqliteRecords()) return;
    if (this.filePath !== null && existsSync(this.filePath)) {
      this.loadFromDisk(this.filePath);
      this.persist();
      return;
    }
    if (!includeSeed) return;
    this.seedDefaults();
    this.persist();
  }

  private seedDefaults(): void {
    for (const item of SEED_AUTHORITIES) {
      const rec = buildAuthorityRecord(item);
      this.records.set(rec.id, rec);
    }
    this.index = null;
  }

  private loadFromDisk(path: string): void {
    const raw = readBoundedUtf8(path, DEFAULT_IMPORT_LIMITS.maxFileBytes);
    const parsed = parseJsonSafe(raw) as { version?: unknown; authorities?: unknown };
    const list = Array.isArray(parsed.authorities) ? parsed.authorities : [];
    const legacy = isLegacyCorpusVersion(parsed.version);
    const loaded = legacy
      ? list.map((item, idx) => migratePersistedAuthority(item, idx, DEFAULT_IMPORT_LIMITS.maxBodyLen))
      : parseCorpusPackJson(JSON.stringify(list));
    const merged = legacy ? mergeMissingSeedRecords(loaded, DEFAULT_IMPORT_LIMITS.maxBodyLen) : loaded;
    const overlaid = overlaySeedVerifiedSubsections(merged, DEFAULT_IMPORT_LIMITS.maxBodyLen);
    for (const rec of overlaid) this.records.set(rec.id, withBindingMetadata(rec));
    this.index = null;
    if (this.dataDir !== null && legacy) {
      renameSync(path, assertInsideRoot(this.dataDir, 'corpus.v1.json.bak'));
    }
  }

  private persist(): void {
    if (this.dataDir === null) return;
    if (this.sqlite !== null) this.sqlite.replaceAll(this.listAll());
    if (this.sqlite === null && this.filePath !== null) {
      writeJsonAtomic(this.filePath, { version: 2, authorities: this.listAll() });
    }
    this.persistIndex();
  }

  private persistIndex(): void {
    if (this.dataDir === null || this.index === null) return;
    saveIndexCache(this.dataDir, this.listAll(), this.index);
  }

  private ensureIndex(): Bm25Index {
    if (this.index !== null) return this.index;
    const records = this.listAll();
    if (this.dataDir !== null) {
      const cached = loadIndexCache(this.dataDir, records);
      if (cached !== null) {
        this.index = cached;
        return cached;
      }
    }
    this.index = new Bm25Index(records);
    this.persistIndex();
    return this.index;
  }

  /** Upsert a single primary-authority record. */
  upsert(input: AuthorityInput): AuthorityRecord {
    const rec = buildAuthorityRecord(input);
    this.records.set(rec.id, rec);
    this.index = null;
    this.persist();
    return rec;
  }

  /** Bulk upsert validated records and return import counts. */
  upsertMany(records: readonly AuthorityRecord[], format: CorpusImportReport['format'] = 'json'): CorpusImportReport {
    let imported = 0;
    let updated = 0;
    for (const rec of records) {
      if (this.records.has(rec.id)) updated += 1;
      else imported += 1;
      this.records.set(rec.id, rec);
    }
    this.index = null;
    this.persist();
    return {
      imported, updated, failed: 0, truncated: false,
      totalAuthorities: this.records.size, format, failures: [],
    };
  }

  /** Import an offline JSON corpus pack string. */
  importJsonPack(rawJson: string, limits?: Partial<ImportLimits>): CorpusImportReport {
    return this.upsertMany(parseCorpusPackJson(rawJson, limits), 'json');
  }

  /** Import an offline XML corpus pack string. */
  importXmlPack(rawXml: string, limits?: Partial<ImportLimits>): CorpusImportReport {
    return this.upsertMany(parseCorpusPackXml(rawXml, limits), 'xml');
  }

  /** Import a local JSON, XML, NDJSON, or directory corpus pack. */
  importPackFile(filePath: string, limits?: Partial<ImportLimits>): CorpusImportReport {
    if (isDirectoryPack(filePath)) return this.upsertMany(loadDirectoryPack(filePath), 'ndjson');
    const lower = filePath.toLowerCase();
    if (lower.endsWith('.ndjson') || lower.endsWith('.jsonl')) {
      const streamed = streamNdjsonPack(filePath, limits);
      return this.upsertMany(streamed.records, 'ndjson');
    }
    if (lower.endsWith('.xml')) {
      const streamed = streamXmlPack(filePath, limits);
      return this.upsertMany(streamed.records, 'xml');
    }
    const { format, records } = loadCorpusPackFile(filePath, limits);
    return this.upsertMany(records, format);
  }

  /** List all authority records sorted deterministically by id. */
  listAll(): AuthorityRecord[] {
    return Array.from(this.records.values()).sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Get an authority by id. */
  getById(id: string): AuthorityRecord | null {
    return this.records.get(id) ?? null;
  }

  /** Find an authority by normalized citation (and optional tax year). */
  findByCitation(citation: string, taxYear?: number): AuthorityRecord | null {
    const norm = normalizeCitation(citation);
    const scoped = Array.from(this.records.values()).filter((r) => taxYear === undefined || appliesToTaxYear(r, taxYear));
    const ranked = taxYear === undefined ? scoped : [...scoped].sort((a, b) => compareApplicability(a, b, taxYear));
    return ranked.find((r) => r.normalizedCitation === norm)
      ?? ranked.find((r) => recordMatchesCitation(r, norm))
      ?? null;
  }

  /** Find all tax-year versions of a citation in the corpus. */
  findAllYearsForCitation(citation: string): AuthorityRecord[] {
    const norm = normalizeCitation(citation);
    return this.listAll().filter((r) => recordMatchesCitation(r, norm));
  }

  /** Search the corpus via SQLite FTS5 when available, otherwise BM25. */
  search(query: string, opts: CorpusSearchOptions = {}): CorpusSearchResult[] {
    if (this.sqlite !== null) {
      try {
        return this.sqlite.search(query, this.records, opts);
      } catch {
        return this.ensureIndex().search(query, opts);
      }
    }
    return this.ensureIndex().search(query, opts);
  }

  /** Lookup authorities mapped to a specific tax form line. */
  findForFormLine(formLine: string, taxYear?: number): AuthorityRecord[] {
    return findAuthoritiesForFormLine(this.listAll(), formLine, taxYear);
  }
}

/**
 * Primary-authority CorpusStore with deterministic BM25 index and atomic JSON persistence.
 */
import { existsSync } from 'node:fs';
import {
  assertInsideRoot,
  ensureSafeDir,
  parseJsonSafe,
  readBoundedUtf8,
  writeJsonAtomic,
} from '../core/index.ts';
import { Bm25Index, findAuthoritiesForFormLine } from './bm25.ts';
import { buildAuthorityRecord, loadCorpusPackFile, parseCorpusPackJson, parseCorpusPackXml } from './importer.ts';
import { baseCitation, normalizeCitation } from './normalize.ts';
import { SEED_AUTHORITIES } from './seed.ts';
import type {
  AuthorityInput,
  AuthorityRecord,
  CorpusImportReport,
  CorpusSearchOptions,
  CorpusSearchResult,
} from './types.ts';

const CORPUS_FILE = 'corpus.json';

/** Versioned local primary-authority corpus store. */
export class CorpusStore {
  private readonly records = new Map<string, AuthorityRecord>();
  private index: Bm25Index | null = null;
  private readonly filePath: string | null;

  constructor(dataDir?: string, includeSeed = true) {
    if (dataDir !== undefined) {
      const safeDir = ensureSafeDir(dataDir);
      this.filePath = assertInsideRoot(safeDir, CORPUS_FILE);
      if (existsSync(this.filePath)) {
        this.loadFromDisk(this.filePath);
      } else if (includeSeed) {
        this.seedDefaults();
        this.persist();
      }
    } else {
      this.filePath = null;
      if (includeSeed) this.seedDefaults();
    }
  }

  private seedDefaults(): void {
    for (const item of SEED_AUTHORITIES) {
      const rec = buildAuthorityRecord(item);
      this.records.set(rec.id, rec);
    }
    this.index = null;
  }

  private loadFromDisk(path: string): void {
    const raw = readBoundedUtf8(path);
    const parsed = parseJsonSafe(raw) as { authorities?: unknown };
    const list = Array.isArray(parsed.authorities) ? parsed.authorities : [];
    const loaded = parseCorpusPackJson(JSON.stringify(list));
    for (const rec of loaded) {
      this.records.set(rec.id, rec);
    }
    this.index = null;
  }

  private persist(): void {
    if (this.filePath === null) return;
    writeJsonAtomic(this.filePath, {
      version: 1,
      authorities: this.listAll(),
    });
  }

  private ensureIndex(): Bm25Index {
    if (this.index === null) {
      this.index = new Bm25Index(this.listAll());
    }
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
  upsertMany(records: readonly AuthorityRecord[], format: 'json' | 'xml' = 'json'): CorpusImportReport {
    let imported = 0;
    let updated = 0;
    for (const rec of records) {
      if (this.records.has(rec.id)) {
        updated += 1;
      } else {
        imported += 1;
      }
      this.records.set(rec.id, rec);
    }
    this.index = null;
    this.persist();
    return { imported, updated, totalAuthorities: this.records.size, format };
  }

  /** Import an offline JSON corpus pack string. */
  importJsonPack(rawJson: string): CorpusImportReport {
    return this.upsertMany(parseCorpusPackJson(rawJson), 'json');
  }

  /** Import an offline XML corpus pack string. */
  importXmlPack(rawXml: string): CorpusImportReport {
    return this.upsertMany(parseCorpusPackXml(rawXml), 'xml');
  }

  /** Import a local JSON or XML corpus pack file safely. */
  importPackFile(filePath: string): CorpusImportReport {
    const { format, records } = loadCorpusPackFile(filePath);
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
    const base = baseCitation(norm);
    const scoped = Array.from(this.records.values()).filter((r) => taxYear === undefined || r.taxYear === taxYear);
    return scoped.find((r) => r.normalizedCitation === norm) ?? scoped.find((r) => r.normalizedCitation === base) ?? null;
  }

  /** Find all tax-year versions of a citation in the corpus. */
  findAllYearsForCitation(citation: string): AuthorityRecord[] {
    const norm = normalizeCitation(citation);
    const base = baseCitation(norm);
    return this.listAll().filter((r) => r.normalizedCitation === norm || r.normalizedCitation === base);
  }

  /** Search the corpus via BM25 + citation normalization. */
  search(query: string, opts: CorpusSearchOptions = {}): CorpusSearchResult[] {
    return this.ensureIndex().search(query, opts);
  }

  /** Lookup authorities mapped to a specific tax form line. */
  findForFormLine(formLine: string, taxYear?: number): AuthorityRecord[] {
    return findAuthoritiesForFormLine(this.listAll(), formLine, taxYear);
  }
}

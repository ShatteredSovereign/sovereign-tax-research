/**
 * Persistence and import backends used by CorpusStore.
 * Groups local collaborators so the store module stays loosely coupled.
 */
export { isLegacyCorpusVersion, mergeMissingSeedRecords, migratePersistedAuthority, overlaySeedVerifiedSubsections } from './corpus-migrate.ts';
export { loadCorpusPackFile, parseCorpusPackJson, parseCorpusPackXml } from './importer.ts';
export { loadIndexCache, saveIndexCache } from './index-cache.ts';
export { isDirectoryPack, loadDirectoryPack } from './pack-dir.ts';
export { openSqliteIndex, type SqliteCorpusIndex } from './sqlite-store.ts';
export { streamNdjsonPack, streamXmlPack } from './stream-import.ts';

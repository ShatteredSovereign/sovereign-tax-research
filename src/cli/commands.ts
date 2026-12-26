/**
 * CLI command handlers for search, verify-memo, bookmark, carryforward, import-pack, and ui.
 */
import { BookmarkStore } from '../bookmarks/index.ts';
import { assertInSet, assertTaxYear, fail, readBoundedUtf8 } from '../core/index.ts';
import { CorpusStore, buildCorpusPack, type PackSourceKind } from '../corpus/index.ts';
import { resolveModuleDataDir } from '../module-contract/index.ts';
import { startTaxResearchServer } from '../ui/index.ts';
import { verifyMemoCitations } from '../verifier/index.ts';
import { optIntFlag, reqFlag, type ParsedArgs } from './args.ts';
import { runPlaybookCommand } from './commands-positions.ts';

const DEFAULT_TAX_YEAR = 2026;
const DEFAULT_PRIOR_YEAR = 2025;
const DEFAULT_UI_PORT = 4318;
const PACK_SOURCES: ReadonlySet<PackSourceKind> = new Set(['uslm', 'ecfr', 'bundle']);

type BookmarkHandler = (store: BookmarkStore, corpus: CorpusStore, args: ParsedArgs) => unknown;

const BOOKMARK_HANDLERS: ReadonlyMap<string, BookmarkHandler> = new Map<string, BookmarkHandler>([
  ['pin', (store, corpus, args) => store.pin({
    ...(args.flags.get('id') !== undefined ? { id: reqFlag(args.flags, 'id') } : {}),
    clientId: reqFlag(args.flags, 'client'),
    taxYear: optIntFlag(args.flags, 'year') ?? DEFAULT_TAX_YEAR,
    citation: reqFlag(args.flags, 'citation'),
    returnLine: args.flags.get('line') ?? null,
    glAccount: args.flags.get('gl') ?? null,
    preparerNote: reqFlag(args.flags, 'note'),
    createdBy: reqFlag(args.flags, 'by'),
    permanent: args.flags.get('permanent') !== 'false',
  }, corpus)],
  ['list', (store, _corpus, args) => {
    const clientId = args.flags.get('client');
    const taxYear = optIntFlag(args.flags, 'year');
    return store.list({
      ...(clientId !== undefined ? { clientId } : {}),
      ...(taxYear !== undefined ? { taxYear } : {}),
    });
  }],
  ['workpaper', (store, corpus, args) =>
    store.exportWorkpaper(reqFlag(args.flags, 'client'), optIntFlag(args.flags, 'year') ?? DEFAULT_TAX_YEAR, corpus)],
]);

function withCorpusStore<T>(dataDir: string, fn: (corpus: CorpusStore) => T): T {
  const corpus = new CorpusStore(dataDir);
  try {
    return fn(corpus);
  } finally {
    corpus.close();
  }
}

function runBookmarkCommand(sub: string, args: ParsedArgs, dataDir: string): unknown {
  const fn = BOOKMARK_HANDLERS.get(sub);
  if (fn === undefined) fail('INVALID_INPUT', `Unknown bookmark subcommand: ${sub}`);
  return withCorpusStore(dataDir, (corpus) => fn(new BookmarkStore(dataDir), corpus, args));
}

type CommandHandler = (args: ParsedArgs, dataDir: string) => unknown;

const COMMAND_HANDLERS: ReadonlyMap<string, CommandHandler> = new Map<string, CommandHandler>([
  ['init', (_a, dir) => withCorpusStore(dir, (corpus) => ({ ok: true, dataDir: dir, authoritiesSeeded: corpus.listAll().length }))],
  ['search', (args, dir) => {
    const query = args.flags.get('query') ?? args.positionals.slice(1).join(' ');
    const taxYear = optIntFlag(args.flags, 'year');
    const limit = optIntFlag(args.flags, 'limit');
    return withCorpusStore(dir, (corpus) => corpus.search(query, {
      ...(taxYear !== undefined ? { taxYear } : {}),
      ...(limit !== undefined ? { limit } : {}),
    }));
  }],
  ['form-line', (args, dir) => withCorpusStore(dir, (corpus) => corpus.findForFormLine(reqFlag(args.flags, 'line'), optIntFlag(args.flags, 'year')))],
  ['import-pack', (args, dir) => withCorpusStore(dir, (corpus) => corpus.importPackFile(reqFlag(args.flags, 'file')))],
  ['build-pack', (args) => {
    const source = assertInSet(reqFlag(args.flags, 'source'), PACK_SOURCES, 'pack source');
    const year = assertTaxYear(optIntFlag(args.flags, 'year') ?? DEFAULT_TAX_YEAR, 'year');
    return buildCorpusPack({
      source,
      filePath: reqFlag(args.flags, 'file'),
      outPath: reqFlag(args.flags, 'out'),
      taxYear: year,
    });
  }],
  ['verify-memo', (args, dir) => {
    const fileFlag = args.flags.get('file');
    const memoText = fileFlag !== undefined ? readBoundedUtf8(fileFlag) : reqFlag(args.flags, 'text');
    return withCorpusStore(dir, (corpus) => verifyMemoCitations(memoText, corpus, optIntFlag(args.flags, 'year') ?? DEFAULT_TAX_YEAR));
  }],
  ['bookmark', (args, dir) => runBookmarkCommand(args.positionals[1] ?? 'list', args, dir)],
  ['carryforward', (args, dir) => withCorpusStore(dir, (corpus) => new BookmarkStore(dir).carryforward(
    optIntFlag(args.flags, 'from') ?? DEFAULT_PRIOR_YEAR,
    optIntFlag(args.flags, 'to') ?? DEFAULT_TAX_YEAR,
    corpus,
    args.flags.get('client'),
  ))],
  ['playbook', (args, dir) => runPlaybookCommand(args.positionals[1] ?? 'list', args, dir)],
  ['ui', async (args, dir) => {
    const started = await startTaxResearchServer({ dataDir: dir, port: optIntFlag(args.flags, 'port') ?? DEFAULT_UI_PORT });
    return { ok: true, url: started.url, port: started.port };
  }],
]);

/** Execute a domain CLI command and return a JSON-serializable result. */
export async function dispatchCommand(cmd: string, args: ParsedArgs): Promise<unknown> {
  const fn = COMMAND_HANDLERS.get(cmd);
  if (fn === undefined) fail('INVALID_INPUT', `Unknown command: ${cmd}`);
  const dataDir = resolveModuleDataDir(args.flags.get('data-dir') ?? '.sovereign-tax-research');
  return await fn(args, dataDir);
}

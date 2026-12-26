import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { BookmarkStore } from '../src/bookmarks/index.ts';
import { optIntFlag, parseArgs, reqFlag } from '../src/cli/args.ts';
import { checkNpmUpdate, compareSemverCore } from '../src/cli/check-update.ts';
import { runCli } from '../src/cli/main.ts';
import { buildAgeDays, buildAgeHintLine, parseIsoDateUtc } from '../src/cli/update-notice.ts';
import { assertInSet, assertNonEmptyText, assertPositiveInt, assertTaxYear, canonicalJson, readBoundedUtf8 } from '../src/core/index.ts';
import { CorpusStore, parseCorpusPackJson, parseCorpusPackXml } from '../src/corpus/index.ts';
import { PositionStore } from '../src/positions/index.ts';
import { renderDashboardHtml } from '../src/ui/index.ts';

describe('branch coverage for CLI, importer, validation, and UI rendering', () => {
  it('covers CLI arg parsing, check-update edge statuses, and update-notice edge cases', async () => {
    const parsed = parseArgs(['search', '--year=2026', '--verbose', '--query', 'IRC 179']);
    assert.equal(parsed.flags.get('year'), '2026');
    assert.equal(parsed.flags.get('verbose'), 'true');
    assert.equal(optIntFlag(parsed.flags, 'year'), 2026);
    assert.equal(optIntFlag(parsed.flags, 'missing'), undefined);
    assert.throws(() => reqFlag(parsed.flags, 'missing'), /Missing required flag/);
    assert.throws(() => optIntFlag(new Map([['n', 'abc']]), 'n'), /must be an integer/);

    assert.equal(compareSemverCore('bad', '0.2.0'), 0);
    assert.equal(compareSemverCore('0.1.0', '0.1.0'), 0);
    const upToDate = await checkNpmUpdate('sovereign-tax-research', '0.1.0', () =>
      Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify({ version: '0.1.0' })) }));
    assert.equal(upToDate.status, 'up-to-date');
    const badJson = await checkNpmUpdate('sovereign-tax-research', '0.1.0', () =>
      Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify({})) }));
    assert.equal(badJson.status, 'error');
    const http500 = await checkNpmUpdate('sovereign-tax-research', '0.1.0', () =>
      Promise.resolve({ ok: false, status: 500, text: () => Promise.resolve('') }));
    assert.equal(http500.status, 'error');

    assert.equal(parseIsoDateUtc('not-a-date'), null);
    assert.equal(parseIsoDateUtc('2026-02-30'), null);
    assert.equal(buildAgeDays('bad', new Date()), null);
    assert.equal(buildAgeHintLine({
      toolName: 'str', version: '0.1.0', releaseDate: '2026-12-26', now: new Date('2026-12-30T00:00:00Z'),
      isStderrTty: true, argv: [], env: {},
    }), null);
    assert.equal(buildAgeHintLine({
      toolName: 'str', version: '0.1.0', releaseDate: '2026-12-26', now: new Date('2027-06-01T00:00:00Z'),
      isStderrTty: true, argv: ['--format', 'json'], env: {},
    }), null);
  });

  it('covers CLI import-pack, carryforward, and error branches', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-cli-br-'));
    const run = async (argv: string[]) => {
      let out = '';
      let err = '';
      const code = await runCli(argv, { stdout: (t) => { out += t; }, stderr: (t) => { err += t; }, env: {} });
      return { code, out, err };
    };
    try {
      const packPath = join(dir, 'extra.json');
      writeFileSync(packPath, JSON.stringify([{
        id: 'us-irc-179-2025',
        kind: 'irc_section',
        citation: 'IRC §179',
        jurisdiction: 'US',
        taxYear: 2025,
        effectiveFrom: '2025-01-01',
        effectiveTo: null,
        title: 'Section 179 (2025)',
        body: 'Prior year section 179 rules.',
      }]));
      assert.equal((await run(['import-pack', '--file', packPath, '--data-dir', dir])).code, 0);
      assert.equal((await run(['build-pack', '--source', 'nope', '--file', packPath, '--out', join(dir, 'x.ndjson'), '--data-dir', dir])).code, 1);
      const uslm = join(dir, 'mini-uslm.xml');
      writeFileSync(uslm, '<uscDoc identifier="/us/usc/t26"><section identifier="/us/usc/t26/s61"><num>61</num><heading>Gross income defined</heading><content><p>Gross income means all income from whatever source derived.</p></content></section></uscDoc>');
      assert.equal((await run(['build-pack', '--source', 'uslm', '--file', uslm, '--out', join(dir, 'usc.ndjson'), '--year', '2026', '--data-dir', dir])).code, 0);
      assert.equal((await run([
        'bookmark', 'pin', '--client', 'c1', '--year', '2025', '--citation', 'IRC §179',
        '--note', '2025 election', '--by', 'tyler', '--data-dir', dir,
      ])).code, 0);
      assert.equal((await run(['carryforward', '--from', '2025', '--to', '2026', '--data-dir', dir])).code, 0);
      assert.equal((await run(['bookmark', 'bogus', '--data-dir', dir])).code, 1);
      assert.equal((await run(['playbook', 'bogus', '--data-dir', dir])).code, 1);
      const memoFile = join(dir, 'memo.txt');
      writeFileSync(memoFile, 'Relying on IRC §179 for 2026.');
      assert.equal((await run(['verify-memo', '--file', memoFile, '--year', '2026', '--data-dir', dir])).code, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('covers importer, core validation, corpus store, positions, bookmarks, and populated UI render', () => {
    assert.throws(() => assertNonEmptyText('   ', 'field'), /must not be empty/);
    assert.throws(() => assertNonEmptyText('abcdef', 'field', 3), /exceeds maximum length/);
    assert.throws(() => assertInSet('bad', new Set(['a', 'b'] as const), 'kind'), /Invalid kind/);
    assert.throws(() => assertTaxYear(1900), /between/);
    assert.equal(assertPositiveInt(5, 'n', 10), 5);
    assert.throws(() => readBoundedUtf8('nonexistent', -1), /positive safe integer/);
    assert.equal(canonicalJson({ b: 1, a: [2, 3] }), '{"a":[2,3],"b":1}');

    assert.throws(() => parseCorpusPackJson('"not-array"'), /must be an array/);
    assert.throws(() => parseCorpusPackJson('[123]'), /must be an object/);
    assert.throws(() => parseCorpusPackJson('[{"kind":123}]'), /must be a string/);
    assert.throws(() => parseCorpusPackJson('[{"kind":"irc_section","citation":"IRC §1","jurisdiction":"US","taxYear":"bad"}]'), /finite number/);
    assert.throws(() => parseCorpusPackXml('<corpus><authority><taxYear>bad</taxYear></authority></corpus>'), /invalid <taxYear>/);

    const corpus = new CorpusStore(undefined, true);
    const r1 = corpus.importJsonPack(JSON.stringify([{
      id: 'us-irc-162-2026',
      kind: 'irc_section',
      citation: 'IRC §162',
      jurisdiction: 'US',
      taxYear: 2026,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      title: 'Trade or business expenses',
      body: 'Updated body text.',
    }]));
    assert.equal(r1.updated, 1);
    const r2 = corpus.importXmlPack('<corpus><authority><kind>state_bulletin</kind><citation>LA LDR RIB-26-01</citation><jurisdiction>LA</jurisdiction><taxYear>2026</taxYear><effectiveFrom>2026-01-01</effectiveFrom><title>RIB</title><body>Guidance</body></authority></corpus>');
    assert.equal(r2.imported, 1);

    const posStore = new PositionStore();
    assert.throws(() => posStore.publishPosition({
      topicKey: 't1', layer: 'partner_playbook', taxYear: 2026, title: 'T', stance: 'S', citations: [], changedBy: 'u',
    }), /require partnerId/);
    assert.throws(() => posStore.publishPosition({
      topicKey: 't1', layer: 'client_override', taxYear: 2026, title: 'T', stance: 'S', citations: [], changedBy: 'u',
    }), /require clientId/);
    assert.throws(() => posStore.supersedePosition('missing', { stance: 'S', changedBy: 'u', reason: 'r' }), /not found/);
    assert.throws(() => posStore.addStaffReply('missing', { authorId: 'a', authorName: 'A', body: 'B' }), /not found/);
    assert.throws(() => posStore.linkOpenReturn({ returnId: 'r1', clientId: 'c1', taxYear: 2026, returnType: '1040', positionId: 'missing' }), /not found/);

    const p = posStore.publishPosition({
      id: 'p-ui', topicKey: 't-ui', layer: 'firm_mandatory', taxYear: 2026,
      title: 'Firm Rule', stance: 'Follow §7216', citations: ['IRC §7216'], changedBy: 'owner',
    });
    posStore.addStaffReply(p.id, { authorId: 's1', authorName: 'Staff', body: 'Noted', counterCitation: 'IRC §6694', flagsNeedsReview: true });
    const bmStore = new BookmarkStore();
    bmStore.pin({ clientId: 'c1', taxYear: 2026, citation: 'IRC §179', preparerNote: 'Note', createdBy: 'tyler' }, corpus);
    const html = renderDashboardHtml({
      authorities: corpus.listAll(),
      bookmarks: bmStore.listAll(),
      positions: posStore.listPositions(),
      staleAlerts: [],
    });
    assert.ok(html.includes('NEEDS REVIEW'));
    assert.ok(html.includes('Counter: IRC §6694'));
    assert.ok(html.includes('c1'));
  });

  it('covers remaining CLI optional flags, unchanged carryforward, empty workpaper, and resolution branches', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-cli-br2-'));
    const run = async (argv: string[]) => {
      let out = '';
      let err = '';
      const code = await runCli(argv, { stdout: (t) => { out += t; }, stderr: (t) => { err += t; }, env: {} });
      return { code, out, err };
    };
    try {
      assert.equal((await run(['search', 'IRC', '179', '--year', '2026', '--limit', '2', '--data-dir', dir])).code, 0);
      assert.equal((await run([
        'bookmark', 'pin', '--id', 'bm-opt', '--client', 'c2', '--year', '2026', '--citation', 'IRC §162',
        '--line', '1040-SCH-C:L28', '--gl', '6100', '--permanent', 'false', '--note', 'Test note', '--by', 'tyler', '--data-dir', dir,
      ])).code, 0);
      assert.equal((await run(['bookmark', 'list', '--year', '2026', '--data-dir', dir])).code, 0);
      assert.equal((await run(['carryforward', '--from', '2025', '--to', '2026', '--client', 'c2', '--data-dir', dir])).code, 0);
      assert.equal((await run([
        'playbook', 'publish', '--topic', 't2', '--layer', 'partner_playbook', '--partner', 'pa',
        '--title', 'T2', '--stance', 'S2', '--by', 'pa', '--data-dir', dir,
      ])).code, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    const corpus = new CorpusStore(undefined, true);
    const s162 = corpus.findByCitation('IRC §162', 2026)!;
    // Unchanged body between 2025 and 2026 -> same title/body but different year hash; test empty workpaper & unlinked bookmark
    const bm = new BookmarkStore();
    bm.pin({ clientId: 'c3', taxYear: 2025, citation: 'IRC §162', preparerNote: 'Same rule', createdBy: 'tyler' }, corpus);
    const emptyWp = bm.exportWorkpaper('c3', 2026, corpus);
    assert.equal(emptyWp.bookmarkCount, 0);
    assert.ok(emptyWp.markdown.includes('No pinned research bookmarks'));
    // Standing IRC §162 keeps the same hash across years, so carryforward is not a law change.
    const cfUnlinked = bm.carryforward(2025, 2026, corpus, 'c3');
    assert.equal(cfUnlinked.totalCarried, 1);
    assert.equal(cfUnlinked.lawChangedCount, 0);
    assert.equal(s162.temporalScope, 'standing');

    const pos = new PositionStore();
    assert.equal(pos.resolveForClient('unknown-client').signingPartnerId, null);
    const p1 = pos.publishPosition({
      id: 'pa-1', topicKey: 'top-1', layer: 'partner_playbook', partnerId: 'pa', taxYear: 2026,
      title: 'PA', stance: 'S', citations: [], changedBy: 'pa',
    });
    pos.linkOpenReturn({ returnId: 'r-1', clientId: 'c-other', taxYear: 2026, returnType: '1040', positionId: p1.id });
    assert.equal(pos.listStaleReturnAlerts('c-none').length, 0);
    assert.equal(pos.listStaleReturnAlerts().length, 0);
  });
});

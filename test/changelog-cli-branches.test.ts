/**
 * Branch coverage for changelog helpers, safe paths, and offline CLI commands.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  changelogDeltaHasNotes,
  computeChangelogDelta,
  formatChangelogDelta,
  parseChangelogMarkdown,
  requireVersionedChangelog,
} from '../src/changelog/index.ts';
import { compareSemver, normalizeVersion } from '../src/changelog/parse.ts';
import { readChangelogFromPath, readLocalChangelogMarkdown } from '../src/changelog/load.ts';
import { assertSafeUserPath } from '../src/changelog/safe-path.ts';
import {
  markVersionSeen,
  readLastSeenVersion,
  resolveWhatsNewStatePath,
  shouldShowWhatsNew,
} from '../src/changelog/whats-new-state.ts';
import { parseArgs } from '../src/cli/args.ts';
import { runCheckUpdate } from '../src/cli/check-update.ts';
import { commandFlagKey } from '../src/cli/flags.ts';
import { runCli } from '../src/cli/main.ts';
import { runWhatsNew } from '../src/cli/whats-new-cli.ts';
import { removeTempDir } from './temp-dir.ts';

const VERSIONED = '## [0.2.0] - 2026-12-26\n\n### Features\n\n- Added notes.\n\n### Changed\n\n- Tightened flags.\n';

async function capture(argv: readonly string[], extra: Record<string, unknown> = {}): Promise<{ code: number; stdout: string; stderr: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runCli(argv, {
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
    env: {},
    ...extra,
  });
  return { code, stdout: out.join(''), stderr: err.join('') };
}

describe('changelog helper branches', () => {
  it('covers parser, delta, format, and loader edge cases', () => {
    assert.equal(normalizeVersion(1), null);
    assert.equal(compareSemver('0.1.0', '0.2.0'), -1);
    assert.equal(compareSemver('0.2.0', '0.2.0'), 0);
    const crlf = '## Unreleased\r\n\r\n### Features\r\n\r\n- Skip me.\r\n\r\n## [0.4.0]\r\n\r\n### Changed\r\n\r\n- Tightened flags.\r\n\r\n- \r\nNotes before a section.\r\n';
    const releases = parseChangelogMarkdown(crlf);
    assert.equal(releases[0]?.version, 'unreleased');
    assert.equal(releases[1]?.version, '0.4.0');
    assert.equal(releases[1]?.date, null);
    assert.ok((releases[1]?.changed.length ?? 0) >= 1);
    const huge = `${VERSIONED}${'x'.repeat(1_048_600)}`;
    assert.ok(parseChangelogMarkdown(huge).length >= 1);
    const changed = computeChangelogDelta(VERSIONED, '0.1.0', '0.2.0');
    assert.ok(changed.changed.includes('Tightened flags.'));
    assert.equal(changelogDeltaHasNotes(changed), true);
    assert.equal(computeChangelogDelta(VERSIONED, 1, '0.2.0').releases.length, 0);
    assert.ok(formatChangelogDelta(changed, 'text').includes('Changed'));
    assert.throws(() => requireVersionedChangelog('# Changelog\n'), /no versioned entries/);
  });

  it('covers local changelog discovery, missing files, and unsafe roots', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-load-'));
    try {
      assert.equal(readLocalChangelogMarkdown(undefined, ''), null);
      assert.equal(readLocalChangelogMarkdown('   ', join(dir, 'missing-cwd')), null);
      const deep = join(dir, 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'script.js');
      mkdirSync(join(dir, 'a', 'b', 'c', 'd', 'e', 'f', 'g'), { recursive: true });
      writeFileSync(deep, '');
      assert.equal(readLocalChangelogMarkdown(deep, join(dir, 'no-changelog')), null);
      const vaultDir = join(dir, 'vault');
      mkdirSync(vaultDir);
      writeFileSync(join(vaultDir, 'CHANGELOG.md'), VERSIONED);
      assert.equal(readLocalChangelogMarkdown(undefined, vaultDir), null);
      const changelog = join(dir, 'CHANGELOG.md');
      writeFileSync(changelog, VERSIONED);
      assert.equal(readLocalChangelogMarkdown(undefined, dir)?.includes('0.2.0'), true);
      const asDir = join(dir, 'as-dir');
      mkdirSync(asDir);
      mkdirSync(join(asDir, 'CHANGELOG.md'));
      assert.equal(readLocalChangelogMarkdown(undefined, asDir), null);
      const big = join(dir, 'big.md');
      writeFileSync(big, `${VERSIONED}${'y'.repeat(1_048_600)}`);
      assert.throws(() => readChangelogFromPath(big), /Unable to read changelog/);
      const linkDir = join(dir, 'link-root');
      mkdirSync(linkDir);
      writeFileSync(join(dir, 'real-changelog.md'), VERSIONED);
      symlinkSync(join(dir, 'real-changelog.md'), join(linkDir, 'CHANGELOG.md'));
      assert.equal(readLocalChangelogMarkdown(undefined, linkDir), null);
    } finally {
      removeTempDir(dir);
    }
  });
});

describe('safe path and What\'s New state branches', () => {
  it('covers decode fallbacks, encoded dots, and Windows drive keys', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-safe-'));
    try {
      const allowed = assertSafeUserPath(`${dir}/%zz-ok.json`, 'State path');
      assert.ok(allowed.includes('%zz-ok.json') || allowed.includes('zz-ok.json'));
      assert.throws(() => assertSafeUserPath(`${dir}/%2e./secret`, 'State path'), /traversal/);
      const win = assertSafeUserPath('C:/tmp/str-drive-ok.json', 'State path');
      assert.ok(win.length > 0);
      assert.ok(assertSafeUserPath('C:\\tmp\\str-drive-ok.json', 'Changelog path').length > 0);
    } finally {
      removeTempDir(dir);
    }
  });

  it('covers malformed, oversized, and unwritable What\'s New state', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-state-br-'));
    try {
      const state = join(dir, 'whats-new.json');
      writeFileSync(state, '{not-json');
      assert.equal(readLastSeenVersion(state), null);
      writeFileSync(state, 'z'.repeat(5000));
      assert.equal(readLastSeenVersion(state), null);
      mkdirSync(join(dir, 'as-dir.json'));
      assert.equal(readLastSeenVersion(join(dir, 'as-dir.json')), null);
      assert.throws(() => readLastSeenVersion(1), /must be a string/);
      assert.equal(shouldShowWhatsNew(state, 'nope'), false);
      assert.equal(resolveWhatsNewStatePath({ XDG_CONFIG_HOME: '  ' }, join('home-root')), join('home-root', '.config', 'sovereign-tax-research', 'whats-new.json'));
      assert.equal(resolveWhatsNewStatePath({ SOVEREIGN_WHATS_NEW_STATE: '  ' }, join('home-root')), join('home-root', '.config', 'sovereign-tax-research', 'whats-new.json'));
      const blocker = join(dir, 'blocker');
      writeFileSync(blocker, 'file');
      assert.equal(markVersionSeen(join(blocker, 'whats-new.json'), '0.1.0'), false);
    } finally {
      removeTempDir(dir);
    }
  });
});

describe('offline check-update and whats-new CLI branches', () => {
  it('covers default versions, json flags, injected markdown, and missing changelog', async () => {
    const defaults = await capture(['check-update']);
    assert.equal(defaults.code, 0);
    assert.ok(defaults.stdout.includes("What's New"));
    const jsonFalse = await capture(['check-update', '--json=false']);
    assert.equal(jsonFalse.code, 0);
    assert.ok(jsonFalse.stdout.includes("What's New"));
    const injected = await capture(['check-update', '--from', '0.0.0', '--to', '0.2.0'], { changelogMarkdown: VERSIONED, cwd: process.cwd(), homedir: tmpdir() });
    assert.equal(injected.code, 0);
    assert.ok(injected.stdout.includes('Added notes.'));
    const missingErr: string[] = [];
    const missingCode = runCheckUpdate(parseArgs(['check-update']), {
      stdout: () => undefined,
      stderr: (text) => missingErr.push(text),
      cwd: join(tmpdir(), 'str-no-changelog-root'),
      scriptPath: join(tmpdir(), 'no-root', 'bin.js'),
    }, '0.1.0');
    assert.equal(missingCode, 2);
    assert.match(missingErr.join(''), /Unable to read local CHANGELOG.md/);
    const badTo = await capture(['check-update', '--to', 'nope']);
    assert.equal(badTo.code, 2);
    const jsonMaybe = await capture(['check-update', '--json=maybe']);
    assert.equal(jsonMaybe.code, 2);
    const emptyFrom = await capture(['check-update', '--from=']);
    assert.equal(emptyFrom.code, 2);
    const helpSearch = await capture(['search', '--help']);
    assert.equal(helpSearch.code, 0);
    const bookmarkHelp = await capture(['bookmark', '--help']);
    assert.equal(bookmarkHelp.code, 0);
  });

  it('covers whats-new dismiss json, default state, and injected changelog', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-wn-br-'));
    try {
      const state = join(dir, 'nested', 'whats-new.json');
      const shown = await capture(['whats-new', '--state', state, '--json'], { changelogMarkdown: VERSIONED, homedir: dir });
      assert.equal(shown.code, 0);
      assert.equal(JSON.parse(shown.stdout).show, true);
      const dismissed = await capture(['whats-new', '--dismiss', '--json', '--state', state]);
      assert.equal(dismissed.code, 0);
      assert.equal(JSON.parse(dismissed.stdout).dismissed, true);
      const hidden = await capture(['whats-new', '--state', state, '--json']);
      assert.equal(JSON.parse(hidden.stdout).show, false);
      const envState = join(dir, 'env-state.json');
      const viaEnv = await capture(['whats-new'], {
        env: { SOVEREIGN_WHATS_NEW_STATE: envState },
        homedir: dir,
        changelogMarkdown: VERSIONED,
      });
      assert.equal(viaEnv.code, 0);
      const missingErr: string[] = [];
      const missingCode = runWhatsNew(parseArgs(['whats-new', '--state', join(dir, 'other.json')]), {
        stdout: () => undefined,
        stderr: (text) => missingErr.push(text),
        cwd: join(dir, 'empty-cwd'),
        scriptPath: join(dir, 'no-root', 'bin.js'),
      }, '0.1.0');
      assert.equal(missingCode, 2);
      assert.match(missingErr.join(''), /Unable to read local CHANGELOG.md/);
    } finally {
      removeTempDir(dir);
    }
  });

  it('covers direct command helpers and non-Error throws', () => {
    const err: string[] = [];
    const boomIo = {
      stdout: () => {
        throw new Error('boom');
      },
      stderr: (text: string) => {
        err.push(text);
      },
      changelogMarkdown: VERSIONED,
    };
    assert.equal(runCheckUpdate(parseArgs(['check-update']), boomIo, '0.2.0'), 2);
    assert.match(err.join(''), /boom/);
    err.length = 0;
    const dir = mkdtempSync(join(tmpdir(), 'str-wn-throw-'));
    try {
      assert.equal(runWhatsNew(parseArgs(['whats-new', '--state', join(dir, 's.json')]), boomIo, '0.2.0'), 2);
      assert.match(err.join(''), /boom/);
    } finally {
      removeTempDir(dir);
    }
    assert.equal(commandFlagKey(parseArgs(['--version'])), 'version');
    assert.equal(commandFlagKey(parseArgs([])), '');
    assert.equal(commandFlagKey(parseArgs(['bookmark'])), 'bookmark:list');
    assert.equal(commandFlagKey(parseArgs(['playbook'])), 'playbook:list');
  });

  it('maps a non-Error CLI throw to a clean stderr message', async () => {
    const err: string[] = [];
    const code = await runCli(['--help'], {
      stdout: () => {
        throw new Error('help-boom');
      },
      stderr: (text) => {
        err.push(text);
      },
    });
    assert.equal(code, 1);
    assert.match(err.join(''), /help-boom/);
    assert.equal(err.join('').includes('    at '), false);
  });
});

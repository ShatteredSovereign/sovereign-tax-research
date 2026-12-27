/**
 * Keep a Changelog parser, multi-version delta, What's New state, and vault-path refusal.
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
} from '../src/changelog/index.ts';
import { compareSemver, normalizeVersion } from '../src/changelog/parse.ts';
import { readChangelogFromPath, readLocalChangelogMarkdown } from '../src/changelog/load.ts';
import { assertSafeUserPath, isVaultPath } from '../src/changelog/safe-path.ts';
import {
  markVersionSeen,
  readLastSeenVersion,
  resolveWhatsNewStatePath,
  shouldShowWhatsNew,
} from '../src/changelog/whats-new-state.ts';
import { runCli } from '../src/cli/main.ts';
import { removeTempDir } from './temp-dir.ts';

const SAMPLE = `# Changelog

## [Unreleased]

### Features

- Unreleased feature that must not appear in version deltas.

## [0.3.0] - 2026-12-26

### Features

- Added multi-hop notes.

### Bug fixes

- Fixed a parser edge.

### Tax-law updates

- Updated TY2026 figures.

## [0.2.0] - 2026-12-20

### Features

- Added carryforward.

## [0.1.0] - 2026-12-01

### Features

- Initial release.
`;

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

describe('changelog parser and multi-version aggregator', () => {
  it('parses Keep a Changelog sections and ignores unreleased notes in version hops', () => {
    const releases = parseChangelogMarkdown(SAMPLE);
    assert.equal(releases[0]?.version, 'unreleased');
    assert.equal(normalizeVersion('v0.2.0'), '0.2.0');
    assert.equal(normalizeVersion('nope'), null);
    assert.equal(compareSemver('0.3.0', '0.2.0'), 1);
    const delta = computeChangelogDelta(SAMPLE, '0.1.0', '0.3.0');
    assert.deepEqual(delta.releases.map((row) => row.version), ['0.3.0', '0.2.0']);
    assert.ok(delta.features.includes('Added multi-hop notes.'));
    assert.ok(delta.features.includes('Added carryforward.'));
    assert.equal(delta.features.includes('Unreleased feature that must not appear in version deltas.'), false);
    assert.ok(delta.bugFixes.includes('Fixed a parser edge.'));
    assert.ok(delta.taxLawUpdates.includes('Updated TY2026 figures.'));
    assert.equal(changelogDeltaHasNotes(delta), true);
    const text = formatChangelogDelta(delta, 'text');
    assert.ok(text.includes('Features'));
    assert.ok(text.includes('Bug fixes'));
    assert.ok(text.includes('Tax-law updates'));
    assert.ok(formatChangelogDelta(delta, 'markdown').includes('### Features'));
    assert.equal(JSON.parse(formatChangelogDelta(delta, 'json')).toVersion, '0.3.0');
    assert.equal(parseChangelogMarkdown('').length, 0);
    assert.equal(parseChangelogMarkdown(null).length, 0);
    assert.equal(computeChangelogDelta(SAMPLE, 'bad', '0.3.0').releases.length, 0);
    assert.equal(changelogDeltaHasNotes(computeChangelogDelta(SAMPLE, '0.3.0', '0.3.0')), false);
    assert.ok(formatChangelogDelta({}, 'text').includes('No documented changes'));
    assert.ok(formatChangelogDelta(null, 'markdown').includes('No documented changes'));
  });

  it('reads the packaged CHANGELOG.md and aggregates 0.1.0 notes', async () => {
    const markdown = readLocalChangelogMarkdown(join(process.cwd(), 'src/cli/main.ts'), process.cwd());
    assert.ok(markdown !== null && markdown.includes('## [Unreleased]'));
    const res = await capture(['check-update', '--from', '0.0.0', '--to', '0.1.0', '--json']);
    assert.equal(res.code, 0);
    const parsed = JSON.parse(res.stdout) as { offline: boolean; changelogDelta: { features: string[] } };
    assert.equal(parsed.offline, true);
    assert.ok(parsed.changelogDelta.features.length > 0);
  });
});

describe('safe changelog and state paths', () => {
  it('refuses vault segments, NUL bytes, encoded traversal, and symlink targets', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-path-'));
    try {
      assert.equal(isVaultPath(join(dir, 'vault', 'state.json')), true);
      assert.equal(isVaultPath(join(dir, '.vault', 'x')), true);
      assert.equal(isVaultPath(join(dir, 'sovereign-vault', 'x')), true);
      assert.throws(() => assertSafeUserPath(join(dir, 'vault', 'whats-new.json'), 'State path'), /vault/);
      assert.throws(() => assertSafeUserPath(`ok\0bad`, 'State path'), /NUL/);
      assert.throws(() => assertSafeUserPath(`${dir}/%2e%2e/secret`, 'State path'), /traversal/);
      assert.throws(() => assertSafeUserPath(`${dir}/../escape.json`, 'Changelog path'), /traversal/);
      assert.throws(() => assertSafeUserPath('', 'State path'), /empty/);
      const real = join(dir, 'real.json');
      writeFileSync(real, '{}\n');
      const link = join(dir, 'link.json');
      symlinkSync(real, link);
      assert.throws(() => assertSafeUserPath(link, 'State path'), /symlink/);
      const allowed = assertSafeUserPath(join(dir, 'ok.json'), 'State path');
      assert.ok(allowed.includes('ok.json'));
    } finally {
      removeTempDir(dir);
    }
  });

  it('allows ancestor OS-style temp paths and reads a regular changelog file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-cl-'));
    try {
      const changelog = join(dir, 'CHANGELOG.md');
      writeFileSync(changelog, SAMPLE);
      assert.equal(readChangelogFromPath(changelog).includes('0.3.0'), true);
      assert.throws(() => readChangelogFromPath(join(dir, 'missing.md')), /Unable to read changelog/);
      const emptyLog = join(dir, 'empty.md');
      writeFileSync(emptyLog, '# Changelog\n');
      assert.throws(() => readChangelogFromPath(emptyLog), /no versioned entries/);
    } finally {
      removeTempDir(dir);
    }
  });
});

describe('dismissible What\'s New state', () => {
  it('shows unseen notes until dismiss and then suppresses that version', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-wn-'));
    try {
      const state = join(dir, 'whats-new.json');
      assert.equal(readLastSeenVersion(state), null);
      assert.equal(shouldShowWhatsNew(state, '0.1.0'), true);
      const first = await capture(['whats-new', '--state', state]);
      assert.equal(first.code, 0);
      assert.ok(first.stdout.includes("What's New"));
      const again = await capture(['whats-new', '--state', state, '--json']);
      assert.equal(JSON.parse(again.stdout).show, true);
      const dismissed = await capture(['whats-new', '--dismiss', '--state', state]);
      assert.equal(dismissed.code, 0);
      assert.equal(readLastSeenVersion(state), '0.2.0');
      const hidden = await capture(['whats-new', '--state', state]);
      assert.equal(hidden.stdout, 'No unseen release notes.\n');
      assert.equal(shouldShowWhatsNew(state, '0.1.0'), false);
      assert.equal(shouldShowWhatsNew(state, '0.3.0'), true);
      assert.throws(() => markVersionSeen(state, 'bad'), /invalid version/);
    } finally {
      removeTempDir(dir);
    }
  });

  it('resolves the default state path from injected environment values', () => {
    const xdg = resolveWhatsNewStatePath({ XDG_CONFIG_HOME: join('xdg-root') }, join('home-root'));
    assert.equal(xdg, join('xdg-root', 'sovereign-tax-research', 'whats-new.json'));
    const home = resolveWhatsNewStatePath({}, join('home-root'));
    assert.equal(home, join('home-root', '.config', 'sovereign-tax-research', 'whats-new.json'));
    const override = resolveWhatsNewStatePath({ SOVEREIGN_WHATS_NEW_STATE: join('custom', 'state.json') }, join('home-root'));
    assert.equal(override, join('custom', 'state.json'));
  });

  it('refuses vault state and changelog paths from the CLI', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-vault-cli-'));
    try {
      mkdirSync(join(dir, 'vault'));
      const vaultState = join(dir, 'vault', 'whats-new.json');
      const stateRes = await capture(['whats-new', '--state', vaultState]);
      assert.equal(stateRes.code, 2);
      assert.match(stateRes.stderr, /vault/);
      assert.equal(stateRes.stderr.includes('    at '), false);
      const changelog = join(dir, 'vault', 'CHANGELOG.md');
      writeFileSync(changelog, SAMPLE);
      const cl = await capture(['check-update', '--changelog', changelog]);
      assert.equal(cl.code, 2);
      assert.match(cl.stderr, /vault/);
    } finally {
      removeTempDir(dir);
    }
  });
});

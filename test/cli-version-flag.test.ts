/**
 * Regression tests for str --version / -V / -v and --help / -h flags.
 */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { runCli } from '../src/cli/main.ts';
import { removeTempDir } from './temp-dir.ts';

const PKG_VERSION = (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }).version;

async function capture(argv: readonly string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runCli(argv, {
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
    env: {},
  });
  return { code, stdout: out.join(''), stderr: err.join('') };
}

describe('str CLI version & help flags', () => {
  it('prints package.json version cleanly on --version, -V, -v, and version', async () => {
    for (const flag of ['--version', '-V', '-v', 'version']) {
      const res = await capture([flag]);
      assert.equal(res.code, 0, `expected exit 0 for ${flag}`);
      assert.equal(res.stdout, `${PKG_VERSION}\n`, `expected clean version for ${flag}`);
      assert.equal(res.stderr, '');
    }
  });

  it('prints help text on --help, -h, help, and empty argv', async () => {
    for (const argv of [['--help'], ['-h'], ['help'], []]) {
      const res = await capture(argv);
      assert.equal(res.code, 0);
      assert.ok(res.stdout.startsWith('sovereign-tax-research (str)'));
    }
  });
});

describe('str feedback command', () => {
  it('prints repository, issue, and star links as JSON like sovereign-eforms and is listed in --help', async () => {
    const out: string[] = [];
    const err: string[] = [];
    const io = { stdout: (t: string) => out.push(t), stderr: (t: string) => err.push(t) };
    assert.equal(await runCli(['feedback'], io), 0);
    assert.deepEqual(JSON.parse(out.join('')), {
      repository: 'https://github.com/ShatteredSovereign/sovereign-tax-research',
      issues: 'https://github.com/ShatteredSovereign/sovereign-tax-research/issues/new/choose',
      star: 'https://github.com/ShatteredSovereign/sovereign-tax-research',
    });
    assert.equal(err.length, 0);
    out.length = 0;
    assert.equal(await runCli(['feedback', '--json'], io), 0);
    assert.equal((JSON.parse(out.join('')) as { star: string }).star, 'https://github.com/ShatteredSovereign/sovereign-tax-research');
    out.length = 0;
    assert.equal(await runCli(['--help'], io), 0);
    assert.ok(out.join('').split('\n').includes('  str feedback'));
  });

  it('does not create a data directory as a side effect', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'str-feedback-'));
    try {
      const out: string[] = [];
      assert.equal(await runCli(['feedback', '--data-dir', join(dir, 'never')], { stdout: (t) => out.push(t), stderr: () => undefined }), 2);
      assert.equal(existsSync(join(dir, 'never')), false);
    } finally {
      removeTempDir(dir);
    }
  });
});

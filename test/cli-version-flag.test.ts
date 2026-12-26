/**
 * Regression tests for str --version / -V / -v and --help / -h flags.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { runCli } from '../src/cli/main.ts';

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

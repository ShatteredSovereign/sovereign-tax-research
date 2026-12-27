/**
 * Built-binary CLI regression: unknown flags, missing values, and trailing
 * help/version args exit 2 with a clean stderr message.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { runCli } from '../src/cli/main.ts';

const ROOT = process.cwd();
const BIN = join(ROOT, 'dist', 'cli', 'bin.js');
const TSC = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');

function ensureDist(): void {
  const built = spawnSync(process.execPath, [TSC, '-p', 'tsconfig.build.json'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(built.status, 0, built.stderr || built.stdout);
  assert.equal(existsSync(BIN), true);
}

function runBin(args: readonly string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', cwd: ROOT });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

async function capture(argv: readonly string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runCli(argv, { stdout: (s) => out.push(s), stderr: (s) => err.push(s), env: {} });
  return { code, stdout: out.join(''), stderr: err.join('') };
}

describe('CLI unknown-flag hardening', () => {
  it('exits 2 for unknown flags, missing values, invalid values, and trailing help/version args', async () => {
    const cases: readonly (readonly string[])[] = [
      ['search', '--bogus', 'x'],
      ['search', '--query'],
      ['search', '--year', 'abc'],
      ['form-line'],
      ['build-pack', '--source', 'nope', '--file', 'a', '--out', 'b'],
      ['check-update', '--from'],
      ['check-update', '--from', 'not-a-version'],
      ['check-update', '--changelog'],
      ['whats-new', '--unknown'],
      ['whats-new', '--state'],
      ['feedback', '--data-dir', 'x'],
      ['feedback', 'extra'],
      ['support-info', '--nope'],
      ['billing', '--nope'],
      ['ui', '--bogus'],
      ['ui', '--port'],
      ['ui', '--port', '99999'],
      ['ui', '--open'],
      ['--help', 'extra'],
      ['-h', 'extra'],
      ['help', 'extra'],
      ['search', '--help', 'extra'],
      ['--version', 'extra'],
      ['-v', 'extra'],
      ['version', '--json'],
      ['-x'],
    ];
    for (const argv of cases) {
      const res = await capture(argv);
      assert.equal(res.code, 2, `expected exit 2 for ${argv.join(' ')}: ${res.stderr}`);
      assert.match(res.stderr, /^Error: /);
      assert.equal(res.stderr.includes('    at '), false);
      assert.equal(res.stdout.includes('    at '), false);
    }
  });

  it('still prints help and version on the documented flags', async () => {
    for (const argv of [['--help'], ['-h'], ['help'], ['--help', '--json']]) {
      const res = await capture(argv);
      assert.equal(res.code, 0, argv.join(' '));
      assert.ok(res.stdout.includes('sovereign-tax-research (str)'));
    }
    for (const argv of [['--version'], ['-v'], ['-V'], ['version']]) {
      const res = await capture(argv);
      assert.equal(res.code, 0, argv.join(' '));
      assert.match(res.stdout, /^\d+\.\d+\.\d+\n$/);
    }
  });
});

describe('built dist CLI binary', () => {
  it('invokes dist/cli/bin.js through process.execPath and fails closed', () => {
    ensureDist();
    const help = runBin(['--help']);
    assert.equal(help.status, 0);
    assert.ok(help.stdout.includes('check-update'));
    assert.ok(help.stdout.includes('whats-new'));
    const version = runBin(['--version']);
    assert.equal(version.status, 0);
    const unknown = runBin(['search', '--not-a-flag', '1']);
    assert.equal(unknown.status, 2);
    assert.match(unknown.stderr, /Unknown flag/);
    assert.equal(unknown.stderr.includes('    at '), false);
    const trailing = runBin(['--help', 'extra']);
    assert.equal(trailing.status, 2);
    const update = runBin(['check-update', '--from', '0.0.0', '--to', '0.1.0', '--json']);
    assert.equal(update.status, 0);
    assert.equal((JSON.parse(update.stdout) as { offline: boolean }).offline, true);
    const missing = runBin(['check-update', '--to']);
    assert.equal(missing.status, 2);
  });
});

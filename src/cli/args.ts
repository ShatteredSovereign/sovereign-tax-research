/**
 * Minimal deterministic CLI argument parser backed by Map (FM-026).
 * Unknown flags are collected here and rejected by the per-command allowlist.
 */
import { failUsage } from '../core/errors.ts';

/** Parsed CLI positional tokens and flag map. */
export interface ParsedArgs {
  readonly positionals: readonly string[];
  readonly flags: ReadonlyMap<string, string>;
}

const SHORT_FLAGS: ReadonlyMap<string, string> = new Map([
  ['-h', 'help'],
  ['-v', 'version'],
  ['-V', 'version'],
]);
const BOOLEAN_FLAGS: ReadonlySet<string> = new Set(['help', 'version', 'json', 'dismiss', 'needs-review', 'no-open', 'stdin']);

function consumeLongFlag(argv: readonly string[], idx: number, flags: Map<string, string>): number {
  const tok = argv[idx] ?? '';
  const eq = tok.indexOf('=');
  if (eq !== -1) {
    const key = tok.slice(2, eq);
    const value = tok.slice(eq + 1);
    if (key.length === 0) failUsage('Empty flag name.');
    flags.set(key, value);
    return idx;
  }
  const key = tok.slice(2);
  if (key.length === 0) failUsage('Empty flag name.');
  if (BOOLEAN_FLAGS.has(key)) {
    flags.set(key, 'true');
    return idx;
  }
  const next = argv[idx + 1];
  if (next !== undefined && !next.startsWith('-')) {
    flags.set(key, next);
    return idx + 1;
  }
  flags.set(key, 'true');
  return idx;
}

function consumeToken(argv: readonly string[], idx: number, flags: Map<string, string>, positionals: string[]): number {
  const tok = argv[idx] ?? '';
  const short = SHORT_FLAGS.get(tok);
  if (short !== undefined) {
    flags.set(short, 'true');
    return idx;
  }
  if (tok.startsWith('--')) return consumeLongFlag(argv, idx, flags);
  if (tok.startsWith('-')) failUsage(`Unknown flag ${tok}.`);
  positionals.push(tok);
  return idx;
}

/** Parse argv tokens into positional arguments and --key value flags. */
export function parseArgs(argv: readonly string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    i = consumeToken(argv, i, flags, positionals);
  }
  return { positionals, flags };
}

/** Require a string flag or throw a usage error (exit 2). */
export function reqFlag(flags: ReadonlyMap<string, string>, name: string): string {
  const val = flags.get(name);
  if (val === undefined || val.trim().length === 0 || val === 'true') {
    failUsage(`Missing required flag: --${name}`);
  }
  return val;
}

/** Parse an optional integer flag. Invalid values fail closed as usage errors. */
export function optIntFlag(flags: ReadonlyMap<string, string>, name: string): number | undefined {
  const raw = flags.get(name);
  if (raw === undefined) return undefined;
  if (raw === 'true' || raw.trim() === '') failUsage(`Flag --${name} requires a value.`);
  const num = Number(raw);
  if (!Number.isSafeInteger(num)) failUsage(`Flag --${name} must be an integer.`);
  return num;
}

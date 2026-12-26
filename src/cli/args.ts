/**
 * Minimal deterministic CLI argument parser backed by Map (FM-026).
 */
import { fail } from '../core/index.ts';

/** Parsed CLI positional tokens and flag map. */
export interface ParsedArgs {
  readonly positionals: readonly string[];
  readonly flags: ReadonlyMap<string, string>;
}

function consumeFlag(argv: readonly string[], idx: number, flags: Map<string, string>): number {
  const tok = argv[idx] ?? '';
  const eq = tok.indexOf('=');
  if (eq !== -1) {
    flags.set(tok.slice(2, eq), tok.slice(eq + 1));
    return idx;
  }
  const key = tok.slice(2);
  const next = argv[idx + 1];
  if (next !== undefined && !next.startsWith('--')) {
    flags.set(key, next);
    return idx + 1;
  }
  flags.set(key, 'true');
  return idx;
}

/** Parse argv tokens into positional arguments and --key value flags. */
export function parseArgs(argv: readonly string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i] ?? '';
    if (tok.startsWith('--')) {
      i = consumeFlag(argv, i, flags);
    } else {
      positionals.push(tok);
    }
  }
  return { positionals, flags };
}

/** Require a string flag or throw INVALID_INPUT. */
export function reqFlag(flags: ReadonlyMap<string, string>, name: string): string {
  const val = flags.get(name);
  if (val === undefined || val.trim().length === 0) {
    fail('INVALID_INPUT', `Missing required flag: --${name}`);
  }
  return val;
}

/** Parse an optional integer flag. */
export function optIntFlag(flags: ReadonlyMap<string, string>, name: string): number | undefined {
  const raw = flags.get(name);
  if (raw === undefined) return undefined;
  const num = Number(raw);
  if (!Number.isSafeInteger(num)) {
    fail('INVALID_INPUT', `Flag --${name} must be an integer`);
  }
  return num;
}

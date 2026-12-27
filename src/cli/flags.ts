/**
 * Per-command CLI flag allowlists. Unknown flags, missing values, and invalid
 * values fail closed with exit code 2.
 */
import type { ParsedArgs } from './args.ts';
import { failUsage } from '../core/errors.ts';

interface FlagSpec {
  readonly valued: ReadonlySet<string>;
  readonly booleans: ReadonlySet<string>;
}

const DATA = ['data-dir'] as const;

function spec(valued: readonly string[], booleans: readonly string[] = []): FlagSpec {
  return { valued: new Set(valued), booleans: new Set(booleans) };
}

const COMMAND_FLAGS: ReadonlyMap<string, FlagSpec> = new Map([
  ['init', spec([...DATA])],
  ['search', spec(['query', 'year', 'limit', ...DATA])],
  ['form-line', spec(['line', 'year', ...DATA])],
  ['import-pack', spec(['file', ...DATA])],
  ['build-pack', spec(['source', 'file', 'out', 'year', ...DATA])],
  ['verify-memo', spec(['text', 'file', 'year', ...DATA])],
  ['bookmark:pin', spec(['id', 'client', 'year', 'citation', 'note', 'by', 'line', 'gl', 'permanent', ...DATA])],
  ['bookmark:list', spec(['client', 'year', ...DATA])],
  ['bookmark:workpaper', spec(['client', 'year', ...DATA])],
  ['carryforward', spec(['from', 'to', 'client', ...DATA])],
  ['playbook:publish', spec(['id', 'topic', 'layer', 'partner', 'client', 'title', 'stance', 'citations', 'by', ...DATA])],
  ['playbook:supersede', spec(['id', 'stance', 'by', 'reason', 'citations', ...DATA])],
  ['playbook:reply', spec(['id', 'author-id', 'author-name', 'body', 'counter-citation', ...DATA], ['needs-review'])],
  ['playbook:assign-client', spec(['client', 'name', 'partner', 'preparers', 'reviewers', ...DATA])],
  ['playbook:resolve', spec(['client', ...DATA])],
  ['playbook:alerts', spec(['client', ...DATA])],
  ['playbook:list', spec([...DATA])],
  ['ui', spec(['port', ...DATA], ['no-open'])],
  ['license:status', spec(['public-key-file', 'as-of', ...DATA], ['json'])],
  ['license:activate', spec(['key', 'file', 'license-file', 'public-key-file', ...DATA], ['json', 'stdin'])],
  ['license:deactivate', spec([...DATA], ['json'])],
  ['check-update', spec(['from', 'to', 'changelog'], ['json'])],
  ['whats-new', spec(['state'], ['dismiss', 'json'])],
  ['feedback', spec([], ['json'])],
  ['support-info', spec(['license-file', 'public-key-file'], ['json'])],
  ['--support-info', spec(['license-file', 'public-key-file'], ['json'])],
  ['billing', spec(['license-file', 'public-key-file'], ['json'])],
  ['--billing', spec(['license-file', 'public-key-file'], ['json'])],
  ['help', spec([], ['help', 'json'])],
  ['--help', spec([], ['help', 'json'])],
  ['-h', spec([], ['help', 'json'])],
  ['version', spec([], ['version'])],
  ['--version', spec([], ['version'])],
  ['-v', spec([], ['version'])],
  ['-V', spec([], ['version'])],
]);

const HELP_COMMANDS: ReadonlySet<string> = new Set(['help', '--help', '-h', '']);
const VERSION_COMMANDS: ReadonlySet<string> = new Set(['version', '--version', '-v', '-V']);
const MAX_POSITIONALS: ReadonlyMap<string, number> = new Map([
  ['search', Number.POSITIVE_INFINITY],
  ['bookmark', 2],
  ['playbook', 2],
  ['license', 3],
]);

function nestedCommandKey(cmd: string, sub: string | undefined): string | null {
  if (cmd === 'bookmark') return `bookmark:${sub ?? 'list'}`;
  if (cmd === 'playbook') return `playbook:${sub ?? 'list'}`;
  if (cmd === 'license') return `license:${sub ?? 'status'}`;
  return null;
}

/** Resolve the allowlist key for a parsed command, including bookmark/playbook subcommands. */
export function commandFlagKey(args: ParsedArgs): string {
  const cmd = args.positionals[0] ?? '';
  const nested = nestedCommandKey(cmd, args.positionals[1]);
  if (nested !== null) return nested;
  if (cmd !== '') return cmd;
  if (args.flags.has('help')) return 'help';
  if (args.flags.has('version')) return 'version';
  return cmd;
}

function assertBooleanValue(name: string, value: string): void {
  if (value === 'true' || value === 'false') return;
  failUsage(`Flag --${name} must be true or false.`);
}

function assertValuedFlag(name: string, value: string): void {
  if (value === 'true' || value.trim() === '') failUsage(`Flag --${name} requires a value.`);
}

function assertFlagValue(name: string, value: string, allowed: FlagSpec): void {
  if (allowed.booleans.has(name)) {
    assertBooleanValue(name, value);
    return;
  }
  if (allowed.valued.has(name)) {
    assertValuedFlag(name, value);
    return;
  }
  failUsage(`Unknown flag --${name}.`);
}

/** Reject unknown flags and missing/invalid values for a command. */
export function assertCommandFlags(commandKey: string, flags: ReadonlyMap<string, string>): void {
  const allowed = COMMAND_FLAGS.get(commandKey);
  if (allowed === undefined) failUsage(`Unknown command: ${commandKey}`);
  for (const [name, value] of flags) assertFlagValue(name, value, allowed);
}

function maxHelpPositionals(cmd: string): number {
  if (cmd === 'license') return 3;
  return cmd === 'bookmark' || cmd === 'playbook' ? 2 : 1;
}

/** Reject unexpected trailing positionals. Search may take query words. */
export function assertCommandPositionals(args: ParsedArgs): void {
  const cmd = args.positionals[0] ?? '';
  const max = MAX_POSITIONALS.get(cmd) ?? 1;
  if (args.positionals.length > max) failUsage(`Unexpected argument: ${args.positionals[max] ?? ''}`);
}

/** Reject trailing arguments after a command-scoped --help. */
export function assertHelpPositionals(args: ParsedArgs): void {
  const cmd = args.positionals[0] ?? '';
  const max = maxHelpPositionals(cmd);
  if (args.positionals.length > max) failUsage(`Unexpected argument: ${args.positionals[max] ?? ''}`);
}

function extraMetaPositionals(args: ParsedArgs, tokens: ReadonlySet<string>): readonly string[] {
  const cmd = args.positionals[0] ?? '';
  return tokens.has(cmd) ? args.positionals.slice(1) : args.positionals;
}

function assertAllowedMetaFlags(flags: ReadonlyMap<string, string>, allowed: ReadonlySet<string>): void {
  for (const name of flags.keys()) {
    if (!allowed.has(name)) failUsage(`Unknown flag --${name}.`);
  }
}

/** Reject trailing arguments after --help / --version. */
export function assertMetaTrailing(args: ParsedArgs, kind: 'help' | 'version'): void {
  const tokens = kind === 'help' ? HELP_COMMANDS : VERSION_COMMANDS;
  const extraPositionals = extraMetaPositionals(args, tokens);
  if (extraPositionals.length > 0) failUsage(`Unexpected argument: ${extraPositionals[0] ?? ''}`);
  const allowed = kind === 'help' ? new Set(['help', 'json']) : new Set(['version']);
  assertAllowedMetaFlags(args.flags, allowed);
}

/** True when argv is a help request. */
export function isHelpCommand(cmd: string | undefined, flags: ReadonlyMap<string, string>): boolean {
  return cmd === undefined || HELP_COMMANDS.has(cmd) || flags.has('help');
}

/** True when argv is a version request. */
export function isVersionCommand(cmd: string | undefined, flags: ReadonlyMap<string, string>): boolean {
  return (cmd !== undefined && VERSION_COMMANDS.has(cmd)) || flags.has('version');
}

const PACK_SOURCES: ReadonlySet<string> = new Set(['uslm', 'ecfr', 'bundle']);
const MAX_TCP_PORT = 65_535;

function assertUiPortFlag(flags: ReadonlyMap<string, string>): void {
  const port = flags.get('port');
  if (port === undefined) return;
  const n = Number(port);
  if (!Number.isSafeInteger(n) || n < 0 || n > MAX_TCP_PORT) failUsage('Flag --port must be an integer 0..65535.');
}

function assertPermanentFlag(flags: ReadonlyMap<string, string>): void {
  const permanent = flags.get('permanent');
  if (permanent !== undefined && permanent !== 'true' && permanent !== 'false') {
    failUsage('Flag --permanent must be true or false.');
  }
}

/** Reject invalid enumerated option values. */
export function assertKnownOptionValues(commandKey: string, flags: ReadonlyMap<string, string>): void {
  if (commandKey === 'build-pack') {
    const source = flags.get('source');
    if (source !== undefined && !PACK_SOURCES.has(source)) failUsage(`Invalid --source: ${source}`);
  }
  if (commandKey === 'ui') assertUiPortFlag(flags);
  if (commandKey === 'bookmark:pin') assertPermanentFlag(flags);
}

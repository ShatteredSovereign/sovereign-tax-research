/**
 * Main CLI router for sovereign-tax-research (str).
 */
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OLRC_DOWNLOAD_URL } from '../corpus/pack-builder/index.ts';
import { findPackageFacts } from '../support/package-facts.ts';
import { parseArgs } from './args.ts';
import { runCheckUpdate } from './check-update.ts';
import { dispatchCommand } from './commands.ts';
import {
  assertCommandFlags,
  assertCommandPositionals,
  assertHelpPositionals,
  assertKnownOptionValues,
  assertMetaTrailing,
  commandFlagKey,
  isHelpCommand,
  isVersionCommand,
} from './flags.ts';
import { buildAgeHintLine } from './update-notice.ts';
import { BILLING_HELP, SUPPORT_INFO_HELP, trySupportOrBillingCommand } from './support-info-cli.ts';
import { isCliUsageError } from '../core/errors.ts';
import { runWhatsNew } from './whats-new-cli.ts';

export const CLI_VERSION = findPackageFacts(dirname(fileURLToPath(import.meta.url))).version;
export const CLI_RELEASE_DATE = '2026-12-26';

/** Injectable CLI I/O streams and environment hooks. */
export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly isStderrTty?: boolean;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly now?: Date;
  readonly homedir?: string;
  readonly cwd?: string;
  readonly changelogMarkdown?: string;
}

const FEEDBACK_LINKS = {
  repository: 'https://github.com/ShatteredSovereign/sovereign-tax-research',
  issues: 'https://github.com/ShatteredSovereign/sovereign-tax-research/issues/new/choose',
  star: 'https://github.com/ShatteredSovereign/sovereign-tax-research',
} as const;

const HELP_TEXT = `sovereign-tax-research (str) v${CLI_VERSION}
Offline primary-authority tax research, deterministic citation verification, client bookmarks, and partner playbooks.

Commands:
  str init [--data-dir DIR]
  str search --query TEXT [--year YYYY] [--limit N]
  str form-line --line FORM:LINE [--year YYYY]
  str import-pack --file PATH.(json|xml|ndjson|jsonl)|PACK_DIR
  str build-pack --source uslm|ecfr|bundle --file PATH --out PATH.(ndjson|dir) [--year YYYY]
  OLRC Title 26 XML: ${OLRC_DOWNLOAD_URL}
  str verify-memo (--text TEXT | --file PATH) [--year YYYY]
  str bookmark pin --client ID --year YYYY --citation CITE --note TEXT --by USER [--line L] [--gl ACCT]
  str bookmark list [--client ID] [--year YYYY]
  str bookmark workpaper --client ID --year YYYY
  str carryforward --from YYYY --to YYYY [--client ID]
  str playbook publish|supersede|reply|assign-client|resolve|alerts|list ...
  str ui [--port 4318] [--data-dir DIR]
  str check-update [--from VER] [--to VER] [--json] [--changelog PATH]
  str whats-new [--dismiss] [--state PATH] [--json]
  str feedback
  str --version | -V | -v
${SUPPORT_INFO_HELP}
${BILLING_HELP}
`;

function maybeEmitAgeHint(argv: readonly string[], io: CliIo): void {
  const hint = buildAgeHintLine({
    toolName: 'str',
    version: CLI_VERSION,
    releaseDate: CLI_RELEASE_DATE,
    now: io.now ?? new Date(),
    isStderrTty: io.isStderrTty === true,
    argv,
    env: io.env ?? process.env,
  });
  if (hint !== null) io.stderr(`${hint}\n`);
}

function isFailedVerification(cmd: string, result: unknown): boolean {
  if (cmd !== 'verify-memo' || typeof result !== 'object' || result === null) return false;
  return (result as { verified?: boolean }).verified === false;
}

function usageExit(io: CliIo, err: unknown): number {
  io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  return 2;
}

function changelogIo(io: CliIo): {
  stdout: CliIo['stdout'];
  stderr: CliIo['stderr'];
  cwd?: string;
  changelogMarkdown?: string;
  env?: Readonly<Record<string, string | undefined>>;
  homedir?: string;
} {
  return {
    stdout: io.stdout,
    stderr: io.stderr,
    ...(io.cwd !== undefined ? { cwd: io.cwd } : {}),
    ...(io.changelogMarkdown !== undefined ? { changelogMarkdown: io.changelogMarkdown } : {}),
    ...(io.env !== undefined ? { env: io.env } : {}),
    ...(io.homedir !== undefined ? { homedir: io.homedir } : {}),
  };
}

async function runDomainCommand(cmd: string, args: ReturnType<typeof parseArgs>, io: CliIo): Promise<number> {
  try {
    const result = await dispatchCommand(cmd, args);
    io.stdout(`${JSON.stringify(result, null, 2)}\n`);
    return isFailedVerification(cmd, result) ? 1 : 0;
  } catch (err) {
    if (isCliUsageError(err)) return usageExit(io, err);
    io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}

function handleHelpOrVersion(args: ReturnType<typeof parseArgs>, io: CliIo): number | null {
  const cmd = args.positionals[0];
  if (isVersionCommand(cmd, args.flags)) {
    assertMetaTrailing(args, 'version');
    io.stdout(`${CLI_VERSION}\n`);
    return 0;
  }
  if (cmd === undefined || isHelpCommand(cmd, args.flags)) {
    if (cmd === undefined || cmd === 'help' || cmd === '--help' || cmd === '-h') {
      assertMetaTrailing(args, 'help');
    } else {
      assertHelpPositionals(args);
      const rest = new Map(args.flags);
      rest.delete('help');
      rest.delete('json');
      assertCommandFlags(commandFlagKey(args), rest);
    }
    io.stdout(HELP_TEXT);
    return 0;
  }
  return null;
}

async function dispatchParsed(args: ReturnType<typeof parseArgs>, io: CliIo): Promise<number> {
  const meta = handleHelpOrVersion(args, io);
  if (meta !== null) return meta;
  const cmd = args.positionals[0] ?? '';
  const key = commandFlagKey(args);
  assertCommandPositionals(args);
  assertCommandFlags(key, args.flags);
  assertKnownOptionValues(key, args.flags);
  if (cmd === 'feedback') {
    io.stdout(`${JSON.stringify(FEEDBACK_LINKS, null, 2)}\n`);
    return 0;
  }
  if (cmd === 'check-update') return runCheckUpdate(args, changelogIo(io), CLI_VERSION);
  if (cmd === 'whats-new') return runWhatsNew(args, changelogIo(io), CLI_VERSION);
  return runDomainCommand(cmd, args, io);
}

/** Run the CLI and return a process exit code. */
export async function runCli(argv: readonly string[], io: CliIo): Promise<number> {
  maybeEmitAgeHint(argv, io);
  try {
    const metaOut = trySupportOrBillingCommand(argv, { appSlug: 'tax-research', taxPackVersion: '2026.1' });
    if (metaOut !== null) {
      io.stdout(`${metaOut}\n`);
      return 0;
    }
    return await dispatchParsed(parseArgs(argv), io);
  } catch (err) {
    if (isCliUsageError(err)) return usageExit(io, err);
    io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}

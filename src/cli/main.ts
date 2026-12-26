/**
 * Main CLI router for sovereign-tax-research (str).
 */
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OLRC_DOWNLOAD_URL } from '../corpus/pack-builder/index.ts';
import { findPackageFacts } from '../support/package-facts.ts';
import { parseArgs } from './args.ts';
import { CHECK_UPDATE_FAILED, CHECK_UPDATE_OK, checkNpmUpdate, type FetchLike } from './check-update.ts';
import { dispatchCommand } from './commands.ts';
import { buildAgeHintLine } from './update-notice.ts';
import { BILLING_HELP, SUPPORT_INFO_HELP, trySupportOrBillingCommand } from './support-info-cli.ts';

export const CLI_VERSION = findPackageFacts(dirname(fileURLToPath(import.meta.url))).version;
export const CLI_RELEASE_DATE = '2026-12-26';
export const CLI_PACKAGE_NAME = 'sovereign-tax-research';

const VERSION_TOKENS: ReadonlySet<string> = new Set(['version', '--version', '-V', '-v']);
const HELP_TOKENS: ReadonlySet<string> = new Set(['', 'help', '--help', '-h']);

/** Injectable CLI I/O streams and environment hooks. */
export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly isStderrTty?: boolean;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly now?: Date;
  readonly fetchImpl?: FetchLike;
}

/** Non-intrusive feedback links, matching the sovereign-eforms `feedback` command shape. */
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
  str check-update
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

function isVersionRequest(cmd: string | undefined, flags: ReadonlyMap<string, string>): boolean {
  return (cmd !== undefined && VERSION_TOKENS.has(cmd)) || flags.has('version');
}

function isHelpRequest(cmd: string, flags: ReadonlyMap<string, string>): boolean {
  return HELP_TOKENS.has(cmd) || flags.has('help');
}

/** Run the CLI and return a process exit code. */
export async function runCli(argv: readonly string[], io: CliIo): Promise<number> {
  maybeEmitAgeHint(argv, io);
  const metaOut = trySupportOrBillingCommand(argv, { appSlug: 'tax-research', taxPackVersion: '2026.1' });
  if (metaOut !== null) {
    io.stdout(`${metaOut}\n`);
    return 0;
  }
  const args = parseArgs(argv);
  const cmd = args.positionals[0];
  if (isVersionRequest(cmd, args.flags)) {
    io.stdout(`${CLI_VERSION}\n`);
    return 0;
  }
  if (cmd === undefined || isHelpRequest(cmd, args.flags)) {
    io.stdout(HELP_TEXT);
    return 0;
  }
  if (cmd === 'feedback') {
    io.stdout(`${JSON.stringify(FEEDBACK_LINKS, null, 2)}\n`);
    return 0;
  }
  if (cmd === 'check-update') {
    const res = await checkNpmUpdate(CLI_PACKAGE_NAME, CLI_VERSION, io.fetchImpl);
    io.stdout(`${JSON.stringify(res, null, 2)}\n`);
    return res.status === 'error' ? CHECK_UPDATE_FAILED : CHECK_UPDATE_OK;
  }
  return runDomainCommand(cmd, args, io);
}

async function runDomainCommand(cmd: string, args: ReturnType<typeof parseArgs>, io: CliIo): Promise<number> {
  try {
    const result = await dispatchCommand(cmd, args);
    io.stdout(`${JSON.stringify(result, null, 2)}\n`);
    return isFailedVerification(cmd, result) ? 1 : 0;
  } catch (err) {
    io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}

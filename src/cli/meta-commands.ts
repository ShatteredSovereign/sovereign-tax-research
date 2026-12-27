/**
 * CLI handlers for feedback, offline changelog commands, and the loopback UI.
 */
import type { ParsedArgs } from './args.ts';
import { runCheckUpdate } from './check-update.ts';
import { LICENSE_HELP, runLicenseCommand } from './license-command.ts';

export { LICENSE_HELP };
import { runUiCommand } from './ui-launch.ts';
import { runWhatsNew } from './whats-new-cli.ts';

const FEEDBACK_LINKS = {
  repository: 'https://github.com/ShatteredSovereign/sovereign-tax-research',
  issues: 'https://github.com/ShatteredSovereign/sovereign-tax-research/issues/new/choose',
  star: 'https://github.com/ShatteredSovereign/sovereign-tax-research',
} as const;

/** Streams and changelog hooks used by meta CLI commands. */
export interface MetaCommandIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly cwd?: string;
  readonly changelogMarkdown?: string;
  readonly homedir?: string;
  readonly readStdin?: () => Promise<string>;
}

function changelogIo(io: MetaCommandIo): {
  stdout: MetaCommandIo['stdout'];
  stderr: MetaCommandIo['stderr'];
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

function licenseIo(io: MetaCommandIo): {
  stdout: MetaCommandIo['stdout'];
  env?: Readonly<Record<string, string | undefined>>;
  readStdin?: () => Promise<string>;
} {
  return {
    stdout: io.stdout,
    ...(io.env !== undefined ? { env: io.env } : {}),
    ...(io.readStdin !== undefined ? { readStdin: io.readStdin } : {}),
  };
}

/** Dispatch feedback, license, check-update, whats-new, and ui. Returns null for other commands. */
export async function dispatchMetaCommand(
  cmd: string,
  args: ParsedArgs,
  io: MetaCommandIo,
  version: string,
): Promise<number | null> {
  if (cmd === 'feedback') {
    io.stdout(`${JSON.stringify(FEEDBACK_LINKS, null, 2)}\n`);
    return 0;
  }
  if (cmd === 'license') return runLicenseCommand(args, licenseIo(io));
  if (cmd === 'check-update') return runCheckUpdate(args, changelogIo(io), version);
  if (cmd === 'whats-new') return runWhatsNew(args, changelogIo(io), version);
  if (cmd === 'ui') return runUiCommand(args, io);
  return null;
}

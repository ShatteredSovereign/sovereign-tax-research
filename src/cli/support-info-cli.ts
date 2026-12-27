/**
 * `support-info` CLI command: prints the zero-PII Support Info header for pasting
 * into an email to support@infinitesystems.org. Plain text by default, JSON with `--json`.
 *
 * Optional license input (never printed): `--license-file <path>`, or the
 * `--public-key-file <path>` naming the Ed25519 license public key.
 */
import {
  formatSupportInfoJson,
  formatSupportInfoText,
  getSupportInfo,
  readLicenseKeyFile,
  type SupportInfoOptions,
} from '../support/support-info.ts';
import { resolveLicensePublicKey } from '../support/license-public-key.ts';
import { parseArgs } from './args.ts';
import { assertCommandFlags } from './flags.ts';
import { failUsage } from '../core/errors.ts';

export const SUPPORT_INFO_COMMAND = 'support-info';
export const SUPPORT_INFO_HELP =
  '  support-info [--json] [--license-file <path> --public-key-file <path>]   Print zero-PII Support Info for support email';

/** App-specific inputs for the support-info command. */
export interface SupportInfoCliOptions {
  readonly taxPackVersion: string;
  readonly envPublicKey?: string;
}

function readFlagFile(argv: readonly string[], flag: string): string | undefined {
  const path = flagValue(argv, flag);
  return path === undefined ? undefined : readLicenseKeyFile(path);
}

function flagValue(argv: readonly string[], flag: string): string | undefined {
  const idx = argv.indexOf(flag);
  const value = idx >= 0 ? argv[idx + 1] : undefined;
  return value === undefined || value.startsWith('-') ? undefined : value;
}

function assertMetaArgv(command: string, argv: readonly string[]): void {
  const parsed = parseArgs(argv);
  if (parsed.positionals.length > 0) {
    failUsage(`Unexpected argument: ${parsed.positionals[0] ?? ''}`);
  }
  assertCommandFlags(command, parsed.flags);
}

/** Renders the command output for the given arguments (arguments after `support-info`). */
export function renderSupportInfoCommand(argv: readonly string[], options: SupportInfoCliOptions): string {
  assertMetaArgv('support-info', argv);
  const licenseKey = readFlagFile(argv, '--license-file');
  const publicKey = resolveLicensePublicKey(flagValue(argv, '--public-key-file'), options.envPublicKey);
  const infoOptions: SupportInfoOptions = {
    taxPackVersion: options.taxPackVersion,
    ...(licenseKey === undefined ? {} : { licenseKey }),
    ...(publicKey === null ? {} : { publicKey }),
    ...(options.envPublicKey === undefined ? {} : { envPublicKey: options.envPublicKey }),
  };
  const info = getSupportInfo(infoOptions);
  return argv.includes('--json') ? formatSupportInfoJson(info) : formatSupportInfoText(info);
}

/** True when argv names the support-info command (also accepts `--support-info`). */
export function isSupportInfoRequest(argv: readonly string[]): boolean {
  return argv[0] === SUPPORT_INFO_COMMAND || argv[0] === '--support-info';
}

export { BILLING_HELP, isBillingRequest, renderBillingCommand, renderBillingFromParsed } from './billing-cli.ts';
import { isBillingRequest, renderBillingCommand } from './billing-cli.ts';

/** Handles either `support-info` or `billing` in a single branch to preserve router complexity ratchets. */
export function trySupportOrBillingCommand(
  argv: readonly string[],
  options: { readonly appSlug: string; readonly taxPackVersion: string; readonly envPublicKey?: string },
): string | null {
  if (isSupportInfoRequest(argv)) {
    return renderSupportInfoCommand(argv.slice(1), {
      taxPackVersion: options.taxPackVersion,
      ...(options.envPublicKey === undefined ? {} : { envPublicKey: options.envPublicKey }),
    });
  }
  if (isBillingRequest(argv)) return renderBillingCommand(argv.slice(1), options);
  return null;
}

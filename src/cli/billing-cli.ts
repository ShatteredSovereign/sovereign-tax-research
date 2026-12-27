/**
 * `billing` CLI command: prints local license status and strictly user-initiated
 * Upgrade / Manage or Cancel Renewal URLs. Plain text by default, JSON with `--json`.
 *
 * Zero network calls, zero telemetry, zero PII.
 */
import {
  buildBillingSummary,
  formatBillingJson,
  formatBillingText,
} from '../support/billing-links.ts';
import { resolveLicensePublicKey } from '../support/license-public-key.ts';
import {
  getSupportInfo,
  readLicenseKeyFile,
  type SupportInfoOptions,
} from '../support/support-info.ts';
import { parseArgs } from './args.ts';
import { assertCommandFlags } from './flags.ts';
import { failUsage } from '../core/errors.ts';

export const BILLING_COMMAND = 'billing';
export const BILLING_HELP =
  '  billing [--json] [--license-file <path> --public-key-file <path>]        Show local license status and Upgrade / Manage / Cancel URLs';

/** App-specific inputs for the billing command. */
export interface BillingCliOptions {
  readonly appSlug: string;
  readonly taxPackVersion: string;
  readonly envPublicKey?: string;
}

/** Parsed CLI arguments subset used by routers that pre-parse flags. */
export interface ParsedBillingFlags {
  readonly flags: ReadonlyMap<string, string>;
  readonly bools: ReadonlySet<string>;
}

function flagValue(argv: readonly string[], flag: string): string | undefined {
  const idx = argv.indexOf(flag);
  const value = idx >= 0 ? argv[idx + 1] : undefined;
  return value === undefined || value.startsWith('-') ? undefined : value;
}

function assertBillingArgv(argv: readonly string[]): void {
  const parsed = parseArgs(argv);
  if (parsed.positionals.length > 0) failUsage(`Unexpected argument: ${parsed.positionals[0] ?? ''}`);
  assertCommandFlags('billing', parsed.flags);
}

function readFlagFile(argv: readonly string[], flag: string): string | undefined {
  const path = flagValue(argv, flag);
  return path === undefined ? undefined : readLicenseKeyFile(path);
}

/** True when argv names the billing command (also accepts `--billing`). */
export function isBillingRequest(argv: readonly string[]): boolean {
  return argv[0] === BILLING_COMMAND || argv[0] === '--billing';
}

/** Renders the billing command output for arguments after `billing`. */
export function renderBillingCommand(argv: readonly string[], options: BillingCliOptions): string {
  assertBillingArgv(argv);
  const licenseKey = readFlagFile(argv, '--license-file');
  const publicKey = resolveLicensePublicKey(flagValue(argv, '--public-key-file'), options.envPublicKey);
  const infoOptions: SupportInfoOptions = {
    taxPackVersion: options.taxPackVersion,
    ...(licenseKey === undefined ? {} : { licenseKey }),
    ...(publicKey === null ? {} : { publicKey }),
    ...(options.envPublicKey === undefined ? {} : { envPublicKey: options.envPublicKey }),
  };
  const summary = buildBillingSummary(getSupportInfo(infoOptions), options.appSlug);
  return argv.includes('--json') ? formatBillingJson(summary) : formatBillingText(summary);
}

/** Renders billing output from a pre-parsed CLI argument object. */
export function renderBillingFromParsed(args: ParsedBillingFlags, options: BillingCliOptions): string {
  const argv: string[] = [];
  if (args.bools.has('json')) argv.push('--json');
  const lic = args.flags.get('license-file');
  if (lic !== undefined) argv.push('--license-file', lic);
  const pub = args.flags.get('public-key-file');
  if (pub !== undefined) argv.push('--public-key-file', pub);
  return renderBillingCommand(argv, options);
}

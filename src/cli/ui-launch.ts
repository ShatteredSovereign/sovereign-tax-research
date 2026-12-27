/**
 * str ui launcher: loopback-only bind, optional browser open, keep-alive until shutdown.
 */
import { ensureSafeDir } from '../core/index.ts';
import { resolveModuleDataDir } from '../module-contract/index.ts';
import { resolveLicensePublicKey } from '../support/license-public-key.ts';
import { startTaxResearchServer, type StartedServer } from '../ui/index.ts';
import { assertUiPort } from '../ui/loopback.ts';
import { optIntFlag, type ParsedArgs } from './args.ts';
import { openLoopbackBrowser } from './browser-open.ts';

/** Decide whether the launcher should open a browser. */
export function shouldOpenBrowser(flags: ReadonlyMap<string, string>, stdoutIsTty: boolean, ci: boolean): boolean {
  if (flags.get('no-open') === 'true') return false;
  return stdoutIsTty && !ci;
}

function uiPayload(started: StartedServer): Record<string, unknown> {
  return {
    ok: true,
    url: `${started.url}/?token=${started.sessionToken}`,
    port: started.port,
    bind: '127.0.0.1',
    sessionToken: started.sessionToken,
  };
}

function holdUntilClose(started: StartedServer): Promise<void> {
  return new Promise((resolveHold) => {
    const stop = (): void => { void started.close().then(resolveHold); };
    started.server.once('close', resolveHold);
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}

/** Start the loopback UI, print the session URL, and wait for shutdown. */
export async function runUiCommand(
  args: ParsedArgs,
  io: { stdout: (text: string) => void; env?: Readonly<Record<string, string | undefined>> },
): Promise<number> {
  const workspaceRoot = ensureSafeDir(args.flags.get('data-dir') ?? '.sovereign-tax-research');
  const dataDir = resolveModuleDataDir(workspaceRoot);
  const port = assertUiPort(optIntFlag(args.flags, 'port'));
  const env = io.env ?? process.env;
  const started = await startTaxResearchServer({
    dataDir,
    workspaceRoot,
    port,
    licensePublicKey: resolveLicensePublicKey(undefined, env['SOVEREIGN_LICENSE_PUBLIC_KEY']),
  });
  io.stdout(`${JSON.stringify(uiPayload(started), null, 2)}\n`);
  if (shouldOpenBrowser(args.flags, process.stdout.isTTY, env['CI'] === 'true')) {
    openLoopbackBrowser(`${started.url}/?token=${started.sessionToken}`);
  }
  await holdUntilClose(started);
  return 0;
}

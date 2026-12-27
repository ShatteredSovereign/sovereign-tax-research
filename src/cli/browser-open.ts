/**
 * Cross-platform loopback browser launcher. Uses spawn with shell:false.
 */
import { spawn, type ChildProcess, type SpawnOptions } from 'node:child_process';
import { platform } from 'node:os';
import { assertLoopbackOpenUrl } from '../ui/loopback.ts';

/** Injectable spawn used by tests to assert launcher argv without opening a browser. */
export type BrowserSpawn = (
  command: string,
  args: readonly string[],
  options: SpawnOptions,
) => Pick<ChildProcess, 'unref'>;

const SPAWN_OPTIONS: SpawnOptions = { shell: false, detached: true, stdio: 'ignore' };

function commandFor(runtime: NodeJS.Platform): string {
  if (runtime === 'darwin') return 'open';
  if (runtime === 'win32') return 'explorer.exe';
  return 'xdg-open';
}

/** Open a validated loopback URL in the user's browser without a shell. */
export function openLoopbackBrowser(
  url: string,
  spawnFn: BrowserSpawn = spawn,
  runtime: NodeJS.Platform = platform(),
): void {
  const safeUrl = assertLoopbackOpenUrl(url);
  const child = spawnFn(commandFor(runtime), [safeUrl], SPAWN_OPTIONS);
  child.unref();
}

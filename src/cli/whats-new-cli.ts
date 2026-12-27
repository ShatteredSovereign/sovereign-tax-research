/**
 * User-initiated What's New command. Local CHANGELOG.md and state file only.
 */
import { fileURLToPath } from 'node:url';
import {
  computeChangelogDelta,
  formatChangelogDelta,
  markVersionSeen,
  readLastSeenVersion,
  readLocalChangelogMarkdown,
  requireVersionedChangelog,
  resolveWhatsNewStatePath,
  shouldShowWhatsNew,
} from '../changelog/index.ts';
import type { ParsedArgs } from './args.ts';
import { failUsage } from '../core/errors.ts';

/** Injectable I/O for the whats-new command. */
export interface WhatsNewCliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly homedir?: string;
  readonly changelogMarkdown?: string;
  readonly cwd?: string;
  readonly scriptPath?: string;
}

function statePathOf(args: ParsedArgs, io: WhatsNewCliIo): string {
  const flagged = args.flags.get('state');
  if (flagged !== undefined) return flagged;
  return resolveWhatsNewStatePath(io.env ?? {}, io.homedir);
}

function loadMarkdown(io: WhatsNewCliIo): string {
  if (io.changelogMarkdown !== undefined) return requireVersionedChangelog(io.changelogMarkdown);
  const loaded = readLocalChangelogMarkdown(io.scriptPath ?? fileURLToPath(import.meta.url), io.cwd ?? process.cwd());
  if (loaded === null) failUsage('Unable to read local CHANGELOG.md.');
  return loaded;
}

function fromVersionFor(statePath: string): string {
  return readLastSeenVersion(statePath) ?? '0.0.0';
}

interface WhatsNewView {
  readonly json: boolean;
  readonly show: boolean;
  readonly version: string;
  readonly delta: ReturnType<typeof computeChangelogDelta>;
}

function emitWhatsNew(io: WhatsNewCliIo, view: WhatsNewView): void {
  if (view.json) {
    const whatsNew = view.show ? formatChangelogDelta(view.delta, 'text') : '';
    io.stdout(`${JSON.stringify({ show: view.show, version: view.version, delta: view.delta, whatsNew }, null, 2)}\n`);
    return;
  }
  if (!view.show) {
    io.stdout('No unseen release notes.\n');
    return;
  }
  io.stdout(formatChangelogDelta(view.delta, 'text'));
}

function dismissVersion(io: WhatsNewCliIo, json: boolean, statePath: string, version: string): number {
  if (!markVersionSeen(statePath, version)) failUsage('Unable to record What\'s New dismissal.');
  if (json) io.stdout(`${JSON.stringify({ dismissed: true, version }, null, 2)}\n`);
  else io.stdout(`What's New dismissed for v${version}.\n`);
  return 0;
}

/** Run whats-new: show unseen notes until --dismiss records the current version. */
export function runWhatsNew(args: ParsedArgs, io: WhatsNewCliIo, currentVersion: string): number {
  try {
    const statePath = statePathOf(args, io);
    if (args.flags.get('dismiss') === 'true') {
      return dismissVersion(io, args.flags.get('json') === 'true', statePath, currentVersion);
    }
    const show = shouldShowWhatsNew(statePath, currentVersion);
    const delta = computeChangelogDelta(loadMarkdown(io), fromVersionFor(statePath), currentVersion);
    emitWhatsNew(io, { json: args.flags.get('json') === 'true', show, version: currentVersion, delta });
    return 0;
  } catch (err) {
    io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
}

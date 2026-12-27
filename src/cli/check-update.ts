/**
 * Strictly user-initiated offline update notes from local CHANGELOG.md.
 * Never queries the network.
 */
import { fileURLToPath } from 'node:url';
import {
  computeChangelogDelta,
  formatChangelogDelta,
  readChangelogFromPath,
  readLocalChangelogMarkdown,
  requireVersionedChangelog,
} from '../changelog/index.ts';
import { normalizeVersion } from '../changelog/parse.ts';
import type { ParsedArgs } from './args.ts';
import { failUsage } from '../core/errors.ts';

export const CHECK_UPDATE_OK = 0;
export const CHECK_UPDATE_FAILED = 2;
const DEFAULT_FROM = '0.0.0';

/** Injectable I/O for the offline check-update command. */
export interface CheckUpdateIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly cwd?: string;
  readonly scriptPath?: string;
  readonly changelogMarkdown?: string;
}

function requireVersion(raw: string | undefined, fallback: string, label: string): string {
  const value = raw ?? fallback;
  if (normalizeVersion(value) === null) failUsage(`Invalid --${label}: ${value}`);
  return value;
}

function loadMarkdown(args: ParsedArgs, io: CheckUpdateIo): string {
  const explicit = args.flags.get('changelog');
  if (explicit !== undefined) return readChangelogFromPath(explicit);
  if (io.changelogMarkdown !== undefined) return requireVersionedChangelog(io.changelogMarkdown);
  const scriptPath = io.scriptPath ?? fileURLToPath(import.meta.url);
  const loaded = readLocalChangelogMarkdown(scriptPath, io.cwd ?? process.cwd());
  if (loaded === null) failUsage('Unable to read local CHANGELOG.md.');
  return loaded;
}

interface DeltaView {
  readonly json: boolean;
  readonly fromVersion: string;
  readonly toVersion: string;
  readonly markdown: string;
}

function emitDelta(io: CheckUpdateIo, view: DeltaView): void {
  const delta = computeChangelogDelta(view.markdown, view.fromVersion, view.toVersion);
  const whatsNew = formatChangelogDelta(delta, 'text');
  if (view.json) {
    io.stdout(`${JSON.stringify({
      offline: true,
      fromVersion: view.fromVersion,
      toVersion: view.toVersion,
      changelogDelta: delta,
      whatsNew,
    }, null, 2)}\n`);
    return;
  }
  io.stdout(whatsNew);
}

/** Run offline check-update and print the aggregated multi-version delta. */
export function runCheckUpdate(args: ParsedArgs, io: CheckUpdateIo, currentVersion: string): number {
  try {
    const fromVersion = requireVersion(args.flags.get('from'), DEFAULT_FROM, 'from');
    const toVersion = requireVersion(args.flags.get('to'), currentVersion, 'to');
    emitDelta(io, {
      json: args.flags.get('json') === 'true',
      fromVersion,
      toVersion,
      markdown: loadMarkdown(args, io),
    });
    return CHECK_UPDATE_OK;
  } catch (err) {
    io.stderr(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
    return CHECK_UPDATE_FAILED;
  }
}

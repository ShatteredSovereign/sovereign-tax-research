/**
 * Load a local CHANGELOG.md. Zero network calls. Throws on unsafe or unreadable paths.
 */
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { failUsage } from '../core/errors.ts';
import { parseChangelogMarkdown } from './parse.ts';
import { assertSafeUserPath } from './safe-path.ts';

const MAX_CHANGELOG_BYTES = 1_048_576;
const MAX_ROOT_WALK = 6;

function readChangelogFile(changelogAbs: string): string | null {
  try {
    const stat = lstatSync(changelogAbs);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.size > MAX_CHANGELOG_BYTES) return null;
    return readFileSync(changelogAbs, 'utf8');
  } catch {
    // intentional-fallback: a missing changelog is reported by the caller.
    return null;
  }
}

function findPackageRoot(scriptPath: string | undefined): string | null {
  if (scriptPath === undefined || scriptPath.trim() === '') return null;
  let dir = dirname(resolve(scriptPath));
  for (let i = 0; i < MAX_ROOT_WALK; i += 1) {
    if (existsSync(join(dir, 'package.json'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

/** Fail closed when markdown has no versioned Keep a Changelog entries. */
export function requireVersionedChangelog(markdown: string): string {
  const releases = parseChangelogMarkdown(markdown).filter((row) => row.version !== 'unreleased');
  if (releases.length === 0) failUsage('CHANGELOG.md has no versioned entries.');
  return markdown;
}

/** Read CHANGELOG.md from an explicit user path after vault/symlink checks. */
export function readChangelogFromPath(rawPath: string): string {
  const resolved = assertSafeUserPath(rawPath, 'Changelog path');
  const text = readChangelogFile(resolved);
  if (text === null) failUsage(`Unable to read changelog: ${rawPath}`);
  return requireVersionedChangelog(text);
}

/** Read CHANGELOG.md from the package root, then the working directory. */
export function readLocalChangelogMarkdown(scriptPath: string | undefined, cwd: string): string | null {
  const roots: string[] = [];
  const packageRoot = findPackageRoot(scriptPath);
  if (packageRoot !== null) roots.push(packageRoot);
  if (cwd.trim() !== '') roots.push(resolve(cwd));
  for (const root of roots) {
    const candidate = join(root, 'CHANGELOG.md');
    try {
      assertSafeUserPath(candidate, 'Changelog path');
    } catch {
      continue;
    }
    const text = readChangelogFile(candidate);
    if (text !== null) return requireVersionedChangelog(text);
  }
  return null;
}

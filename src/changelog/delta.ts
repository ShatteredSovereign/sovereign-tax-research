/**
 * Multi-version changelog delta aggregator. Never throws.
 */
import { compareSemver, normalizeVersion, parseChangelogMarkdown, type ChangelogRelease } from './parse.ts';

/** Aggregated release notes between two package versions. */
export interface ChangelogDelta {
  readonly fromVersion: string;
  readonly toVersion: string;
  readonly releases: readonly ChangelogRelease[];
  readonly features: readonly string[];
  readonly bugFixes: readonly string[];
  readonly taxLawUpdates: readonly string[];
  readonly changed: readonly string[];
}

function emptyDelta(fromVersion: string, toVersion: string): ChangelogDelta {
  return { fromVersion, toVersion, releases: [], features: [], bugFixes: [], taxLawUpdates: [], changed: [] };
}

function inDelta(release: ChangelogRelease, fromNorm: string, toNorm: string): boolean {
  if (release.version === 'unreleased') return false;
  const version = normalizeVersion(release.version);
  if (version === null) return false;
  return compareSemver(version, fromNorm) > 0 && compareSemver(version, toNorm) <= 0;
}

function flatten(
  releases: readonly ChangelogRelease[],
  group: keyof Pick<ChangelogRelease, 'features' | 'bugFixes' | 'taxLawUpdates' | 'changed'>,
): string[] {
  const items: string[] = [];
  for (const release of releases) items.push(...release[group]);
  return items;
}

/**
 * Aggregate every release strictly greater than fromVersion and less than or equal to toVersion.
 * Unreleased is ignored. Invalid input returns an empty delta.
 */
export function computeChangelogDelta(source: unknown, fromVersion: unknown, toVersion: unknown): ChangelogDelta {
  const from = typeof fromVersion === 'string' ? fromVersion : '';
  const to = typeof toVersion === 'string' ? toVersion : '';
  const fromNorm = normalizeVersion(from);
  const toNorm = normalizeVersion(to);
  if (fromNorm === null || toNorm === null) return emptyDelta(from, to);
  const selected = parseChangelogMarkdown(source).filter((row) => inDelta(row, fromNorm, toNorm));
  selected.sort((a, b) => compareSemver(b.version, a.version));
  return {
    fromVersion: from,
    toVersion: to,
    releases: selected,
    features: flatten(selected, 'features'),
    bugFixes: flatten(selected, 'bugFixes'),
    taxLawUpdates: flatten(selected, 'taxLawUpdates'),
    changed: flatten(selected, 'changed'),
  };
}

/** True when a delta contains at least one grouped note. */
export function changelogDeltaHasNotes(delta: ChangelogDelta): boolean {
  return delta.features.length + delta.bugFixes.length + delta.taxLawUpdates.length + delta.changed.length > 0;
}

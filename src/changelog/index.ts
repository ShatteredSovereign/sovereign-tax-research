/**
 * Keep a Changelog helpers for local update notes and What's New state.
 */
export {
  compareSemver,
  normalizeVersion,
  parseChangelogMarkdown,
  type ChangelogGroup,
  type ChangelogRelease,
} from './parse.ts';
export {
  changelogDeltaHasNotes,
  computeChangelogDelta,
  type ChangelogDelta,
} from './delta.ts';
export { formatChangelogDelta, type ChangelogDeltaFormat } from './format.ts';
export { readChangelogFromPath, readLocalChangelogMarkdown, requireVersionedChangelog } from './load.ts';
export { assertSafeUserPath, isVaultPath } from './safe-path.ts';
export {
  markVersionSeen,
  readLastSeenVersion,
  resolveWhatsNewStatePath,
  shouldShowWhatsNew,
} from './whats-new-state.ts';

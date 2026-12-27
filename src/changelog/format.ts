/**
 * Format a changelog delta as a What's New report. Never throws.
 */
import { changelogDeltaHasNotes, type ChangelogDelta } from './delta.ts';
import { normalizeVersion } from './parse.ts';

/** Output formats supported by formatChangelogDelta. */
export type ChangelogDeltaFormat = 'text' | 'markdown' | 'json';

const GROUP_TITLES = [
  ['features', 'Features'],
  ['bugFixes', 'Bug fixes'],
  ['taxLawUpdates', 'Tax-law updates'],
  ['changed', 'Changed'],
] as const;

function displayVersion(raw: string): string {
  const normalized = normalizeVersion(raw);
  return normalized === null ? raw : `v${normalized}`;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function asDelta(delta: unknown): ChangelogDelta {
  if (typeof delta !== 'object' || delta === null) {
    return { fromVersion: '', toVersion: '', releases: [], features: [], bugFixes: [], taxLawUpdates: [], changed: [] };
  }
  const record = delta as Record<string, unknown>;
  return {
    fromVersion: typeof record['fromVersion'] === 'string' ? record['fromVersion'] : '',
    toVersion: typeof record['toVersion'] === 'string' ? record['toVersion'] : '',
    releases: Array.isArray(record['releases']) ? record['releases'] as ChangelogDelta['releases'] : [],
    features: stringList(record['features']),
    bugFixes: stringList(record['bugFixes']),
    taxLawUpdates: stringList(record['taxLawUpdates']),
    changed: stringList(record['changed']),
  };
}

function appendGroup(lines: string[], title: string, items: readonly string[], markdown: boolean): void {
  if (items.length === 0) return;
  lines.push(markdown ? `### ${title}` : title);
  if (markdown) lines.push('');
  for (const item of items) lines.push(`- ${item}`);
  lines.push('');
}

function appendGroups(lines: string[], delta: ChangelogDelta, markdown: boolean): void {
  for (const [key, title] of GROUP_TITLES) appendGroup(lines, title, delta[key], markdown);
  if (lines[lines.length - 1] === '') lines.pop();
}

/** Render a What's New report. Unknown formats fall back to text. */
export function formatChangelogDelta(delta: unknown, format: ChangelogDeltaFormat = 'text'): string {
  const safe = asDelta(delta);
  if (format === 'json') return `${JSON.stringify(safe, null, 2)}\n`;
  const heading = format === 'markdown'
    ? `## What's New (${displayVersion(safe.fromVersion)} -> ${displayVersion(safe.toVersion)})`
    : `What's New (${displayVersion(safe.fromVersion)} -> ${displayVersion(safe.toVersion)})`;
  const lines = [heading, ''];
  if (!changelogDeltaHasNotes(safe)) {
    lines.push('No documented changes in this range.');
    return `${lines.join('\n')}\n`;
  }
  appendGroups(lines, safe, format === 'markdown');
  return `${lines.join('\n')}\n`;
}

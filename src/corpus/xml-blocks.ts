/**
 * Linear XML block scanner for Sovereign packs and official source conversion.
 * Depth-aware matching avoids nested-tag truncation; unclosed blocks fail closed.
 */
import { fail } from '../core/index.ts';

function isOpenTagBoundary(next: string | undefined): boolean {
  return next === '>' || next === ' ' || next === '/' || next === '\n' || next === '\t' || next === '\r';
}

function indexOfOpenTag(xml: string, tag: string, from: number): number {
  const needle = `<${tag}`;
  let idx = xml.indexOf(needle, from);
  while (idx !== -1) {
    if (isOpenTagBoundary(xml[idx + needle.length])) return idx;
    idx = xml.indexOf(needle, idx + needle.length);
  }
  return -1;
}

function advanceClose(tag: string, nextOpen: number, nextClose: number, depth: number): {
  depth: number;
  cursor: number;
  closedAt: number;
} {
  if (nextOpen !== -1 && nextOpen < nextClose) {
    return { depth: depth + 1, cursor: nextOpen + tag.length + 1, closedAt: -1 };
  }
  const closed = depth === 1;
  return {
    depth: depth - 1,
    cursor: nextClose + tag.length + 3,
    closedAt: closed ? nextClose : -1,
  };
}

function findMatchingClose(xml: string, tag: string, from: number): number {
  let depth = 1;
  let cursor = from;
  while (cursor < xml.length && depth > 0) {
    const nextClose = xml.indexOf(`</${tag}>`, cursor);
    if (nextClose === -1) return -1;
    const step = advanceClose(tag, indexOfOpenTag(xml, tag, cursor), nextClose, depth);
    if (step.closedAt !== -1) return step.closedAt;
    depth = step.depth;
    cursor = step.cursor;
  }
  return -1;
}

function readCompleteBlock(xml: string, tag: string, start: number): { inner: string | null; cursor: number } {
  const openEnd = xml.indexOf('>', start);
  if (openEnd === -1) fail('IMPORT_FAILED', `Unclosed <${tag}> element in XML corpus pack`);
  if (xml[openEnd - 1] === '/') return { inner: null, cursor: openEnd + 1 };
  const close = findMatchingClose(xml, tag, openEnd + 1);
  if (close === -1) fail('IMPORT_FAILED', `Unclosed <${tag}> element in XML corpus pack`);
  return { inner: xml.slice(openEnd + 1, close), cursor: close + tag.length + 3 };
}

/** Extract inner XML of every complete element with the given local tag name. */
export function extractXmlBlocks(xml: string, tag: string): string[] {
  const out: string[] = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = indexOfOpenTag(xml, tag, cursor);
    if (start === -1) break;
    const block = readCompleteBlock(xml, tag, start);
    if (block.inner !== null) out.push(block.inner);
    cursor = block.cursor;
  }
  return out;
}

/** Read an XML attribute value from an opening tag slice. */
export function readXmlAttr(openTag: string, attr: string): string | null {
  const key = `${attr}="`;
  const start = openTag.indexOf(key);
  if (start === -1) return null;
  const from = start + key.length;
  const end = openTag.indexOf('"', from);
  if (end === -1) return null;
  return openTag.slice(from, end);
}

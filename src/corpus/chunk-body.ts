/**
 * Split official section text that exceeds the per-record body cap.
 * Prefer subsection markers, then paragraph markers, then hard slices.
 */
import type { AuthorityInput } from './types.ts';

/** Spec B per-record body cap used by directory packs. */
export const DIRECTORY_PACK_BODY_CAP = 120_000;

const SUBSECTION_RE = /(?=\n\([a-z]\))/;
const PARAGRAPH_RE = /(?=\n\([0-9]+\))/;

function splitKeep(text: string, re: RegExp): string[] {
  const parts = text.split(re).map((p) => p.trim()).filter((p) => p.length > 0);
  return parts.length > 0 ? parts : [text];
}

function hardSlices(text: string, cap: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += cap) out.push(text.slice(i, i + cap));
  return out;
}

function splitOversized(text: string, cap: number): string[] {
  if (text.length <= cap) return [text];
  const paras = splitKeep(text, PARAGRAPH_RE);
  if (paras.length > 1 && paras.every((p) => p.length <= cap)) return paras;
  const out: string[] = [];
  for (const part of paras) {
    if (part.length <= cap) out.push(part);
    else out.push(...hardSlices(part, cap));
  }
  return out;
}

function subsectionLabel(chunk: string, index: number): string {
  const match = /^\(([a-z]|[0-9]+)\)/.exec(chunk.trim());
  return match?.[1] ?? `part-${index + 1}`;
}

/** Chunk one authority input when its body exceeds the directory-pack cap. */
export function chunkAuthorityInput(input: AuthorityInput, cap = DIRECTORY_PACK_BODY_CAP): AuthorityInput[] {
  if (input.body.length <= cap) return [input];
  const pieces = splitKeep(input.body, SUBSECTION_RE).flatMap((part) => splitOversized(part, cap));
  if (pieces.length === 1) {
    return hardSlices(input.body, cap).map((body, idx) => ({
      ...input,
      id: `${input.id ?? input.citation}-part-${idx + 1}`,
      citation: `${input.citation}(part-${idx + 1})`,
      body,
    }));
  }
  return pieces.map((body, idx) => {
    const label = subsectionLabel(body, idx);
    return {
      ...input,
      id: `${input.id ?? input.citation}-${label}`,
      citation: `${input.citation}(${label})`,
      title: `${input.title} (${label})`.slice(0, 400),
      body,
      crossLinks: [...(input.crossLinks ?? []), input.citation],
    };
  });
}

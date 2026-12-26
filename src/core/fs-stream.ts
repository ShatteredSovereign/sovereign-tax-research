/**
 * Chunked UTF-8 file reader with the same symlink/regular-file guards as readBoundedUtf8.
 * Used by streaming pack import so Title 26 / 26 CFR sources are never fully buffered.
 */
import { closeSync, constants as fsConstants, fstatSync, lstatSync, openSync, readSync } from 'node:fs';
import { fail } from './errors.ts';

const DEFAULT_CHUNK_BYTES = 64 * 1024;

interface ChunkState {
  total: number;
  carry: Buffer;
  readonly maxBytes: number;
  readonly onChunk: (chunk: string, bytesRead: number) => void;
}

function openRegularFile(filePath: string, maxBytes: number): number {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    fail('INVALID_INPUT', 'maxBytes must be a positive safe integer');
  }
  const lst = lstatSync(filePath);
  if (lst.isSymbolicLink()) {
    fail('FS_SECURITY', `Refusing to read symlink: ${filePath}`);
  }
  const noFollow = typeof fsConstants.O_NOFOLLOW === 'number' ? fsConstants.O_NOFOLLOW : 0;
  const fd = openSync(filePath, fsConstants.O_RDONLY | noFollow);
  const st = fstatSync(fd);
  if (!st.isFile()) {
    closeSync(fd);
    fail('FS_SECURITY', `Refusing non-regular file: ${filePath}`);
  }
  if (st.size > maxBytes) {
    closeSync(fd);
    fail('FS_SECURITY', `File exceeds max size (${st.size} > ${maxBytes})`);
  }
  return fd;
}

function consumeBytes(buf: Buffer, n: number, state: ChunkState): void {
  state.total += n;
  if (state.total > state.maxBytes) {
    fail('FS_SECURITY', `File exceeds max size (${state.total} > ${state.maxBytes})`);
  }
  const combined = state.carry.length === 0 ? buf.subarray(0, n) : Buffer.concat([state.carry, buf.subarray(0, n)]);
  const split = completeUtf8Prefix(combined);
  state.carry = Buffer.from(combined.subarray(split));
  if (split > 0) state.onChunk(combined.subarray(0, split).toString('utf8'), state.total);
}

/**
 * Invoke onChunk with successive UTF-8 slices. Incomplete trailing multibyte
 * sequences are carried to the next chunk so callers never see split code points.
 */
export function readUtf8Chunks(
  filePath: string,
  maxBytes: number,
  onChunk: (chunk: string, bytesRead: number) => void,
  chunkBytes = DEFAULT_CHUNK_BYTES,
): number {
  const fd = openRegularFile(filePath, maxBytes);
  const buf = Buffer.alloc(chunkBytes);
  const state: ChunkState = { total: 0, carry: Buffer.alloc(0), maxBytes, onChunk };
  try {
    for (;;) {
      const n = readSync(fd, buf, 0, buf.length, null);
      if (n === 0) break;
      consumeBytes(buf, n, state);
    }
    if (state.carry.length > 0) onChunk(state.carry.toString('utf8'), state.total);
    return state.total;
  } finally {
    closeSync(fd);
  }
}

function utf8LeadLength(lead: number): number {
  if (lead < 0x80) return 1;
  if (lead < 0xe0) return 2;
  if (lead < 0xf0) return 3;
  return 4;
}

function completeUtf8Prefix(buf: Buffer): number {
  if (buf.length === 0) return 0;
  let i = buf.length - 1;
  while (i >= 0 && ((buf[i] ?? 0) & 0xc0) === 0x80) i -= 1;
  if (i < 0) return 0;
  const need = utf8LeadLength(buf[i] ?? 0);
  return i + need <= buf.length ? buf.length : i;
}

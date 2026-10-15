import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

export interface TarEntry {
  path: string;
  type: 'file' | 'directory' | 'other';
  data: Uint8Array;
}

const BLOCK = 512;
const decoder = new TextDecoder();

function text(buffer: Uint8Array, start: number, length: number): string {
  const slice = buffer.subarray(start, start + length);
  const end = slice.indexOf(0);
  return decoder.decode(end === -1 ? slice : slice.subarray(0, end));
}

function octal(buffer: Uint8Array, start: number, length: number): number {
  const value = text(buffer, start, length).trim();
  return value === '' ? 0 : parseInt(value, 8);
}

function paxPath(data: Uint8Array): string | undefined {
  let offset = 0;
  while (offset < data.length) {
    const space = data.indexOf(0x20, offset);
    if (space === -1) break;
    const length = parseInt(decoder.decode(data.subarray(offset, space)), 10);
    if (!Number.isFinite(length) || length <= 0) break;
    const record = decoder.decode(data.subarray(space + 1, offset + length - 1));
    const eq = record.indexOf('=');
    if (eq !== -1 && record.slice(0, eq) === 'path') return record.slice(eq + 1);
    offset += length;
  }
  return undefined;
}

export function readTar(buffer: Uint8Array): TarEntry[] {
  const entries: TarEntry[] = [];
  let offset = 0;
  let nextPath: string | undefined;
  while (offset + BLOCK <= buffer.length) {
    const header = buffer.subarray(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) break;
    const size = octal(header, 124, 12);
    const flag = String.fromCharCode(header[156]);
    const data = buffer.subarray(offset + BLOCK, offset + BLOCK + size);
    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;

    if (flag === 'x') {
      nextPath = paxPath(data) ?? nextPath;
      continue;
    }
    if (flag === 'L') {
      nextPath = text(data, 0, data.length);
      continue;
    }
    if (flag === 'g') continue;

    let name = text(header, 0, 100);
    if (text(header, 257, 5) === 'ustar') {
      const prefix = text(header, 345, 155);
      if (prefix !== '') name = `${prefix}/${name}`;
    }
    if (nextPath !== undefined) {
      name = nextPath;
      nextPath = undefined;
    }
    const type = flag === '0' || flag === '\0' ? 'file' : flag === '5' ? 'directory' : 'other';
    entries.push({ path: name, type, data });
  }
  return entries;
}

export function extractTemplate(archive: Uint8Array, template: string, target: string): number {
  const entries = readTar(gunzipSync(archive));
  const first = entries.find((entry) => entry.path.includes('/'));
  if (!first) throw new Error('The template archive is empty.');
  const prefix = `${first.path.split('/')[0]}/templates/${template}/`;
  let written = 0;
  for (const entry of entries) {
    if (entry.type !== 'file' || !entry.path.startsWith(prefix)) continue;
    const relative = entry.path.slice(prefix.length);
    if (relative === '' || relative.split('/').some((part) => part === '..' || part === '') || path.isAbsolute(relative)) {
      throw new Error(`Unsafe path in the template archive: ${entry.path}`);
    }
    const file = path.join(target, ...relative.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, entry.data);
    written++;
  }
  if (written === 0) throw new Error(`The template archive has no templates/${template}/ folder.`);
  return written;
}

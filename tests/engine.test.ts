import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.js';
import { renderConditionals } from '../src/conditionals.js';
import { resolveChoices } from '../src/prompts.js';
import {
  ARCHIVE_URL,
  compareVersions,
  loadRegistry,
  parseRegistry,
  readBundledRegistry,
  REGISTRY_URL,
  resolveTemplate,
  type Fetcher,
} from '../src/registry.js';
import { templatesRoot } from '../src/scaffold.js';
import { extractTemplate, readTar } from '../src/tar.js';
import { evaluate, globToRegExp, parseManifest, readManifest } from '../src/template.js';

const tempDirs: string[] = [];
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-motifjs-engine-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function header(name: string, size: number, flag: string): Buffer {
  const block = Buffer.alloc(512);
  block.write(name.slice(0, 100), 0, 'utf8');
  block.write('0000644\0', 100);
  block.write('0000000\0', 108);
  block.write('0000000\0', 116);
  block.write(`${size.toString(8).padStart(11, '0')}\0`, 124);
  block.write('00000000000\0', 136);
  block.write('        ', 148);
  block.write(flag, 156);
  block.write('ustar\0', 257);
  block.write('00', 263);
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return block;
}

function pad(data: Buffer): Buffer {
  const rest = data.length % 512;
  return rest === 0 ? data : Buffer.concat([data, Buffer.alloc(512 - rest)]);
}

function paxRecord(key: string, value: string): Buffer {
  const body = ` ${key}=${value}\n`;
  let length = Buffer.byteLength(body) + 1;
  while (String(length).length + Buffer.byteLength(body) !== length) length = String(length).length + Buffer.byteLength(body);
  return Buffer.from(`${length}${body}`);
}

function makeTar(files: Record<string, string>, options: { globalHeader?: boolean } = {}): Buffer {
  const parts: Buffer[] = [];
  if (options.globalHeader) {
    const comment = paxRecord('comment', 'abc123');
    parts.push(header('pax_global_header', comment.length, 'g'), pad(comment));
  }
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    if (Buffer.byteLength(name) > 100) {
      const pax = paxRecord('path', name);
      parts.push(header('PaxHeader', pax.length, 'x'), pad(pax));
    }
    parts.push(header(name, data.length, '0'), pad(data));
  }
  parts.push(Buffer.alloc(1024));
  return Buffer.concat(parts);
}

const DEMO = path.join(import.meta.dirname, 'fixtures', 'demo');

function demoArchive(root = 'create-motifjs-main'): Uint8Array {
  const files: Record<string, string> = { [`${root}/README.md`]: 'repo readme' };
  const walk = (dir: string, prefix: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, `${prefix}${entry.name}/`);
      else files[`${root}/templates/starter/${prefix}${entry.name}`] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(DEMO, '');
  return gzipSync(makeTar(files, { globalHeader: true }));
}

function fakeFetcher(responses: Record<string, Uint8Array | Error>): Fetcher & { calls: string[] } {
  const calls: string[] = [];
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const response = responses[url];
    if (response === undefined) throw new Error(`unexpected ${url}`);
    if (response instanceof Error) throw response;
    return response;
  };
  return Object.assign(fetcher, { calls });
}

const registryBytes = (registry: object) => new TextEncoder().encode(JSON.stringify(registry));
const entry = (minCli = '0.1.0') => ({ name: 'starter', title: 'Starter', description: 'd', minCli });

describe('template manifest', () => {
  it('reads the fixture and the bundled starter', () => {
    expect(readManifest(DEMO).options.map((o) => o.id)).toEqual(['router', 'theme']);
    const starter = readManifest(path.join(templatesRoot(), 'starter'));
    expect(starter.styles).toEqual(['jsx', 'imperative']);
    expect(starter.languages).toEqual(['ts', 'js']);
  });

  it('rejects broken manifests with a reason', () => {
    const base = { name: 'x', title: 'X', description: 'd' };
    const bad = (extra: object) => () => parseManifest(JSON.stringify({ ...base, ...extra }));
    expect(() => parseManifest('{')).toThrow(/not valid JSON/);
    expect(bad({ styles: ['vue'] })).toThrow(/"styles"/);
    expect(bad({ options: [{ id: 'ai', message: 'm', type: 'confirm', default: true }] })).toThrow(/reserved/);
    expect(bad({ options: [{ id: 'a', message: 'm', type: 'confirm', default: 'yes' }] })).toThrow(/boolean default/);
    expect(bad({ options: [{ id: 'a', message: 'm', type: 'select', choices: [{ value: 'x', label: 'X' }], default: 'x' }] })).toThrow(/two choices/);
    expect(bad({ rules: [{ exclude: ['a'] }] })).toThrow(/"when"/);
  });
});

describe('conditions', () => {
  const choices = { ai: true, devtools: false, theme: 'dark', lang: 'ts' };

  it('evaluates flags, negation and value tests', () => {
    expect(evaluate('ai', choices)).toBe(true);
    expect(evaluate('!devtools', choices)).toBe(true);
    expect(evaluate('theme=dark', choices)).toBe(true);
    expect(evaluate('theme!=dark', choices)).toBe(false);
    expect(evaluate('!lang=js', choices)).toBe(true);
  });

  it('rejects unknown options and bad syntax', () => {
    expect(() => evaluate('router', choices)).toThrow(/unknown option "router"/);
    expect(() => evaluate('ai && devtools', choices)).toThrow(/Invalid condition/);
  });

  it('matches exclude globs against whole paths and folders', () => {
    expect(globToRegExp('AGENTS.md').test('AGENTS.md')).toBe(true);
    expect(globToRegExp('AGENTS.md').test('docs/AGENTS.md')).toBe(false);
    expect(globToRegExp('.cursor').test('.cursor/rules/motifjs.mdc')).toBe(true);
    expect(globToRegExp('src/*.test.ts').test('src/a.test.ts')).toBe(true);
    expect(globToRegExp('src/*.test.ts').test('src/x/a.test.ts')).toBe(false);
    expect(globToRegExp('**/*.md').test('a/b/c.md')).toBe(true);
  });
});

describe('conditional blocks', () => {
  const choices = { ai: true, devtools: false };

  it('keeps the active branch in every comment style and drops the markers', () => {
    const source = [
      'a',
      '// @if devtools',
      'dev',
      '// @else',
      'no-dev',
      '// @endif',
      '<!-- @if ai -->',
      'agent',
      '<!-- @endif -->',
      '/* @if !ai */',
      'no-agent',
      '/* @endif */',
      '  {/* @if ai */}',
      '  <Agent />',
      '  {/* @endif */}',
      '# @if ai',
      'yaml: true',
      '# @endif',
      'z',
    ].join('\n');
    expect(renderConditionals(source, choices, 'f')).toBe(['a', 'no-dev', 'agent', '  <Agent />', 'yaml: true', 'z'].join('\n'));
  });

  it('handles nesting and keeps CRLF line ends', () => {
    const source = ['// @if ai', 'x', '// @if devtools', 'y', '// @endif', '// @endif', 'z'].join('\r\n');
    expect(renderConditionals(source, choices, 'f')).toBe('x\r\nz');
  });

  it('reports unbalanced markers with the file and line', () => {
    expect(() => renderConditionals('// @if ai\nx', choices, 'src/a.ts')).toThrow('src/a.ts:1: @if without @endif');
    expect(() => renderConditionals('x\n// @endif', choices, 'b.ts')).toThrow('b.ts:2: @endif without @if');
    expect(() => renderConditionals('// @else', choices, 'c.ts')).toThrow('c.ts:1: @else without @if');
    expect(() => renderConditionals('// @if nope\n// @endif', choices, 'd.ts')).toThrow(/d\.ts:1: .*unknown option "nope"/);
  });

  it('leaves text that only mentions @if alone', () => {
    const source = 'const note = "use // @if in templates";';
    expect(renderConditionals(source, choices, 'f')).toBe(source);
  });
});

describe('tar archives', () => {
  it('reads ustar entries, pax long paths and skips global headers', () => {
    const long = `root/${'deep/'.repeat(30)}file.txt`;
    const entries = readTar(makeTar({ 'root/a.txt': 'A', [long]: 'L' }, { globalHeader: true }));
    expect(entries.map((e) => [e.path, Buffer.from(e.data).toString()])).toEqual([
      ['root/a.txt', 'A'],
      [long, 'L'],
    ]);
  });

  it('extracts only the requested template folder', () => {
    const dir = tempDir();
    const count = extractTemplate(demoArchive(), 'starter', dir);
    expect(count).toBeGreaterThan(5);
    expect(fs.existsSync(path.join(dir, 'template.json'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'tsx', 'src', 'main.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'README.md'))).toBe(false);
  });

  it('refuses paths that leave the target and missing templates', () => {
    const evil = gzipSync(makeTar({ 'r/templates/starter/../../evil.txt': 'x' }));
    expect(() => extractTemplate(evil, 'starter', tempDir())).toThrow(/Unsafe path/);
    expect(() => extractTemplate(demoArchive(), 'nope', tempDir())).toThrow(/no templates\/nope\//);
  });
});

describe('versions', () => {
  it('orders releases and prereleases like semver', () => {
    expect(compareVersions('0.1.0', '0.1.0')).toBe(0);
    expect(compareVersions('0.2.0', '0.1.9')).toBe(1);
    expect(compareVersions('1.0.0-rc.2', '1.0.0')).toBe(-1);
    expect(compareVersions('1.0.0-rc.10', '1.0.0-rc.9')).toBe(1);
    expect(compareVersions('1.0.0-alpha', '1.0.0-beta')).toBe(-1);
  });
});

describe('registry', () => {
  it('bundles a valid registry whose templates all exist', () => {
    const registry = readBundledRegistry();
    expect(registry.templates.map((t) => t.name)).toEqual(['starter']);
    for (const t of registry.templates) expect(fs.existsSync(path.join(templatesRoot(), t.name, 'template.json'))).toBe(true);
  });

  it('rejects malformed registries', () => {
    expect(() => parseRegistry('{"templates":[]}')).toThrow(/schema/);
    expect(() => parseRegistry(JSON.stringify({ schema: 1, templates: [{ ...entry(), minCli: 'soon' }] }))).toThrow(/minCli/);
  });

  it('prefers GitHub and falls back to the bundled list with a note', async () => {
    const remote = await loadRegistry({ offline: false, cliVersion: '0.1.0', fetcher: fakeFetcher({ [REGISTRY_URL]: registryBytes({ schema: 1, templates: [entry()] }) }) });
    expect(remote).toMatchObject({ remote: true });
    expect(remote.note).toBeUndefined();

    const down = await loadRegistry({ offline: false, cliVersion: '0.1.0', fetcher: fakeFetcher({ [REGISTRY_URL]: new Error('offline') }) });
    expect(down.remote).toBe(false);
    expect(down.note).toMatch(/Could not load the template list from GitHub \(offline\)/);

    const newer = await loadRegistry({ offline: false, cliVersion: '0.1.0', fetcher: fakeFetcher({ [REGISTRY_URL]: registryBytes({ schema: 2, templates: [] }) }) });
    expect(newer.remote).toBe(false);
    expect(newer.note).toMatch(/needs a newer create-motifjs/);

    const fetcher = fakeFetcher({});
    const offline = await loadRegistry({ offline: true, cliVersion: '0.1.0', fetcher });
    expect(offline).toEqual({ registry: readBundledRegistry(), remote: false });
    expect(fetcher.calls).toEqual([]);
  });

  it('downloads the template from GitHub when the registry is remote', async () => {
    const fetcher = fakeFetcher({ [ARCHIVE_URL]: demoArchive() });
    const source = { registry: { schema: 1, templates: [entry()] }, remote: true };
    const resolved = await resolveTemplate('starter', source, { cliVersion: '0.1.0', fetcher });
    try {
      expect(resolved.remote).toBe(true);
      expect(readManifest(resolved.dir).name).toBe('demo');
    } finally {
      resolved.cleanup();
    }
    expect(fs.existsSync(resolved.dir)).toBe(false);
  });

  it('uses the bundled copy when GitHub needs a newer CLI or the download fails', async () => {
    const newer = await resolveTemplate('starter', { registry: { schema: 1, templates: [entry('9.0.0')] }, remote: true }, { cliVersion: '0.1.0', fetcher: fakeFetcher({}) });
    expect(newer).toMatchObject({ remote: false, dir: path.join(templatesRoot(), 'starter') });
    expect(newer.note).toMatch(/needs create-motifjs 9\.0\.0 or later/);

    const failed = await resolveTemplate('starter', { registry: { schema: 1, templates: [entry()] }, remote: true }, { cliVersion: '0.1.0', fetcher: fakeFetcher({ [ARCHIVE_URL]: new Error('timeout') }) });
    expect(failed).toMatchObject({ remote: false });
    expect(failed.note).toMatch(/Could not download "starter" from GitHub \(timeout\)/);
  });

  it('fails clearly for templates that are neither listed nor bundled', async () => {
    const source = { registry: { schema: 1, templates: [entry(), { ...entry(), name: 'shop' }] }, remote: true };
    await expect(resolveTemplate('nope', source, { cliVersion: '0.1.0', fetcher: fakeFetcher({}) })).rejects.toThrow(/Unknown template "nope"/);
    await expect(resolveTemplate('shop', source, { cliVersion: '0.1.0', fetcher: fakeFetcher({ [ARCHIVE_URL]: new Error('down') }) })).rejects.toThrow(/No bundled copy of "shop"/);
  });
});

describe('resolveChoices without prompts', () => {
  const manifest = readManifest(DEMO);

  it('takes flags, then template defaults', async () => {
    const choices = await resolveChoices(parseArgs(['-y', '--lang', 'js', '--theme=dark', '--devtools']), manifest);
    expect(choices).toEqual({ lang: 'js', style: 'jsx', router: true, theme: 'dark', ai: false, devtools: true });
  });

  it('rejects options the template does not have and bad values', async () => {
    await expect(resolveChoices(parseArgs(['-y', '--shop']), manifest)).rejects.toThrow(/Unknown option --shop\. Template "demo" options: --router, --theme/);
    await expect(resolveChoices(parseArgs(['-y', '--theme=blue']), manifest)).rejects.toThrow(/--theme needs one of: light, dark/);
    await expect(resolveChoices(parseArgs(['-y', '--router=maybe']), manifest)).rejects.toThrow(/yes\/no option/);
  });
});

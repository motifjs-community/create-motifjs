import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractTemplate } from './tar.js';
import { templatesRoot } from './scaffold.js';

export const REPO = 'motifjs-community/create-motifjs';
export const REF = 'main';
export const REGISTRY_URL = `https://raw.githubusercontent.com/${REPO}/${REF}/templates/registry.json`;
export const ARCHIVE_URL = `https://codeload.github.com/${REPO}/tar.gz/refs/heads/${REF}`;
export const REGISTRY_SCHEMA = 1;
export const REGISTRY_TIMEOUT = 3000;
export const ARCHIVE_TIMEOUT = 20000;

export interface RegistryEntry {
  name: string;
  title: string;
  description: string;
  minCli: string;
}

export interface Registry {
  schema: number;
  templates: RegistryEntry[];
}

export type Fetcher = (url: string, timeoutMs: number) => Promise<Uint8Array>;

export const httpFetch: Fetcher = async (url, timeoutMs) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
};

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([\w.]+))?$/;

export function compareVersions(a: string, b: string): number {
  const left = SEMVER_RE.exec(a);
  const right = SEMVER_RE.exec(b);
  if (!left || !right) throw new Error(`Cannot compare versions "${a}" and "${b}"`);
  for (let i = 1; i <= 3; i++) {
    const diff = Number(left[i]) - Number(right[i]);
    if (diff !== 0) return Math.sign(diff);
  }
  if (left[4] === right[4]) return 0;
  if (left[4] === undefined) return 1;
  if (right[4] === undefined) return -1;
  const leftParts = left[4].split('.');
  const rightParts = right[4].split('.');
  for (let i = 0; i < Math.max(leftParts.length, rightParts.length); i++) {
    const l = leftParts[i];
    const r = rightParts[i];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    const ln = /^\d+$/.test(l) ? Number(l) : NaN;
    const rn = /^\d+$/.test(r) ? Number(r) : NaN;
    if (!Number.isNaN(ln) && !Number.isNaN(rn)) {
      if (ln !== rn) return Math.sign(ln - rn);
    } else if (l !== r) {
      return l < r ? -1 : 1;
    }
  }
  return 0;
}

export function parseRegistry(text: string, source = 'registry.json'): Registry {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`${source}: not valid JSON (${(error as Error).message})`);
  }
  if (typeof raw?.schema !== 'number') throw new Error(`${source}: "schema" must be a number`);
  if (!Array.isArray(raw.templates)) throw new Error(`${source}: "templates" must be an array`);
  for (const entry of raw.templates as RegistryEntry[]) {
    for (const key of ['name', 'title', 'description', 'minCli'] as const) {
      if (typeof entry?.[key] !== 'string' || entry[key] === '') throw new Error(`${source}: every template needs "${key}"`);
    }
    if (!/^[a-z][a-z0-9-]*$/.test(entry.name)) throw new Error(`${source}: invalid template name "${entry.name}"`);
    if (!SEMVER_RE.test(entry.minCli)) throw new Error(`${source}: "${entry.name}" has an invalid minCli "${entry.minCli}"`);
  }
  return { schema: raw.schema, templates: raw.templates as RegistryEntry[] };
}

export function readBundledRegistry(): Registry {
  const file = path.join(templatesRoot(), 'registry.json');
  return parseRegistry(fs.readFileSync(file, 'utf8'), file);
}

export interface TemplateSource {
  registry: Registry;
  remote: boolean;
  note?: string;
}

export interface SourceOptions {
  offline: boolean;
  cliVersion: string;
  fetcher?: Fetcher;
}

export async function loadRegistry({ offline, cliVersion, fetcher = httpFetch }: SourceOptions): Promise<TemplateSource> {
  const bundled = readBundledRegistry();
  if (offline) return { registry: bundled, remote: false };
  try {
    const registry = parseRegistry(new TextDecoder().decode(await fetcher(REGISTRY_URL, REGISTRY_TIMEOUT)), REGISTRY_URL);
    if (registry.schema > REGISTRY_SCHEMA) {
      return { registry: bundled, remote: false, note: `The template list on GitHub needs a newer create-motifjs; using the templates bundled with ${cliVersion}.` };
    }
    return { registry, remote: true };
  } catch (error) {
    return { registry: bundled, remote: false, note: `Could not load the template list from GitHub (${(error as Error).message}); using the templates bundled with ${cliVersion}.` };
  }
}

export interface ResolvedTemplate {
  dir: string;
  remote: boolean;
  note?: string;
  cleanup: () => void;
}

function bundledTemplate(name: string): string | undefined {
  const dir = path.join(templatesRoot(), name);
  return fs.existsSync(path.join(dir, 'template.json')) ? dir : undefined;
}

export async function resolveTemplate(name: string, source: TemplateSource, { cliVersion, fetcher = httpFetch }: Omit<SourceOptions, 'offline'>): Promise<ResolvedTemplate> {
  const entry = source.registry.templates.find((t) => t.name === name);
  if (!entry) throw new Error(`Unknown template "${name}". Available: ${source.registry.templates.map((t) => t.name).join(', ')}.`);
  const bundled = bundledTemplate(name);
  const local = (note?: string): ResolvedTemplate => {
    if (!bundled) throw new Error(note ? `${note} No bundled copy of "${name}" exists.` : `Template "${name}" is not bundled with create-motifjs ${cliVersion}.`);
    return { dir: bundled, remote: false, note, cleanup: () => {} };
  };
  if (!source.remote) return local();
  if (compareVersions(cliVersion, entry.minCli) < 0) {
    return local(`Template "${name}" on GitHub needs create-motifjs ${entry.minCli} or later; this is ${cliVersion}. Run npm create motifjs@latest for the newest templates.`);
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'create-motifjs-'));
  const cleanup = () => fs.rmSync(temp, { recursive: true, force: true });
  try {
    extractTemplate(await fetcher(ARCHIVE_URL, ARCHIVE_TIMEOUT), name, temp);
    if (!fs.existsSync(path.join(temp, 'template.json'))) throw new Error(`templates/${name} on GitHub has no template.json`);
    return { dir: temp, remote: true, cleanup };
  } catch (error) {
    cleanup();
    return local(`Could not download "${name}" from GitHub (${(error as Error).message}); using the bundled copy.`);
  }
}

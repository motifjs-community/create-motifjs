import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderConditionals } from './conditionals.js';
import { installCommand, runCommand, type PackageManager } from './pm.js';
import { evaluate, globToRegExp, variantDir, type Choices, type Lang, type Style, type TemplateManifest } from './template.js';
import { MOTIFX_VERSION } from './versions.js';

/** templates/ lives next to dist/ in the published package and next to src/ in the repo. */
export function templatesRoot(): string {
  return fileURLToPath(new URL('../templates/', import.meta.url));
}

/** The tokens a template may use. Only these exact spellings are replaced. */
export function tokensFor(name: string, pm: PackageManager): Record<string, string> {
  return {
    name,
    pm,
    pmRun: runCommand(pm),
    pmInstall: installCommand(pm),
    motifxVersion: MOTIFX_VERSION,
  };
}

const TOKEN_RE = /\{\{(name|pm|pmRun|pmInstall|motifxVersion)\}\}/g;

/**
 * Replaces {{token}} occurrences. Unknown {{…}} sequences (for example the
 * literal "{{ from }}" inside a JSX sample in a README) are left alone.
 */
export function renderTokens(content: string, tokens: Record<string, string>): string {
  return content.replace(TOKEN_RE, (match, key: string) => tokens[key] ?? match);
}

/** A file is treated as text unless its first 8000 bytes contain a NUL byte. */
export function isTextFile(buffer: Buffer): boolean {
  const end = Math.min(buffer.length, 8000);
  for (let i = 0; i < end; i++) if (buffer[i] === 0) return false;
  return true;
}

/**
 * A target is usable when it does not exist, is empty, or contains only a
 * .git directory (so "git init . && create-motifjs ." works).
 */
export function checkTargetDir(dir: string): string | undefined {
  if (!fs.existsSync(dir)) return undefined;
  if (!fs.statSync(dir).isDirectory()) return `${dir} exists and is not a directory.`;
  const entries = fs.readdirSync(dir).filter((entry) => entry !== '.git');
  if (entries.length > 0) {
    return `Directory ${dir} is not empty (found ${entries.slice(0, 3).join(', ')}${entries.length > 3 ? ', …' : ''}). Use an empty directory, or one containing only .git.`;
  }
  return undefined;
}

export interface ScaffoldResult {
  files: string[];
}

export interface ScaffoldInput {
  templateDir: string;
  manifest: TemplateManifest;
  choices: Choices;
  targetDir: string;
  tokens: Record<string, string>;
}

export function scaffoldProject({ templateDir, manifest, choices, targetDir, tokens }: ScaffoldInput): ScaffoldResult {
  const style = choices.style as Style;
  const lang = choices.lang as Lang;
  const source = variantDir(templateDir, style, lang);
  if (!fs.existsSync(source)) {
    throw new Error(`Template "${manifest.name}" has no ${style} / ${lang} variant.`);
  }
  const active = manifest.rules.filter((rule) => evaluate(rule.when, choices));
  const excluded = active.flatMap((rule) => rule.exclude ?? []).map(globToRegExp);
  const files: string[] = [];
  copyDir(source, targetDir, { tokens, choices, excluded }, files, '');
  patchPackageJson(path.join(targetDir, 'package.json'), active);
  return { files };
}

interface CopyContext {
  tokens: Record<string, string>;
  choices: Choices;
  excluded: RegExp[];
}

function copyDir(source: string, target: string, context: CopyContext, files: string[], prefix: string): void {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const outName = entry.name === '_gitignore' ? '.gitignore' : entry.name;
    const relative = `${prefix}${outName}`;
    if (context.excluded.some((pattern) => pattern.test(relative))) continue;
    const to = path.join(target, outName);
    if (entry.isDirectory()) {
      copyDir(from, to, context, files, `${relative}/`);
    } else {
      const buffer = fs.readFileSync(from);
      if (isTextFile(buffer)) {
        const content = renderConditionals(buffer.toString('utf8'), context.choices, relative);
        fs.writeFileSync(to, renderTokens(content, context.tokens), 'utf8');
      } else {
        fs.writeFileSync(to, buffer);
      }
      files.push(relative);
    }
  }
}

function patchPackageJson(file: string, rules: TemplateManifest['rules']): void {
  const sections = ['dependencies', 'devDependencies', 'scripts'] as const;
  if (!rules.some((rule) => sections.some((key) => rule[key] !== undefined))) return;
  if (!fs.existsSync(file)) throw new Error('A template rule adds to package.json, but the template has none.');
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Record<string, string> | unknown>;
  for (const rule of rules) {
    for (const key of sections) {
      const additions = rule[key];
      if (additions === undefined) continue;
      const current = (pkg[key] as Record<string, string> | undefined) ?? {};
      const merged = { ...current, ...additions };
      pkg[key] = key === 'scripts' ? merged : Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b)));
    }
  }
  fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}
`, 'utf8');
}

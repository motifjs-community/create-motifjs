import fs from 'node:fs';
import path from 'node:path';

export type Lang = 'ts' | 'js';
export type Style = 'jsx' | 'imperative';

export const LANGS: readonly Lang[] = ['ts', 'js'];
export const STYLES: readonly Style[] = ['jsx', 'imperative'];

export const BUILTIN_IDS = ['lang', 'style', 'ai', 'devtools'] as const;
const RESERVED_IDS = new Set<string>([...BUILTIN_IDS, 'template', 'pm', 'package-manager', 'git', 'install', 'yes', 'offline', 'help', 'version']);

export interface TemplateChoice {
  value: string;
  label: string;
}

export interface TemplateOption {
  id: string;
  message: string;
  type: 'confirm' | 'select';
  choices?: TemplateChoice[];
  default: boolean | string;
}

export interface TemplateRule {
  when: string;
  exclude?: string[];
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

export interface TemplateManifest {
  name: string;
  title: string;
  description: string;
  styles: Style[];
  languages: Lang[];
  options: TemplateOption[];
  rules: TemplateRule[];
}

export type Choices = Record<string, boolean | string>;

const ID_RE = /^[a-z][a-z0-9-]*$/;

function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}

function isRecordOfStrings(value: unknown): value is Record<string, string> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((v) => typeof v === 'string');
}

export function parseManifest(text: string, file = 'template.json'): TemplateManifest {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch (error) {
    fail(file, `not valid JSON (${(error as Error).message})`);
  }
  if (typeof raw !== 'object' || raw === null) fail(file, 'must be an object');
  for (const key of ['name', 'title', 'description'] as const) {
    if (typeof raw[key] !== 'string' || raw[key] === '') fail(file, `"${key}" must be a non-empty string`);
  }
  const styles = raw.styles ?? ['jsx'];
  if (!Array.isArray(styles) || styles.length === 0 || !styles.every((s) => (STYLES as readonly unknown[]).includes(s))) {
    fail(file, `"styles" must list some of: ${STYLES.join(', ')}`);
  }
  const languages = raw.languages ?? ['ts'];
  if (!Array.isArray(languages) || languages.length === 0 || !languages.every((l) => (LANGS as readonly unknown[]).includes(l))) {
    fail(file, `"languages" must list some of: ${LANGS.join(', ')}`);
  }
  const options = raw.options ?? [];
  if (!Array.isArray(options)) fail(file, '"options" must be an array');
  const seen = new Set<string>();
  for (const option of options as TemplateOption[]) {
    if (typeof option?.id !== 'string' || !ID_RE.test(option.id)) fail(file, `option id "${option?.id}" must match ${ID_RE}`);
    if (RESERVED_IDS.has(option.id)) fail(file, `option id "${option.id}" is reserved by create-motifjs`);
    if (seen.has(option.id)) fail(file, `option id "${option.id}" is declared twice`);
    seen.add(option.id);
    if (typeof option.message !== 'string' || option.message === '') fail(file, `option "${option.id}" needs a message`);
    if (option.type === 'confirm') {
      if (typeof option.default !== 'boolean') fail(file, `option "${option.id}" needs a boolean default`);
    } else if (option.type === 'select') {
      if (!Array.isArray(option.choices) || option.choices.length < 2) fail(file, `option "${option.id}" needs at least two choices`);
      for (const choice of option.choices) {
        if (typeof choice?.value !== 'string' || !ID_RE.test(choice.value) || typeof choice.label !== 'string') {
          fail(file, `option "${option.id}" has an invalid choice`);
        }
      }
      if (!option.choices.some((c) => c.value === option.default)) fail(file, `option "${option.id}" default must be one of its choices`);
    } else {
      fail(file, `option "${option.id}" type must be "confirm" or "select"`);
    }
  }
  const rules = raw.rules ?? [];
  if (!Array.isArray(rules)) fail(file, '"rules" must be an array');
  for (const rule of rules as TemplateRule[]) {
    if (typeof rule?.when !== 'string' || rule.when === '') fail(file, 'every rule needs a "when" expression');
    if (rule.exclude !== undefined && (!Array.isArray(rule.exclude) || !rule.exclude.every((p) => typeof p === 'string'))) {
      fail(file, `rule "${rule.when}": "exclude" must be a list of paths`);
    }
    for (const key of ['dependencies', 'devDependencies', 'scripts'] as const) {
      if (rule[key] !== undefined && !isRecordOfStrings(rule[key])) fail(file, `rule "${rule.when}": "${key}" must map names to strings`);
    }
  }
  return {
    name: raw.name as string,
    title: raw.title as string,
    description: raw.description as string,
    styles: styles as Style[],
    languages: languages as Lang[],
    options: options as TemplateOption[],
    rules: rules as TemplateRule[],
  };
}

export function readManifest(dir: string): TemplateManifest {
  const file = path.join(dir, 'template.json');
  if (!fs.existsSync(file)) throw new Error(`${dir} has no template.json`);
  return parseManifest(fs.readFileSync(file, 'utf8'), file);
}

export const VARIANT_FOLDERS: Record<Lang, Record<Style, string>> = {
  ts: { jsx: 'tsx', imperative: 'ts' },
  js: { jsx: 'jsx', imperative: 'js' },
};

export function variantDir(dir: string, style: Style, lang: Lang): string {
  return path.join(dir, VARIANT_FOLDERS[lang][style]);
}

const EXPR_RE = /^(!?)([a-z][a-z0-9-]*)(?:(!?=)([a-z0-9-]+))?$/;

export function evaluate(expression: string, choices: Choices): boolean {
  const match = EXPR_RE.exec(expression.trim());
  if (!match) throw new Error(`Invalid condition "${expression}"`);
  const [, negate, id, operator, value] = match;
  if (!(id in choices)) throw new Error(`Condition "${expression}" uses unknown option "${id}"`);
  const current = choices[id];
  let result: boolean;
  if (operator === undefined) {
    result = current === true || (typeof current === 'string' && current !== '');
  } else {
    result = String(current) === value;
    if (operator === '!=') result = !result;
  }
  return negate === '!' ? !result : result;
}

export function globToRegExp(glob: string): RegExp {
  let source = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*') {
      if (glob[i + 1] === '*') {
        source += '.*';
        i++;
        if (glob[i + 1] === '/') i++;
      } else {
        source += '[^/]*';
      }
    } else if (char === '?') {
      source += '[^/]';
    } else {
      source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}(?:/.*)?$`);
}

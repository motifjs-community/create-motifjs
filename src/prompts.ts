import * as p from '@clack/prompts';
import { PACKAGE_MANAGERS, type PackageManager } from './pm.js';
import type { Registry } from './registry.js';
import type { Choices, Lang, Style, TemplateManifest, TemplateOption } from './template.js';
import { validateProjectName } from './validate.js';
import type { ParsedArgs } from './args.js';

export const DEFAULT_NAME = 'motifjs-app';
export const DEFAULT_TEMPLATE = 'starter';

/** True when prompting is possible and wanted. */
export function isInteractive(args: ParsedArgs): boolean {
  return !args.yes && process.stdin.isTTY === true && process.stdout.isTTY === true;
}

function bail(value: unknown): asserts value is string | boolean {
  if (p.isCancel(value)) {
    p.cancel('Cancelled — nothing was written.');
    process.exit(1);
  }
}

async function ask<T>(question: () => Promise<T>): Promise<Exclude<T, symbol>> {
  const answer = await question();
  bail(answer);
  return answer as Exclude<T, symbol>;
}

export interface ProjectAnswers {
  name: string;
  template: string;
}

export async function resolveProject(args: ParsedArgs, registry: Registry): Promise<ProjectAnswers> {
  const interactive = isInteractive(args);

  let name = args.name;
  if (name === undefined) {
    name = interactive
      ? (await ask(() =>
          p.text({
            message: 'Project name',
            placeholder: DEFAULT_NAME,
            defaultValue: DEFAULT_NAME,
            validate: (value = '') => (value === '' || value === '.' ? undefined : validateProjectName(value)),
          }),
        )) || DEFAULT_NAME
      : DEFAULT_NAME;
  }

  let template = args.template;
  if (template === undefined) {
    const first = registry.templates.some((t) => t.name === DEFAULT_TEMPLATE) ? DEFAULT_TEMPLATE : registry.templates[0]?.name;
    if (first === undefined) throw new Error('No templates are available.');
    const fallback: string = first;
    template =
      interactive && registry.templates.length > 1
        ? await ask(() =>
            p.select({
              message: 'Template',
              options: registry.templates.map((t) => ({ value: t.name, label: t.title, hint: t.description })),
              initialValue: fallback,
            }),
          )
        : fallback;
  }

  return { name, template };
}

function optionFromFlag(option: TemplateOption, value: boolean | string): boolean | string {
  if (option.type === 'confirm') {
    if (typeof value === 'boolean') return value;
    if (value === 'true' || value === 'false') return value === 'true';
    throw new Error(`--${option.id} is a yes/no option: use --${option.id} or --no-${option.id}.`);
  }
  const values = option.choices!.map((c) => c.value);
  if (typeof value !== 'string' || !values.includes(value)) {
    throw new Error(`--${option.id} needs one of: ${values.join(', ')} (for example --${option.id}=${values[0]}).`);
  }
  return value;
}

export async function resolveChoices(args: ParsedArgs, manifest: TemplateManifest): Promise<Choices> {
  const interactive = isInteractive(args);
  const known = new Set(manifest.options.map((o) => o.id));
  const unknown = Object.keys(args.extra).filter((id) => !known.has(id));
  if (unknown.length > 0) {
    const own = manifest.options.length > 0 ? ` Template "${manifest.name}" options: ${manifest.options.map((o) => `--${o.id}`).join(', ')}.` : '';
    throw new Error(`Unknown option ${unknown.map((id) => `--${id}`).join(', ')}.${own} Run create-motifjs --help.`);
  }

  const pickLang = async (): Promise<Lang> => {
    if (args.lang !== undefined) {
      if (!manifest.languages.includes(args.lang)) throw new Error(`Template "${manifest.name}" has no ${args.lang} version.`);
      return args.lang;
    }
    if (!interactive || manifest.languages.length === 1) return manifest.languages[0];
    return ask(() =>
      p.select({
        message: 'Language',
        options: manifest.languages.map((value) => ({ value, label: value === 'ts' ? 'TypeScript' : 'JavaScript' })),
        initialValue: manifest.languages[0],
      }),
    );
  };

  const pickStyle = async (): Promise<Style> => {
    if (args.style !== undefined) {
      if (!manifest.styles.includes(args.style)) throw new Error(`Template "${manifest.name}" has no ${args.style} version.`);
      return args.style;
    }
    if (!interactive || manifest.styles.length === 1) return manifest.styles[0];
    return ask(() =>
      p.select({
        message: 'How do you want to write components?',
        options: manifest.styles.map((value) => ({
          value,
          label: value === 'jsx' ? 'JSX' : 'Imperative',
          hint: value === 'jsx' ? 'views in JSX, compiled by @motifx/compiler' : 'components built in code through the MotifJS API, no JSX',
        })),
        initialValue: manifest.styles[0],
      }),
    );
  };

  const choices: Choices = { lang: await pickLang(), style: await pickStyle() };

  for (const option of manifest.options) {
    const flag = args.extra[option.id];
    if (flag !== undefined) {
      choices[option.id] = optionFromFlag(option, flag);
    } else if (!interactive) {
      choices[option.id] = option.default;
    } else if (option.type === 'confirm') {
      choices[option.id] = await ask(() => p.confirm({ message: option.message, initialValue: option.default as boolean }));
    } else {
      choices[option.id] = await ask(() =>
        p.select({ message: option.message, options: option.choices!.map((c) => ({ value: c.value, label: c.label })), initialValue: option.default as string }),
      );
    }
  }

  choices.ai =
    args.ai ??
    (interactive
      ? await ask(() => p.confirm({ message: 'Add AI agent docs (AGENTS.md, CLAUDE.md, Cursor rules)?', initialValue: false }))
      : false);
  choices.devtools =
    args.devtools ??
    (interactive
      ? await ask(() => p.confirm({ message: 'Add MotifJS DevTools while developing?', initialValue: true }))
      : true);

  return choices;
}

export interface SetupAnswers {
  pm: PackageManager;
  git: boolean;
  install: boolean;
}

/**
 * Fills in whatever the flags did not decide. In non-interactive mode every
 * gap takes its default; in interactive mode it is asked.
 */
export async function resolveSetup(args: ParsedArgs, detectedPm: PackageManager): Promise<SetupAnswers> {
  const interactive = isInteractive(args);

  const pm =
    args.pm ??
    (interactive
      ? await ask(() =>
          p.select({ message: 'Package manager', options: PACKAGE_MANAGERS.map((value) => ({ value, label: value })), initialValue: detectedPm }),
        )
      : detectedPm);

  const git = args.git ?? (interactive ? await ask(() => p.confirm({ message: 'Initialize a git repository?', initialValue: true })) : true);

  const install =
    args.install ?? (interactive ? await ask(() => p.confirm({ message: `Install dependencies with ${pm}?`, initialValue: true })) : true);

  return { pm, git, install };
}

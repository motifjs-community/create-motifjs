import { PACKAGE_MANAGERS, type PackageManager } from './pm.js';
import { LANGS, STYLES, type Lang, type Style } from './template.js';

export interface ParsedArgs {
  name?: string;
  template?: string;
  lang?: Lang;
  style?: Style;
  ai?: boolean;
  devtools?: boolean;
  pm?: PackageManager;
  /** undefined = not decided by a flag */
  git?: boolean;
  install?: boolean;
  offline: boolean;
  extra: Record<string, boolean | string>;
  yes: boolean;
  help: boolean;
  version: boolean;
  errors: string[];
}

/** Parses process.argv.slice(2). Unknown flags are collected as errors, not ignored. */
export function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = { offline: false, extra: {}, yes: false, help: false, version: false, errors: [] };

  const takeValue = (flag: string, inline: string | undefined, next: () => string | undefined) => {
    if (inline !== undefined) return inline;
    const value = next();
    if (value === undefined || value.startsWith('-')) {
      parsed.errors.push(`${flag} needs a value.`);
      return undefined;
    }
    return value;
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') continue; // npm create may forward the separator
    const eq = arg.indexOf('=');
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);
    const next = () => (eq === -1 ? argv[++i] : undefined);

    switch (flag) {
      case '--template':
      case '-t':
        parsed.template = takeValue(flag, inline, next);
        break;
      case '--lang': {
        const value = takeValue(flag, inline, next);
        if (value !== undefined) {
          if ((LANGS as readonly string[]).includes(value)) parsed.lang = value as Lang;
          else parsed.errors.push(`Unknown language "${value}". Use one of: ${LANGS.join(', ')}.`);
        }
        break;
      }
      case '--style': {
        const value = takeValue(flag, inline, next);
        if (value !== undefined) {
          if ((STYLES as readonly string[]).includes(value)) parsed.style = value as Style;
          else parsed.errors.push(`Unknown style "${value}". Use one of: ${STYLES.join(', ')}.`);
        }
        break;
      }
      case '--ai':
        parsed.ai = true;
        break;
      case '--no-ai':
        parsed.ai = false;
        break;
      case '--devtools':
        parsed.devtools = true;
        break;
      case '--no-devtools':
        parsed.devtools = false;
        break;
      case '--offline':
        parsed.offline = true;
        break;
      case '--pm':
      case '--package-manager': {
        const value = takeValue(flag, inline, next);
        if (value !== undefined) {
          if ((PACKAGE_MANAGERS as readonly string[]).includes(value)) {
            parsed.pm = value as PackageManager;
          } else {
            parsed.errors.push(`Unknown package manager "${value}". Use one of: ${PACKAGE_MANAGERS.join(', ')}.`);
          }
        }
        break;
      }
      case '--no-git':
        parsed.git = false;
        break;
      case '--git':
        parsed.git = true;
        break;
      case '--no-install':
        parsed.install = false;
        break;
      case '--install':
        parsed.install = true;
        break;
      case '--yes':
      case '-y':
        parsed.yes = true;
        break;
      case '--help':
      case '-h':
        parsed.help = true;
        break;
      case '--version':
      case '-v':
        parsed.version = true;
        break;
      default:
        if (/^--[a-z][a-z0-9-]*$/.test(flag)) {
          if (flag.startsWith('--no-') && inline === undefined) parsed.extra[flag.slice(5)] = false;
          else parsed.extra[flag.slice(2)] = inline ?? true;
        } else if (flag.startsWith('-') && flag !== '-' && flag !== '.') {
          parsed.errors.push(`Unknown option "${flag}". Run create-motifjs --help.`);
        } else if (parsed.name === undefined) {
          parsed.name = arg;
        } else {
          parsed.errors.push(`Unexpected argument "${arg}".`);
        }
    }
  }

  return parsed;
}

export const HELP = `create-motifjs — scaffold a MotifJS (@motifx/core) project

Usage:
  npm create motifjs@latest [name] [options]
  pnpm create motifjs [name] [options]

  name                 project directory and package name ("." uses the
                       current folder, which must be empty or contain only .git)

Options:
  -t, --template <t>   template name                  (default: starter)
      --lang <l>       ts | js                        (default: ts)
      --style <s>      jsx | imperative               (default: jsx)
      --ai             add agent docs (AGENTS.md, CLAUDE.md, Cursor rules)
      --devtools       add @motifx-community/devtools while developing
      --<option>       a template's own option: --name, --no-name or --name=value
      --pm <pm>        npm | pnpm | yarn | bun        (default: detected)
      --no-git         skip "git init"
      --no-install     skip installing dependencies
      --offline        use the templates bundled with this version
  -y, --yes            accept all defaults, never prompt
  -h, --help           show this help
  -v, --version        print the version

Templates come from github.com/motifjs-community/create-motifjs; without a
connection the copies bundled with this version are used.
Without a TTY (CI, pipes) the prompts are skipped and defaults apply.
No telemetry: this tool collects nothing and sends nothing about you.`;

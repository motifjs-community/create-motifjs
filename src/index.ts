#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as p from '@clack/prompts';
import colors from 'picocolors';
import { HELP, parseArgs } from './args.js';
import { detectPackageManager, installCommand, runCommand, type PackageManager } from './pm.js';
import { isInteractive, resolveChoices, resolveProject, resolveSetup } from './prompts.js';
import { loadRegistry, resolveTemplate } from './registry.js';
import { checkTargetDir, scaffoldProject, tokensFor } from './scaffold.js';
import { readManifest, type Choices } from './template.js';
import { directoryFor, validateProjectName } from './validate.js';

function ownVersion(): string {
  const file = new URL('../package.json', import.meta.url);
  return (JSON.parse(fs.readFileSync(file, 'utf8')) as { version: string }).version;
}

function fail(message: string): never {
  console.error(colors.red(`error: ${message}`));
  process.exit(1);
}

/**
 * pm commands are .cmd shims on Windows, which only run through a shell.
 * With a shell the whole command goes as ONE string (never user input here:
 * command and args are fixed tokens), avoiding unescaped-argument pitfalls.
 */
function run(command: string, args: string[], cwd: string): number {
  const result =
    process.platform === 'win32'
      ? spawnSync([command, ...args].join(' '), { cwd, stdio: 'inherit', shell: true })
      : spawnSync(command, args, { cwd, stdio: 'inherit' });
  return result.status ?? 1;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  const cliVersion = ownVersion();
  if (args.version) {
    console.log(cliVersion);
    return;
  }
  if (args.errors.length > 0) fail(args.errors.join('\n'));

  const interactive = isInteractive(args);
  if (interactive) p.intro(colors.inverse(' create-motifjs '));

  const source = await loadRegistry({ offline: args.offline, cliVersion });
  if (source.note) console.log(colors.yellow(source.note));
  if (args.template !== undefined && !source.registry.templates.some((t) => t.name === args.template)) {
    fail(`Unknown template "${args.template}". Available: ${source.registry.templates.map((t) => t.name).join(', ')}.`);
  }

  const project = await resolveProject(args, source.registry);

  // "." scaffolds into the current folder and names the package after it.
  const here = project.name === '.';
  const packageName = here ? path.basename(process.cwd()) : project.name;
  const nameError = validateProjectName(packageName);
  if (nameError) fail(here ? `The current folder name is not a valid package name: ${nameError}` : nameError);

  const targetDir = here ? process.cwd() : path.resolve(process.cwd(), directoryFor(packageName));
  const dirError = checkTargetDir(targetDir);
  if (dirError) fail(dirError);

  const template = await resolveTemplate(project.template, source, { cliVersion });
  if (template.note) console.log(colors.yellow(template.note));
  try {
    const manifest = readManifest(template.dir);
    const choices = await resolveChoices(args, manifest);
    const setup = await resolveSetup(args, detectPackageManager());

    const { files } = scaffoldProject({ templateDir: template.dir, manifest, choices, targetDir, tokens: tokensFor(packageName, setup.pm) });
    const where = here ? 'the current folder' : path.relative(process.cwd(), targetDir) || targetDir;
    console.log(`\nScaffolded ${colors.bold(manifest.title)} (${describe(choices)}, ${files.length} files) into ${colors.bold(where)}.`);

    if (setup.git) {
      const probe = spawnSync('git', ['--version'], { stdio: 'ignore' });
      if (probe.status === 0) {
        if (!fs.existsSync(path.join(targetDir, '.git'))) {
          // init only; the first commit is the user's.
          run('git', ['init'], targetDir);
        }
      } else {
        console.log(colors.yellow('git not found — skipped git init.'));
      }
    }

    let installed = false;
    if (setup.install) {
      console.log(`\nInstalling with ${setup.pm}…\n`);
      const status = run(setup.pm, ['install'], targetDir);
      installed = status === 0;
      if (!installed) {
        console.log(colors.yellow(`\n${setup.pm} install failed — run ${installCommand(setup.pm)} yourself.`));
      }
    }

    printNextSteps(setup.pm, here ? undefined : path.relative(process.cwd(), targetDir), installed, choices);
  } finally {
    template.cleanup();
  }
  if (interactive) p.outro('Happy hacking!');
}

function describe(choices: Choices): string {
  const parts = [choices.lang === 'js' ? 'JavaScript' : 'TypeScript', choices.style === 'imperative' ? 'imperative' : 'JSX'];
  if (choices.ai) parts.push('AI agent docs');
  if (choices.devtools) parts.push('DevTools');
  return parts.join(', ');
}

function printNextSteps(pm: PackageManager, cdTo: string | undefined, installed: boolean, choices: Choices): void {
  const steps: string[] = [];
  if (cdTo) steps.push(`cd ${cdTo.includes(' ') ? JSON.stringify(cdTo) : cdTo}`);
  if (!installed) steps.push(installCommand(pm));
  steps.push(`${runCommand(pm)} dev`);
  console.log(`\nNext steps:\n${steps.map((s) => `  ${colors.cyan(s)}`).join('\n')}\n`);
  if (choices.ai) {
    console.log(colors.dim('Agent rules live in AGENTS.md. For the full MotifJS skill, run:'));
    console.log(`  ${colors.cyan('npx skills add motifjs-community/skills')}\n`);
  }
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});

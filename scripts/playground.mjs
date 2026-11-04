import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../dist/args.js';
import { scaffoldProject, templatesRoot, tokensFor } from '../dist/scaffold.js';
import { readManifest, VARIANT_FOLDERS } from '../dist/template.js';

const repo = fileURLToPath(new URL('../', import.meta.url));
const argv = process.argv.slice(2);
const take = (flag, withValue) => {
  const index = argv.findIndex((a) => a === flag || a.startsWith(`${flag}=`));
  if (index === -1) return undefined;
  const [arg] = argv.splice(index, 1);
  if (arg.includes('=')) return arg.slice(arg.indexOf('=') + 1);
  return withValue ? argv.splice(index, 1)[0] : true;
};
const port = take('--port', true) ?? '5300';
const noDev = take('--no-dev', false) === true;
const args = parseArgs(argv);
if (args.errors.length > 0) {
  console.error(args.errors.join('\n'));
  process.exit(1);
}

const templateName = args.template ?? 'starter';
const templateDir = path.join(templatesRoot(), templateName);
const style = args.style ?? 'jsx';
const lang = args.lang ?? 'ts';
const generated = lang === 'js';
const sourceFolder = VARIANT_FOLDERS.ts[style];
const sourceDir = path.join(templateDir, sourceFolder);
const variantFolder = VARIANT_FOLDERS[lang][style];
const target = path.join(repo, '.playground', `${templateName}-${variantFolder}`);
const KEEP = new Set(['node_modules', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'dist']);
// Community packages a template may need before their version is on npm: the playground links the
// checkouts next to this repository instead.
const LOCAL_PACKAGES = { '@motifx-community/design-system': 'motifjs-design-system', '@motifx-community/devtools': 'motifjs-devtools' };

function choicesFor(manifest) {
  const choices = { lang, style, ai: args.ai ?? false, devtools: args.devtools ?? false };
  for (const option of manifest.options) choices[option.id] = args.extra[option.id] ?? option.default;
  return choices;
}

function listFiles(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (prefix === '' && KEEP.has(entry.name)) return [];
    const relative = `${prefix}${entry.name}`;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), `${relative}/`) : [relative];
  });
}

function linkLocalPackages(dir) {
  const file = path.join(dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  let linked = false;
  for (const field of ['dependencies', 'devDependencies']) {
    for (const [name, folder] of Object.entries(LOCAL_PACKAGES)) {
      const local = path.join(repo, '..', folder);
      if (pkg[field]?.[name] === undefined || !fs.existsSync(path.join(local, 'package.json'))) continue;
      pkg[field][name] = `file:${path.relative(target, local).split(path.sep).join('/')}`;
      linked = true;
    }
  }
  if (linked) fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

function sync() {
  if (generated) {
    const result = spawnSync(process.execPath, [path.join(repo, 'scripts', 'generate-js.mjs')], { stdio: 'pipe', encoding: 'utf8' });
    if (result.status !== 0) throw new Error(`generate-js failed:\n${result.stderr || result.stdout}`);
  }
  const manifest = readManifest(templateDir);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'motif-playground-'));
  try {
    scaffoldProject({ templateDir, manifest, choices: choicesFor(manifest), targetDir: temp, tokens: tokensFor(`${templateName}-${variantFolder}`, args.pm ?? 'npm') });
    linkLocalPackages(temp);
    const fresh = new Set(listFiles(temp));
    const changed = [];
    for (const relative of fresh) {
      const from = path.join(temp, ...relative.split('/'));
      const to = path.join(target, ...relative.split('/'));
      const content = fs.readFileSync(from);
      if (fs.existsSync(to) && fs.readFileSync(to).equals(content)) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, content);
      changed.push(relative);
    }
    for (const relative of listFiles(target)) {
      if (fresh.has(relative)) continue;
      fs.rmSync(path.join(target, ...relative.split('/')), { force: true });
      changed.push(`${relative} (removed)`);
    }
    return changed;
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function run(command, commandArgs, options = {}) {
  return process.platform === 'win32'
    ? spawn([command, ...commandArgs].join(' '), { cwd: target, stdio: 'inherit', shell: true, ...options })
    : spawn(command, commandArgs, { cwd: target, stdio: 'inherit', ...options });
}

function stop(child) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill();
}

// node_modules keeps the package.json it was installed for, so a change between two runs reinstalls too.
const installedMarker = () => path.join(target, 'node_modules', '.playground-package.json');

function install() {
  // --install-links copies the local packages into node_modules: Vite serves no files from outside the project.
  return new Promise((resolve) =>
    run('npm', ['install', '--no-audit', '--no-fund', '--install-links']).on('exit', (code) => {
      if (code === 0) fs.writeFileSync(installedMarker(), fs.readFileSync(packageFile, 'utf8'));
      resolve(code === 0);
    }),
  );
}

fs.mkdirSync(target, { recursive: true });
const first = sync();
console.log(`Playground ${path.relative(repo, target)}: ${first.length} files written from templates/${templateName}/${sourceFolder}${generated ? ` (as ${variantFolder}/)` : ''}.`);
const packageFile = path.join(target, 'package.json');
let installedFor = fs.existsSync(installedMarker()) ? fs.readFileSync(installedMarker(), 'utf8') : '';
if (installedFor !== fs.readFileSync(packageFile, 'utf8')) {
  if (!(await install())) process.exit(1);
  installedFor = fs.readFileSync(packageFile, 'utf8');
}

if (noDev) process.exit(0);

let dev = run('npm', ['run', 'dev', '--', '--port', String(port), '--strictPort']);
let timer;
let busy = false;
const onChange = () => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (busy) return onChange();
    busy = true;
    try {
      const changed = sync();
      if (changed.length > 0) console.log(`\n[playground] ${changed.join(', ')}`);
      if (fs.readFileSync(packageFile, 'utf8') !== installedFor) {
        console.log('[playground] package.json changed, reinstalling…');
        stop(dev);
        if (await install()) installedFor = fs.readFileSync(packageFile, 'utf8');
        dev = run('npm', ['run', 'dev', '--', '--port', String(port), '--strictPort']);
      }
    } catch (error) {
      console.error(`\n[playground] ${error.message}`);
    } finally {
      busy = false;
    }
  }, 150);
};
fs.watch(sourceDir, { recursive: true }, onChange);
fs.watch(path.join(templateDir, 'template.json'), onChange);
console.log(`[playground] watching templates/${templateName}/${sourceFolder} — edit there; http://localhost:${port}`);

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from '@babel/core';
import prettier from 'prettier';

const rootFlag = process.argv.indexOf('--root');
const root = rootFlag === -1 ? fileURLToPath(new URL('../templates/', import.meta.url)) : path.resolve(process.argv[rootFlag + 1]);
const check = process.argv.includes('--check');
const PRETTIER = { singleQuote: true, printWidth: 120 };
const FOLDERS = { jsx: ['tsx', 'jsx'], imperative: ['ts', 'js'] };

function jsPath(relative) {
  return relative.replace(/\.tsx$/, '.jsx').replace(/\.ts$/, '.js');
}

function renamePaths(text) {
  return text
    .replace(/\{ts,tsx\}/g, '{js,jsx}')
    .replace(/([\w*}\]-])\.tsx\b/g, '$1.jsx')
    .replace(/([\w*}\]-])\.ts\b(?!x)/g, '$1.js');
}

async function convertCode(source, file) {
  const output = transformSync(source, {
    filename: file,
    babelrc: false,
    configFile: false,
    retainLines: true,
    comments: true,
    presets: [['@babel/preset-typescript', { isTSX: file.endsWith('.tsx'), allExtensions: true }]],
    plugins: [['@babel/plugin-syntax-decorators', { version: '2023-11' }]],
  });
  return prettier.format(renamePaths(output.code), { ...PRETTIER, parser: 'babel', filepath: jsPath(file) });
}

function jsconfigFrom(tsconfig) {
  const options = tsconfig.compilerOptions ?? {};
  const keep = ['target', 'module', 'moduleResolution', 'jsx', 'lib', 'types', 'useDefineForClassFields'];
  const compilerOptions = Object.fromEntries(keep.filter((key) => key in options).map((key) => [key, options[key]]));
  Object.assign(compilerOptions, { allowJs: true, checkJs: false, noEmit: true, skipLibCheck: true });
  return { compilerOptions, include: (tsconfig.include ?? ['src']).map(renamePaths) };
}

function packageJsonFrom(pkg) {
  const scripts = { ...pkg.scripts };
  delete scripts.typecheck;
  if (scripts.lint?.includes('motif-lint')) scripts.lint = 'motif-lint --project jsconfig.json';
  if (scripts.check) {
    scripts.check = scripts.check
      .split('&&')
      .map((part) => part.trim())
      .filter((part) => !/\btypecheck\b/.test(part))
      .join(' && ');
  }
  return { ...pkg, scripts };
}

function stripTypecheckSteps(text) {
  return text
    .split(/\r?\n/)
    .filter((line) => !/\brun typecheck\b/.test(line))
    .join('\n');
}

async function convertFile(source, relative) {
  const name = path.posix.basename(relative);
  if (/\.d\.ts$/.test(relative)) return undefined;
  if (/\.tsx?$/.test(relative)) return { path: jsPath(relative), content: await convertCode(source, relative) };
  if (name === 'tsconfig.json') return { path: relative.replace(/tsconfig\.json$/, 'jsconfig.json'), content: `${JSON.stringify(jsconfigFrom(JSON.parse(source)), null, 2)}\n` };
  if (name === 'package.json') return { path: relative, content: `${JSON.stringify(packageJsonFrom(JSON.parse(source)), null, 2)}\n` };
  if (/\.ya?ml$/.test(name)) return { path: relative, content: stripTypecheckSteps(renamePaths(source)) };
  return { path: relative, content: renamePaths(source) };
}

function isText(buffer) {
  return !buffer.subarray(0, 8000).includes(0);
}

function listFiles(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = `${prefix}${entry.name}`;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), `${relative}/`) : [relative];
  });
}

async function generateVariant(sourceDir) {
  const files = new Map();
  for (const relative of listFiles(sourceDir)) {
    const buffer = fs.readFileSync(path.join(sourceDir, ...relative.split('/')));
    if (!isText(buffer)) {
      files.set(relative, buffer);
      continue;
    }
    const converted = await convertFile(buffer.toString('utf8'), relative);
    if (converted) files.set(converted.path, Buffer.from(converted.content));
  }
  return files;
}

function sameAsDisk(targetDir, files) {
  if (!fs.existsSync(targetDir)) return false;
  const onDisk = listFiles(targetDir);
  if (onDisk.length !== files.size) return false;
  return onDisk.every((relative) => files.has(relative) && fs.readFileSync(path.join(targetDir, ...relative.split('/'))).equals(files.get(relative)));
}

let stale = 0;
for (const template of fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
  const dir = path.join(root, template.name);
  const manifestFile = path.join(dir, 'template.json');
  if (!fs.existsSync(manifestFile)) continue;
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  if (!(manifest.languages ?? ['ts']).includes('js')) continue;
  for (const style of manifest.styles ?? ['jsx']) {
    const [from, to] = FOLDERS[style];
    const sourceDir = path.join(dir, from);
    const targetDir = path.join(dir, to);
    if (!fs.existsSync(sourceDir)) throw new Error(`${template.name}: missing ${from}/`);
    const files = await generateVariant(sourceDir);
    const label = `${template.name}/${from} -> ${to}`;
    if (check) {
      if (!sameAsDisk(targetDir, files)) {
        console.error(`${label} is out of date. Run npm run generate:js.`);
        stale++;
      } else {
        console.log(`${label} is up to date.`);
      }
      continue;
    }
    fs.rmSync(targetDir, { recursive: true, force: true });
    for (const [relative, content] of files) {
      const file = path.join(targetDir, ...relative.split('/'));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
    console.log(`${label}: ${files.size} files written.`);
  }
}
if (stale > 0) process.exit(1);

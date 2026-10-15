import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.js';
import { detectPackageManager, installCommand, runCommand } from '../src/pm.js';
import { checkTargetDir, isTextFile, renderTokens, scaffoldProject, tokensFor } from '../src/scaffold.js';
import { readManifest, type Choices } from '../src/template.js';
import { directoryFor, validateProjectName } from '../src/validate.js';

const tempDirs: string[] = [];
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-motifjs-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('parseArgs', () => {
  it('reads the positional name and the flags', () => {
    const args = parseArgs(['my-app', '--template', 'spa', '--pm', 'pnpm', '--no-git', '--no-install']);
    expect(args.name).toBe('my-app');
    expect(args.template).toBe('spa');
    expect(args.pm).toBe('pnpm');
    expect(args.git).toBe(false);
    expect(args.install).toBe(false);
    expect(args.errors).toEqual([]);
  });

  it('supports --flag=value, -t, -y and "." as the name', () => {
    const args = parseArgs(['.', '--template=library', '-y']);
    expect(args.name).toBe('.');
    expect(args.template).toBe('library');
    expect(args.yes).toBe(true);
  });

  it('collects unknown short flags, bad values and extra arguments as errors', () => {
    expect(parseArgs(['-x']).errors).toHaveLength(1);
    expect(parseArgs(['--pm', 'cargo']).errors).toHaveLength(1);
    expect(parseArgs(['--lang', 'rust']).errors).toHaveLength(1);
    expect(parseArgs(['--style=html']).errors).toHaveLength(1);
    expect(parseArgs(['a', 'b']).errors).toHaveLength(1);
  });

  it('reads language, style, ai, devtools and offline', () => {
    const args = parseArgs(['--lang', 'js', '--style=imperative', '--ai', '--no-devtools', '--offline']);
    expect(args).toMatchObject({ lang: 'js', style: 'imperative', ai: true, devtools: false, offline: true, errors: [] });
  });

  it('keeps unknown long flags as template options for later checking', () => {
    const args = parseArgs(['--router', '--no-tests', '--theme=dark']);
    expect(args.extra).toEqual({ router: true, tests: false, theme: 'dark' });
    expect(args.errors).toEqual([]);
  });

  it('flags --help and --version', () => {
    expect(parseArgs(['--help']).help).toBe(true);
    expect(parseArgs(['-v']).version).toBe(true);
  });
});

describe('validateProjectName', () => {
  it('accepts normal and scoped names', () => {
    for (const name of ['my-app', 'app2', '@scope/pkg', 'a.b_c', 'motifjs-app']) {
      expect(validateProjectName(name), name).toBeUndefined();
    }
  });

  it('rejects names npm would reject', () => {
    for (const name of ['', 'My-App', '.hidden', '_private', 'has space', 'a/b', '@/x', 'a'.repeat(215), 'node_modules', 'bang!']) {
      expect(validateProjectName(name), name).toBeDefined();
    }
  });

  it('drops the scope for the directory name', () => {
    expect(directoryFor('@scope/pkg')).toBe('pkg');
    expect(directoryFor('plain')).toBe('plain');
  });
});

describe('detectPackageManager', () => {
  it('reads npm_config_user_agent', () => {
    expect(detectPackageManager('pnpm/9.12.0 npm/? node/v22.12.0 win32 x64')).toBe('pnpm');
    expect(detectPackageManager('yarn/1.22.22 npm/? node/v22.0.0 darwin arm64')).toBe('yarn');
    expect(detectPackageManager('bun/1.3.14 npm/? node/v24.3.0 linux x64')).toBe('bun');
    expect(detectPackageManager('npm/11.7.0 node/v24.18.0 win32 x64 workspaces/false')).toBe('npm');
    expect(detectPackageManager(undefined)).toBe('npm');
    expect(detectPackageManager('weird/1.0')).toBe('npm');
  });

  it('maps run and install commands per manager', () => {
    expect(runCommand('npm')).toBe('npm run');
    expect(runCommand('pnpm')).toBe('pnpm');
    expect(runCommand('yarn')).toBe('yarn');
    expect(runCommand('bun')).toBe('bun run');
    expect(installCommand('yarn')).toBe('yarn');
    expect(installCommand('npm')).toBe('npm install');
  });
});

describe('renderTokens', () => {
  const tokens = tokensFor('demo-app', 'pnpm');

  it('replaces the known tokens', () => {
    expect(renderTokens('# {{name}} via {{pm}}: {{pmInstall}}, {{pmRun}} dev, core {{motifxVersion}}', tokens)).toBe(
      `# demo-app via pnpm: pnpm install, pnpm dev, core ${tokens.motifxVersion}`,
    );
  });

  it('leaves unknown {{…}} sequences alone', () => {
    // the spa README contains the literal JSX sample `state={{ from }}`
    expect(renderTokens('state={{ from }} and {{unknown}}', tokens)).toBe('state={{ from }} and {{unknown}}');
  });

  it('detects binary content by NUL bytes', () => {
    expect(isTextFile(Buffer.from('plain text'))).toBe(true);
    expect(isTextFile(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x0d]))).toBe(false);
  });
});

describe('checkTargetDir', () => {
  it('accepts a missing or empty dir and one that only has .git', () => {
    const dir = tempDir();
    expect(checkTargetDir(path.join(dir, 'missing'))).toBeUndefined();
    expect(checkTargetDir(dir)).toBeUndefined();
    fs.mkdirSync(path.join(dir, '.git'));
    expect(checkTargetDir(dir)).toBeUndefined();
  });

  it('refuses a dir with content and a file in place of the dir', () => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, 'x.txt'), 'x');
    expect(checkTargetDir(dir)).toMatch(/not empty/);
    const file = path.join(dir, 'x.txt');
    expect(checkTargetDir(file)).toMatch(/not a directory/);
  });
});

const DEMO = path.join(import.meta.dirname, 'fixtures', 'demo');

function scaffoldDemo(choices: Partial<Choices>, pm: Parameters<typeof tokensFor>[1] = 'npm') {
  const dir = path.join(tempDir(), 'app');
  const all: Choices = { lang: 'ts', style: 'jsx', router: true, theme: 'light', ai: false, devtools: false, ...choices };
  const result = scaffoldProject({ templateDir: DEMO, manifest: readManifest(DEMO), choices: all, targetDir: dir, tokens: tokensFor('my-app', pm) });
  const read = (file: string) => fs.readFileSync(path.join(dir, file), 'utf8');
  const exists = (file: string) => fs.existsSync(path.join(dir, file));
  return { dir, files: result.files, read, exists };
}

describe('scaffoldProject', () => {
  it('copies the chosen variant, renders tokens and renames _gitignore', () => {
    const app = scaffoldDemo({}, 'pnpm');
    expect(app.exists('.gitignore')).toBe(true);
    expect(app.exists('_gitignore')).toBe(false);
    expect(JSON.parse(app.read('package.json')).name).toBe('my-app');
    expect(app.read('README.md')).toContain('# my-app');
    expect(app.read('README.md')).toContain('Run `pnpm dev`.');
  });

  it('picks the folder for each style and language', () => {
    expect(scaffoldDemo({ style: 'imperative' }).read('src/main.ts')).toContain("'imperative'");
    expect(scaffoldDemo({ lang: 'js' }).read('src/main.jsx')).toContain("'js'");
    expect(() => scaffoldDemo({ style: 'imperative', lang: 'js' })).toThrow('no imperative / js variant');
  });

  it('keeps the agent files only when ai is on', () => {
    const off = scaffoldDemo({ ai: false });
    expect(off.exists('AGENTS.md')).toBe(false);
    expect(off.exists('.cursor')).toBe(false);
    expect(off.read('README.md')).not.toContain('AGENTS.md');
    const on = scaffoldDemo({ ai: true });
    expect(on.exists('AGENTS.md')).toBe(true);
    expect(on.exists('.cursor/rules/motifjs.mdc')).toBe(true);
    expect(on.read('README.md')).toContain('See AGENTS.md.');
    expect(on.read('README.md')).not.toMatch(/@if|@endif/);
  });

  it('adds the devtools dependency and mount line only when devtools is on', () => {
    const off = scaffoldDemo({ devtools: false });
    expect(off.read('src/main.tsx')).not.toContain('devtools');
    expect(JSON.parse(off.read('package.json')).devDependencies).toEqual({ vite: '^8.3.2' });
    const on = scaffoldDemo({ devtools: true });
    expect(on.read('src/main.tsx')).toContain("import('@motifx-community/devtools')");
    expect(JSON.parse(on.read('package.json')).devDependencies).toEqual({ '@motifx-community/devtools': '^0.2.0', vite: '^8.3.2' });
  });

  it('applies a template option to code blocks, files and scripts', () => {
    const routed = scaffoldDemo({ router: true });
    expect(routed.read('src/main.tsx')).toContain('app.useRouter({ routes });');
    expect(routed.read('src/main.tsx')).not.toContain("app.run('#app');");
    expect(routed.exists('src/routes.ts')).toBe(true);
    const plain = scaffoldDemo({ router: false, theme: 'dark' });
    expect(plain.read('src/main.tsx')).toContain("app.run('#app');");
    expect(plain.read('src/main.tsx')).not.toContain('routes');
    expect(plain.read('src/main.tsx')).toContain("dataset.theme = 'dark'");
    expect(plain.exists('src/routes.ts')).toBe(false);
    expect(JSON.parse(plain.read('package.json')).scripts).toEqual({ dev: 'vite', theme: 'echo dark' });
  });

  it('leaves no marker lines behind', () => {
    for (const choices of [{}, { router: false, devtools: true, theme: 'dark', ai: true }]) {
      const app = scaffoldDemo(choices);
      expect(app.read('src/main.tsx')).not.toMatch(/@if|@else|@endif/);
    }
  });
});

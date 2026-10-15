import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readBundledRegistry } from '../src/registry.js';
import { scaffoldProject, templatesRoot, tokensFor } from '../src/scaffold.js';
import { readManifest, type Choices } from '../src/template.js';

/**
 * Scaffolds every variant of every bundled template into the OS temp dir and
 * runs the project's own pipeline with npm: install, then whichever of the
 * lint, typecheck, test and build scripts the project has. Slow and
 * network-bound, so it only runs when CREATE_MOTIFJS_IT=1 is set
 * (`npm run test:it`); plain `npm test` skips it.
 */

const enabled = process.env.CREATE_MOTIFJS_IT === '1';
const TIMEOUT = 15 * 60 * 1000;
const SCRIPTS = ['lint', 'lint:jsx', 'typecheck', 'test', 'build'];

const roots: string[] = [];
afterAll(() => {
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

function npm(args: string[], cwd: string): { status: number | null; out: string } {
  const options = {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
    maxBuffer: 64 * 1024 * 1024,
  } as const;
  // npm is a .cmd shim on Windows: run the whole fixed command through a shell there.
  const result =
    process.platform === 'win32'
      ? spawnSync(['npm', ...args].join(' '), { ...options, shell: true })
      : spawnSync('npm', args, options);
  return { status: result.status, out: `${result.stdout ?? ''}\n${result.stderr ?? ''}` };
}

const cases = readBundledRegistry().templates.flatMap(({ name }) => {
  const dir = path.join(templatesRoot(), name);
  const manifest = readManifest(dir);
  return manifest.languages.flatMap((lang) =>
    manifest.styles.map((style, index) => {
      const extras = lang === 'ts' && index === 0;
      const choices: Choices = { lang, style, ai: extras, devtools: extras };
      for (const option of manifest.options) choices[option.id] = option.default;
      return { name, dir, manifest, choices };
    }),
  );
});

describe.skipIf(!enabled)('scaffolded projects pass their own pipeline (npm)', () => {
  for (const { name, dir: templateDir, manifest, choices } of cases) {
    const label = `${name} ${choices.style}/${choices.lang}${choices.ai ? ' +ai' : ''}${choices.devtools ? ' +devtools' : ''}`;
    it(
      label,
      () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), `create-motifjs-it-${name}-`));
        roots.push(root);
        const dir = path.join(root, 'app');
        scaffoldProject({ templateDir, manifest, choices, targetDir: dir, tokens: tokensFor(`it-${name}-app`, 'npm') });

        const install = npm(['install', '--no-audit', '--no-fund'], dir);
        expect(install.status, `npm install failed:\n${install.out.slice(-4000)}`).toBe(0);

        const scripts = (JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as { scripts?: Record<string, string> }).scripts ?? {};
        for (const script of SCRIPTS.filter((s) => s in scripts)) {
          const run = npm(['run', script], dir);
          expect(run.status, `npm run ${script} failed:\n${run.out.slice(-6000)}`).toBe(0);
          if (script.startsWith('lint')) expect(run.out).not.toMatch(/MJX\d{3}/);
        }
      },
      TIMEOUT,
    );
  }
});

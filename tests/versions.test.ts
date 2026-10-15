import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { templatesRoot } from '../src/scaffold.js';
import { MOTIFX_VERSION } from '../src/versions.js';

/**
 * The @motifx version is kept in exactly one place (src/versions.ts); every
 * template writes it as the {{motifxVersion}} token. This test fails the
 * moment a template pins a literal version of its own, so the final-release
 * bump stays a one-line change.
 */

function collectPackageJsons(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectPackageJsons(full, found);
    else if (entry.name === 'package.json') found.push(full);
  }
  return found;
}

describe('the pinned @motifx version', () => {
  it('is a plain semver (prerelease allowed)', () => {
    expect(MOTIFX_VERSION).toMatch(/^\d+\.\d+\.\d+(-[\w.]+)?$/);
  });

  it('is the {{motifxVersion}} token in every template dependency', () => {
    const packageJsons = collectPackageJsons(templatesRoot());
    expect(packageJsons.length).toBeGreaterThan(0);
    const offences: string[] = [];
    for (const file of packageJsons) {
      const pkg = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Record<string, string>>;
      for (const section of ['dependencies', 'devDependencies'] as const) {
        for (const name of ['@motifx/core', '@motifx/compiler']) {
          const value = pkg[section]?.[name];
          if (value !== undefined && value !== '{{motifxVersion}}') {
            offences.push(`${file} ${section}.${name} = ${value}`);
          }
        }
      }
      // A peer range is allowed (libraries), but it must cover the pinned major.
      const peer = pkg.peerDependencies?.['@motifx/core'];
      if (peer !== undefined) {
        const major = MOTIFX_VERSION.split('.')[0];
        expect(peer, `${file} peerDependencies.@motifx/core`).toMatch(new RegExp(`^\\^${major}\\.`));
      }
    }
    expect(offences, `templates must use the {{motifxVersion}} token:\n${offences.join('\n')}`).toEqual([]);
  });
});

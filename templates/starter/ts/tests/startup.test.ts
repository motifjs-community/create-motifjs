import type { Application } from '@motifx/core';
import { afterEach, expect, it } from 'vitest';
import { createApp } from '../src/app';

// A file of its own: no other test has loaded the settings page here, as on a fresh page load.
let app: Application;
let host: HTMLElement;

afterEach(async () => {
  await app.dispose();
  host.remove();
  localStorage.clear();
});

it('applies the stored theme and density at start, before the settings page is opened', async () => {
  localStorage.setItem('settings', JSON.stringify({ theme: 'dark', density: 'compact' }));
  host = document.createElement('div');
  document.body.appendChild(host);
  app = createApp();
  app.run(host);
  await Promise.resolve();

  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(document.documentElement.dataset.density).toBe('compact');
});

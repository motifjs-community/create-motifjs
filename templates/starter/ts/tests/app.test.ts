import type { Application } from '@motifx/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

let app: Application;
let host: HTMLElement;

const tick = () => Promise.resolve();
// A navigation or a branch switch disposes the old content first, which takes a few timer turns.
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const heading = () => host.querySelector('h1')?.textContent?.trim();
const activeLink = () => host.querySelector('.nav a.active')?.textContent?.trim();
const badges = () => Array.from(host.querySelectorAll('.nav .badge'), (el) => el.textContent);
const rowTitles = () => Array.from(host.querySelectorAll('.row b span'), (el) => el.textContent);
const titleField = () => host.querySelector<HTMLInputElement>('.editor__title');
const toolbarButton = (text: string) =>
  Array.from(host.querySelectorAll<HTMLButtonElement>('.toolbar button')).find((b) => b.textContent?.trim() === text)!;

function type(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

async function open(path: string) {
  await app.navigate(path);
  await tick();
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.density;
  host = document.createElement('div');
  document.body.appendChild(host);
  app = createApp();
  app.run(host);
});

afterEach(async () => {
  await app.dispose();
  host.remove();
});

describe('navigation', () => {
  it('opens the notes folder from the root address', async () => {
    await open('/');
    expect(location.pathname).toBe('/notes');
    expect(host.querySelector('.list__head h2')?.textContent).toBe('All notes');
    expect(rowTitles()).toHaveLength(5);
    expect(badges()).toEqual(['5', '2', '2']);
    expect(activeLink()).toMatch(/^All notes/);
  });

  it('shows the pinned and archived folders', async () => {
    await open('/pinned');
    expect(rowTitles()).toEqual(['Release checklist', 'Binding rules']);
    expect(activeLink()).toMatch(/^Pinned/);

    await open('/archive');
    expect(rowTitles()).toHaveLength(2);
    expect(host.querySelector('.list__head h2')?.textContent).toBe('Archive');
  });

  it('opens a note inside its folder and marks its row', async () => {
    await open('/notes/2');
    expect(titleField()?.value).toBe('Binding rules');
    expect(host.querySelector('.row.active b span')?.textContent).toBe('Binding rules');
    expect(activeLink()).toMatch(/^All notes/);
  });

  it('loads the settings page on demand', async () => {
    await open('/settings');
    expect(heading()).toBe('Settings');
    expect(activeLink()).toBe('Settings');
    expect(host.querySelector('.list')).toBeNull();
    // Hooks swallow errors (MJX122): an empty section is the only symptom, so the text itself is checked.
    expect(host.textContent).toContain('Built with MotifJS on @motifx-community/design-system');
  });

  it('shows the not-found page inside the frame', async () => {
    await open('/nowhere');
    expect(heading()).toBe('Page not found');
    expect(host.textContent).toContain('/nowhere');
    expect(host.querySelector('.side')).not.toBeNull();
  });

  it('says so when a note does not exist', async () => {
    await open('/notes/99');
    expect(host.querySelector('.placeholder')?.textContent).toContain('There is no note with this id');
  });
});

describe('editing', () => {
  it('creates an empty note and opens it', async () => {
    await open('/pinned');
    host.querySelector<HTMLButtonElement>('.list__head button')!.click();
    await settle();

    expect(location.pathname).toBe('/notes/8');
    expect(titleField()?.value).toBe('');
    expect(document.activeElement).toBe(titleField());
    expect(rowTitles()[2]).toBe('Untitled');
    expect(badges()[0]).toBe('6');
  });

  it('writes the title and text through to the row', async () => {
    await open('/notes/5');
    type(titleField()!, 'Grocery run, Saturday');
    type(host.querySelector<HTMLTextAreaElement>('.editor__body')!, 'Coffee beans\nLemons');
    await tick();

    expect(host.querySelector('.row.active b span')?.textContent).toBe('Grocery run, Saturday');
    expect(host.querySelector('.row.active p')?.textContent).toBe('Coffee beans');
    expect(rowTitles()[2]).toBe('Grocery run, Saturday');
    expect(host.querySelector('.meta .saved')?.textContent?.trim()).toBe('Saved');
  });

  it('pins and unpins from the toolbar', async () => {
    await open('/notes/3');
    toolbarButton('Pin').click();
    await settle();
    expect(toolbarButton('Pinned')).toBeDefined();
    expect(badges()[1]).toBe('3');
    expect(rowTitles()[0]).toBe('Weekly review');

    toolbarButton('Pinned').click();
    await settle();
    expect(badges()[1]).toBe('2');
  });

  it('archives a note into the archive folder and restores it', async () => {
    await open('/notes/3');
    toolbarButton('Archive').click();
    await settle();
    expect(location.pathname).toBe('/archive/3');
    expect(badges()).toEqual(['4', '2', '3']);
    expect(host.querySelector('.list__head h2')?.textContent).toBe('Archive');

    toolbarButton('Restore').click();
    await settle();
    expect(location.pathname).toBe('/notes/3');
    expect(badges()).toEqual(['5', '2', '2']);
  });

  it('deletes a note after an inline confirmation', async () => {
    await open('/notes/5');
    toolbarButton('Delete').click();
    await settle(); // a branch switch waits for the old branch to be disposed
    expect(host.querySelector('.confirm')?.textContent).toContain('for good');

    toolbarButton('Cancel').click();
    await settle();
    expect(host.querySelector('.confirm')).toBeNull();

    toolbarButton('Delete').click();
    await settle();
    host.querySelector<HTMLButtonElement>('.toolbar .danger.accent')!.click();
    await settle();
    expect(location.pathname).toBe('/notes');
    expect(rowTitles()).toHaveLength(4);
    expect(badges()[0]).toBe('4');
  });

  it('searches within the open folder', async () => {
    await open('/notes');
    type(host.querySelector<HTMLInputElement>('.search input')!, 'grocery');
    await tick();
    expect(rowTitles()).toEqual(['Grocery run']);

    type(host.querySelector<HTMLInputElement>('.search input')!, 'nothing like this');
    await tick();
    expect(rowTitles()).toEqual([]);
    expect(host.querySelector('.list__empty')?.textContent).toContain('No note matches');
  });
});

describe('settings', () => {
  it('writes theme and density to <html> and remembers them', async () => {
    await open('/settings');
    const choice = (text: string) =>
      Array.from(host.querySelectorAll<HTMLButtonElement>('.seg button')).find((b) => b.textContent?.trim() === text)!;
    choice('Dark').click();
    choice('Compact').click();
    await tick();

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.density).toBe('compact');
    expect(choice('Dark').getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('settings')!)).toEqual({ theme: 'dark', density: 'compact' });

    choice('System').click();
    await tick();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('empties the archive from the settings page', async () => {
    await open('/settings');
    const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Empty archive')!;
    expect(button.disabled).toBe(false);
    button.click();
    await tick();
    expect(button.disabled).toBe(true);
    expect(badges()[2]).toBe('0');
  });
});

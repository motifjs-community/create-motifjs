import { ComponentBase } from '@motifx/core';
import { afterEach, expect, it } from 'vitest';
import { Counter, Greeting, MessageBox } from '../src/App';

/** Reactive updates flush on a microtask; await this before asserting on the DOM. */
const tick = () => Promise.resolve();

afterEach(() => {
  document.body.innerHTML = '';
});

it('renders all three component styles and reacts to clicks', async () => {
  const host = (
    <main>
      <Counter />
      <Greeting name="Test" />
      <MessageBox />
    </main>
  ) as unknown as ComponentBase;
  host.build();
  document.body.appendChild(host.element as Node);
  await tick();

  const text = () => document.body.textContent ?? '';
  expect(text()).toContain('Count: 0');
  expect(text()).toContain('Hi Test!');
  expect(text()).toContain('Click me');

  const buttons = Array.from(document.body.querySelectorAll('button'));
  const plus = buttons.find((b) => b.textContent === '+1')!;
  const likes = buttons.find((b) => b.textContent!.startsWith('likes:'))!;
  const msg = buttons.find((b) => b.textContent === 'Click me')!;

  plus.click();
  likes.click();
  msg.click();
  await tick();

  expect(text()).toContain('Count: 1');
  expect(text()).toContain('likes: 1');
  expect(text()).toContain('Hello from MotifJS');

  await host.dispose();
  expect(host.isDisposed).toBe(true);
});

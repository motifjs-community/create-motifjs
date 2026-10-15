import { reactive } from '@motifx/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Greeting } from '../src';
import { mount, tick, trackComponents } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Greeting', () => {
  it('renders a static name', async () => {
    const c = mount(new Greeting({ name: 'Ada' }));
    await tick();
    expect(c.element.classList.contains('mx-greeting')).toBe(true);
    expect(c.element.querySelector('.mx-greeting__text')!.textContent).toBe('Hello, Ada!');
    await c.dispose();
  });

  it('follows a getter name', async () => {
    const user = reactive({ name: 'Ada' });
    const c = mount(new Greeting({ name: () => user.name }));
    await tick();
    user.name = 'Grace';
    await tick();
    expect(c.element.querySelector('.mx-greeting__text')!.textContent).toBe('Hello, Grace!');
    await c.dispose();
  });

  it('counts presses and calls onGreet', async () => {
    const onGreet = vi.fn();
    const c = mount(new Greeting({ name: 'Ada', onGreet }));
    const button = c.element.querySelector('button')!;
    button.click();
    button.click();
    await tick();
    expect(c.count).toBe(2);
    expect(button.textContent).toBe('Greeted 2 times');
    expect(onGreet).toHaveBeenCalledWith('Ada');
    await c.dispose();
  });

  it('works from JSX', async () => {
    const host = mount(new Greeting({ name: 'outer' }));
    const inner = (<Greeting name="JSX" />) as unknown as Greeting;
    host.controls.add(inner);
    await tick();
    expect(inner.element.textContent).toContain('Hello, JSX!');
    await host.dispose();
  });

  it('leaves no live components after 100 mount/dispose cycles', async () => {
    const tracker = trackComponents();
    try {
      const before = tracker.alive;
      for (let i = 0; i < 100; i++) {
        const c = mount(new Greeting({ name: `n${i}` }));
        c.element.querySelector('button')!.click();
        await c.dispose();
      }
      expect(tracker.alive).toBe(before);
    } finally {
      tracker.stop();
    }
  });
});

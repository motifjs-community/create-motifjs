import { Component, reactive } from '@motifx/core';

// Class component: reactive fields, view() runs ONCE; mutations patch the bound nodes.
export class Counter extends Component<HTMLDivElement> {
  state = reactive({ count: 0 });
  override view() {
    return (
      <>
        <p>Count: {this.state.count}</p>
        <button onclick={() => this.state.count++}>+1</button>
      </>
    );
  }
}

// Function component: closure state, same reactivity, no class.
export function Greeting(props: { name: string }) {
  const s = reactive({ likes: 0 });
  return (
    <p>
      Hi {props.name}! <button onclick={() => s.likes++}>likes: {s.likes}</button>
    </p>
  );
}

// Options API: a plain object with el/data/view — handy for generated or data-driven parts.
export const MessageBox = () => ({
  el: 'p' as const,
  data: reactive({ msg: 'Click me' }),
  view() {
    return <button onclick={() => (this.data.msg = 'Hello from MotifJS')}>{this.data.msg}</button>;
  },
});

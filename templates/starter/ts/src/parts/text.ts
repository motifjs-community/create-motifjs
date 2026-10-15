import { ComponentBase, motifComponent } from '@motifx/core';

/** A static text node: what the compiler emits for literal text in JSX (`_mc('text', …)`). */
export function text(value: string): ComponentBase {
  return motifComponent('text', (node: ComponentBase) => node.setText(value));
}

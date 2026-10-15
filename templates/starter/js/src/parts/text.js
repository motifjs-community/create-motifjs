import { motifComponent } from '@motifx/core';

/** A static text node: what the compiler emits for literal text in JSX (`_mc('text', …)`). */
export function text(value) {
  return motifComponent('text', (node) => node.setText(value));
}

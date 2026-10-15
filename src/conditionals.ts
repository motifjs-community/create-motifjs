import { evaluate, type Choices } from './template.js';

const MARKER_RE = /^\s*(?:\/\/|#|\/\*|<!--|\{\/\*)\s*@(if|else|endif)\b\s*(.*?)\s*(?:\*\/\}|\*\/|-->)?\s*$/;

interface Frame {
  line: number;
  parentActive: boolean;
  active: boolean;
  seenElse: boolean;
}

export function renderConditionals(content: string, choices: Choices, file: string): string {
  if (!content.includes('@if') && !content.includes('@else') && !content.includes('@endif')) return content;
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const out: string[] = [];
  const stack: Frame[] = [];
  const active = () => stack.length === 0 || stack[stack.length - 1].active;

  lines.forEach((line, index) => {
    const match = MARKER_RE.exec(line);
    if (!match) {
      if (active()) out.push(line);
      return;
    }
    const [, keyword, expression] = match;
    const at = `${file}:${index + 1}`;
    if (keyword === 'if') {
      if (expression === '') throw new Error(`${at}: @if needs a condition`);
      const parentActive = active();
      let result: boolean;
      try {
        result = evaluate(expression, choices);
      } catch (error) {
        throw new Error(`${at}: ${(error as Error).message}`);
      }
      stack.push({ line: index + 1, parentActive, active: parentActive && result, seenElse: false });
    } else if (keyword === 'else') {
      const frame = stack[stack.length - 1];
      if (!frame) throw new Error(`${at}: @else without @if`);
      if (frame.seenElse) throw new Error(`${at}: second @else for the @if on line ${frame.line}`);
      frame.seenElse = true;
      frame.active = frame.parentActive && !frame.active;
    } else {
      if (!stack.pop()) throw new Error(`${at}: @endif without @if`);
    }
  });

  if (stack.length > 0) throw new Error(`${file}:${stack[stack.length - 1].line}: @if without @endif`);
  return out.join(eol);
}

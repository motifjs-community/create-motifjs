# {{name}}

{{name}} is an app built with **MotifJS** (`@motifx/core`), the fine-grained reactive UI framework
without a virtual DOM. This is the `minimal` template from `create-motifjs`: a counter page that
shows all three component styles — class, function and Options API — in about twenty lines
(`src/App.tsx`), with tests, lint and CI already wired.

```bash
{{pmInstall}}
{{pmRun}} dev     # dev server
{{pmRun}} check   # typecheck + motif-lint + tests + build
```

## How it works

`view()` runs **once**. JSX is compiled by `@motifx/compiler` into bindings that patch exactly the
text node or attribute that depends on a reactive field — there is no re-render, no diffing. So
`{this.state.count}` stays live forever, while a value computed outside a getter is frozen at
build time. When unsure what an expression compiles to, ask the compiler:
`npx motif-explain src/App.tsx`.

## First three changes

1. **Add a component.** New file in `src/`, export a class
   (`class Clock extends Component<HTMLDivElement> { state = reactive({...}); override view() {...} }`),
   drop `<Clock />` into `Root` in `src/main.tsx`. Mutate `this.state` — the DOM follows.
2. **Add a service.** App-wide state lives in DI, not in props:

   ```ts
   // src/services/todo.ts
   import { Injectable, reactive } from '@motifx/core';

   @Injectable({ lifetime: 'singleton' })
   export class TodoService {
     state = reactive({ items: [] as { id: number; text: string }[] });
     add(text: string) {
       this.state.items.push({ id: Date.now(), text });
     }
   }
   ```

   Any class component reaches it with `this.getService(TodoService)` and binds to its reactive
   state. Props stay for what belongs to the parent/child relation (which item, which variant);
   app-wide concerns come from DI instead of being threaded down three levels.
3. **Write a test.** Copy `tests/app.test.tsx`: build the component, append `element`, await a
   microtask (`await Promise.resolve()`), assert, dispose. JSX works in tests because Vitest runs
   through `vite.config.ts`.

## Scripts

| Command | What it does |
|---|---|
| `{{pmRun}} dev` | Vite dev server |
| `{{pmRun}} build` | production build to `dist/` |
| `{{pmRun}} test` | Vitest + jsdom |
| `{{pmRun}} typecheck` | `tsc --noEmit` |
| `{{pmRun}} lint:jsx` | `motif-lint` (type-aware MotifJS checks) |
| `{{pmRun}} check` | all of the above plus the build |

## Coming from React / Vue

- **No re-render.** `state = reactive({...})`; mutate fields and only the bound DOM node changes.
- **DOM names.** `class` and `onclick`, not `className` and `onClick`.
- **`ref` gives the component**, not a DOM node; the node is `ref.element`.
- **Hiding keeps state.** `<Panel x-wait={() => !open} />` keeps the instance;
  `{open && <Panel/>}` builds a fresh one on every show.

More: [AGENTS.md](AGENTS.md) and https://motifjs.com/llms.txt

# {{name}} — agent notes

## What this is

A MotifJS (`@motifx/core` + `@motifx/compiler`) app scaffolded from `create-motifjs`'s `minimal`
template. `src/App.tsx` shows the three component styles (class, function, Options API);
`src/main.tsx` builds the one `Application` and mounts the root.

MotifJS is **not** React, Vue or Solid. There is no virtual DOM, no re-render loop and no hooks;
JSX compiles to fine-grained bindings that patch single DOM nodes.

## Build / test / lint commands

- `npm run dev`: dev server.
- `npm test`: Vitest + jsdom, files in `tests/`. JSX works because Vitest uses `vite.config.ts`.
- `npm run typecheck`: `tsc --noEmit`.
- `npm run lint:jsx`: `motif-lint` (type-aware; a finding is a real contract violation).
- `npm run build`: production build.
- `npm run check`: all of the above.
- `npx motif-explain src/App.tsx`: prints, per JSX expression, the real lowered call, its
  reactivity class and its dependencies. Use it whenever a binding seems frozen.

## Build setup — do not "clean up"

`vite.config.ts` keeps JSX away from esbuild so `@motifx/compiler` can lower it to bindings. On
Vite 7 and older that is the line `esbuild: { jsx: 'preserve' }`; on Vite 8 (this project) the
plugin runs first (`enforce: 'pre'`) and lowers the JSX before Vite's own transform sees it. If esbuild or tsc ever compiles the JSX first (plugin removed, `jsx`
changed in `tsconfig.json`), the output is React-style `createElement` calls, nothing binds and
nothing works.

## MotifJS ground rules (short)

1. `view()` and function components run **once**; reactive reads must be fields (`{state.n}`) or
   getters (`{() => a + b}`). A local read outside a getter is frozen at build time.
2. Attributes take a value or a getter: `disabled={() => state.busy}` is live, a plain object or
   string is static.
3. Lists need object items and a stable `key`; rows are matched by the item object.
4. Show/hide with `x-wait`/`x-display` (keeps the instance and its state); `{cond && <X/>}`
   rebuilds on every show — use it only when that dispose is the point.
5. Never declare a `const` inside a block-bodied arrow in a JSX child and return a ternary from it
   (`MJX001`, `ReferenceError` at runtime). Expression-bodied arrows or named helpers.
6. Root element comes from the generic: `class X extends Component<HTMLDivElement>`.
7. Props are the normal way to hand data from parent to child (`Component<HTMLDivElement, Props>`,
   read via `this.props`; JSX children arrive as `this.childs`). App-wide concerns (session, API,
   settings) are resolved from DI instead of being threaded down. The component tree is a live
   object graph: `this.parent`, `this.controls.items`, `this.siblings.*`,
   `this.$(sel).fromComponent()` and `ref` reach any component, and its public fields and methods
   are its contract.
8. Lifecycle: fetch in `onConfig`, touch the live DOM in `onMounted`, clean up in `onDisposing`
   or via `this.motif.setDisposable`.
9. Event handlers are `(e) => …` or `(sender, e) => …`; return `{ cancel: true }` to prevent
   default. One modifier per JSX attribute (`onsubmit:prevent`).
10. Two-way input binding: `<input x-model={() => state.q} />`.
11. Never leave an `effect()` return value unregistered in a component; use `this.bindings.watch`.
12. Async after dispose: `this.using(promise, cb)` or `await this.doWork(promise)`.
13. `this.controls.add(<div/>)` inserts immediately; there is no flush to await.
14. Errors in hooks/handlers/effects do not propagate; they are reported as coded `MotifError`s
    (`MJX122`/`MJX123`/`MJX208`) to `console.error` and `errorHandler.addListener`.

Full rules: https://motifjs.com/llms.txt

## Habits to unlearn (summary)

| Habit | MotifJS |
|---|---|
| `useState`, hooks, re-render on change | `reactive({...})`; mutate fields, the bound node updates |
| `render()` runs many times | `view()` runs once; values outside getters freeze |
| `className`, `onClick`, `htmlFor` | `class`, `onclick`, `for` |
| `useEffect` + cleanup | `this.bindings.watch(fn)` (auto-disposed) or registered `effect()` |
| `ref` is a DOM node | `ref` is the component; the node is `ref.element` |
| Context / Redux / Pinia | built-in DI: `getService(T)` / `inject(T)` with reactive service state |
| `<Link>`, `useNavigate`, `<Outlet>` | `<a rel="router">`, `this.context.navigate()`, `<RouterView/>` |
| Unmount is free | timers/sockets/effect stops go through `this.motif.setDisposable(fn)` |

## Where to look

- `src/App.tsx`: the three component styles — start here
- `src/main.tsx`: application bootstrap (`Application.CreateBuilder().build().run('#app', …)`)
- `tests/app.test.tsx`: the test pattern (build, append, `await Promise.resolve()`, assert, dispose)
- `vite.config.ts`: compiler plugin + Vitest config in one file

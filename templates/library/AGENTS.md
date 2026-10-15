# {{name}} — agent notes

## What this is

A MotifJS (`@motifx/core`) component library, scaffolded by `create-motifjs`. JSX is compiled by
`@motifx/compiler` at build time; the published `dist/` contains plain JavaScript and imports
`@motifx/core` as a peer dependency.

## Build / test / lint commands

- `npm test`: Vitest + jsdom, files in `tests/`. JSX works in tests because Vitest uses `vite.config.ts`.
- `npm run typecheck`: `tsc --noEmit` over `src`, `tests` and `examples`.
- `npm run lint:jsx`: `motif-lint`, reports `MJX005` (ternary passed to a prop that is not `Bind<T>`).
- `npm run build`: Vite library build to `dist/index.js`, then `.d.ts` files from `tsconfig.build.json`.
- `npm run dev` / `npm run example:build`: the demo in `examples/basic`, which imports the package source.
- `npm run check`: all of the above, in CI order.
- `npx motif-explain src/Greeting.tsx`: prints what every JSX expression compiles to (the real
  lowered call, its reactivity class, its dependencies). Use it whenever a binding seems frozen.

## Build setup — do not "clean up"

`vite.config.ts` keeps JSX away from esbuild so `@motifx/compiler` can lower it to bindings. On
Vite 7 and older that is the line `esbuild: { jsx: 'preserve' }`; on Vite 8 (this project) the
plugin runs first (`enforce: 'pre'`) and lowers the JSX before Vite's own transform sees it. If esbuild or tsc ever compiles the JSX first (plugin removed,
`jsx` changed in `tsconfig.json`), the output is React-style `createElement` calls, nothing binds
and nothing works.

## MotifJS ground rules (short)

- `view()` runs once; reactive reads must be fields (`{state.n}`) or getters (`{() => a + b}`).
- `class`/`onclick`, not `className`/`onClick`.
- Lists need object items and a stable `key`; rows match by object identity.
- `x-wait` keeps state; `{cond && <X/>}` rebuilds the component on every show.
- `ref` gives the component; the element is `ref.element`.
- External resources (timers, observers, third-party instances) go to `this.motif.setDisposable`.
- The component tree is a live object graph: `parent`, `controls.items`, `siblings.*`,
  `$(sel).fromComponent()` and `ref` reach any component; its public fields and methods are its
  contract (this library's `Greeting.count` is read that way).
- Reactive updates flush on a microtask: `await Promise.resolve()` in tests before asserting.

Full rules: https://motifjs.com/llms.txt

## Thinking in Motif (short)

- A component is a long-lived object that owns real DOM, in all three forms (class, function, Options
  API). `view()` hands it a template once; from then on reactivity and `controls` manage it.
- Communication is chosen by scope. Props are the normal way to hand data from parent to child
  (which item, which variant, which slot, a live reactive object). App-wide concerns are resolved
  from DI by the component that needs them, not threaded down through props. A callback prop
  reports a choice from a small reusable part.
- Components are objects: reach any one through `parent`, `controls`, `siblings`,
  `$(selector).fromComponent()` or a `ref`, and use its public members.
- One reactive object per entity for the life of the screen: fill it in place when data arrives,
  `push`/`splice` lists. Replacing an object or array is a deliberate "rebuild everything bound to it".
- Split components for own state and lifetime, reuse or list rows, never by size and never down to
  atoms.

Full text: the motifjs skill, `references/thinking-in-motif.md`.

## Habits to unlearn (summary)

| Habit | Here |
|---|---|
| `useState` / hooks / re-render | `reactive({...})`; mutate fields, the bound node updates |
| `render()` runs many times | `view()` runs once; values outside getters freeze |
| `useEffect` + cleanup | `this.bindings.watch(fn)` (auto-disposed) |
| `ref` is a DOM node | `ref` is the component; the node is `ref.element` |
| Context / Redux | built-in DI: `getService(T)` / `inject(T)` with reactive service state |

## Project-specific pitfalls

- In a class component the root element comes from the generic (`Component<HTMLDivElement>`).
  `view()` returns the root's content; returning another `<div>` nests two divs. Root classes and
  attributes are set in `onConfigured`.
- Every prop that can change is typed `Bind<T>` and read with `read(this.props.x)` inside a getter.
  Reading `this.props.x` directly breaks when the consumer passes `() => value` or a ternary.
- Callback props must not be named after DOM events (`onChange`, `onSelect`, `onInput`…): on a component
  tag they become listeners on the root and never reach `this.props`. Use `onGreet`, `onValueChange`.
- `@motifx/core` must stay external in `vite.config.ts`. Bundling it gives the consumer two reactivity
  engines and nothing updates.
- `noImplicitOverride` is on: lifecycle methods and `view()` need `override`.
- Do not use `options`, `ref`, `key`, `transition`, `childs` or lifecycle names as prop names.

## Where to look

- `src/index.ts`: the public API, named exports only
- `src/Greeting.tsx`: example component showing the prop contract
- `tests/helpers.ts`: `mount`, `tick`, `trackComponents` (live component counter for leak tests)
- `examples/basic/`: standalone demo, deployable to GitHub Pages

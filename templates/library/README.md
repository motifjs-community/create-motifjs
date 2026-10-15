# {{name}}

{{name}} is a component library for **MotifJS** (`@motifx/core`), the fine-grained reactive UI
framework without a virtual DOM. It builds to plain JavaScript plus `.d.ts` files, so consumers
need `@motifx/compiler` only for their own JSX.

```bash
{{pmInstall}}
{{pmRun}} dev     # the demo in examples/basic, running against the source
{{pmRun}} check   # typecheck + motif-lint + tests + build + example build
```

## First three changes

1. **Rename the component.** `src/Greeting.tsx` shows the prop contract (`Bind<T>` + `read()`);
   copy it to `src/YourThing.tsx`, rename the class and the `mx-greeting` classes, and export it
   from `src/index.ts`. Delete `Greeting` once your own component works.
2. **Add a prop.** Anything that can change after mount is typed `Bind<T>` and read with
   `read(this.props.x)` inside a getter — then callers may pass a value or `() => state.x` and the
   DOM follows. Callbacks get domain names (`onGreet`), never DOM event names (`onChange`).
3. **Write a test.** Copy a case from `tests/Greeting.test.tsx`: `mount()`, `await tick()`, assert
   on the element, `await c.dispose()`. Keep the leak test green — 100 mount/dispose cycles must
   return the live-component count to its baseline.

## What a consumer sees

```tsx
import { Application, reactive } from '@motifx/core';
import { Greeting } from '{{name}}';

const user = reactive({ name: 'Ada' });

function App() {
  return (
    <main>
      <input x-model={() => user.name} />
      <Greeting name={() => user.name} onGreet={(n) => console.log('greeted', n)} />
    </main>
  );
}

Application.CreateBuilder().build().run('#app', <App />);
```

`@motifx/core` is a peer dependency, so the app and this package share one copy of the reactivity
engine. The published `dist/` contains compiled JavaScript — JSX is lowered to bindings at build
time by `@motifx/compiler`.

## Concepts

**Props that can change are `Bind<T>`.** `name` accepts a plain string or a getter. With a getter
the text follows the caller's state; nothing re-renders, only the text node changes.

**Callbacks have domain names.** `onGreet` instead of `onClick`: on a component tag, a DOM event
name becomes a listener on the root element and is never passed to the component.

**The root element is the caller's to style.** `class`, `style`, `id`, `aria-*` and `data-*`
written on `<Greeting>` land on its root `<div class="mx-greeting">`.

## Coming from React / Vue

- **No re-render.** `<Greeting name={user.name} />` passes the value once. Pass
  `name={() => user.name}` to keep it live; the component reads it with `read()` inside a binding.
- **`onclick`, not `onClick`.** DOM names are lowercase, and `class` replaces `className`.
- **`ref` gives the component.** `ref={(g) => …}` receives the instance; its DOM node is
  `g.element`.
- **Hiding keeps state.** `<Greeting x-wait={() => !open} />` keeps the press count while hidden;
  `{open && <Greeting />}` creates a fresh one each time.

## Examples

`examples/basic` is a Vite app that imports the package by name, aliased to the source — it always
runs against the current code without a build step. `{{pmRun}} dev` serves it,
`{{pmRun}} example:build` builds it, and `.github/workflows/pages.yml` deploys it to GitHub Pages
once Pages is enabled for the repository.

## Publishing

`npm publish` runs `prepublishOnly` → `check` first, so a broken build or a lint finding blocks the
release. For a scoped name the `publishConfig.access: "public"` field in `package.json` is already
set. Check the tarball with `npm pack --dry-run` before the first release.

## License

[MIT](LICENSE)

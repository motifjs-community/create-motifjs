# {{name}}: rules for coding agents

This is a MotifJS app (`@motifx/core` + `@motifx/compiler`) written in TypeScript and JSX. MotifJS has no
virtual DOM and no re-render: the compiler turns every JSX element into a live component and every
dynamic expression into a binding that patches one node. Full rules: https://motifjs.com/llms.txt

## Commands

- `{{pmRun}} dev`: dev server. `{{pmRun}} build`: production build.
- `{{pmRun}} test`: Vitest + jsdom, files in `tests/`.
- `{{pmRun}} typecheck`: `tsc --noEmit`.
- `{{pmRun}} lint`: `motif-lint`; every finding is a real contract violation.
- `{{pmRun}} check`: typecheck, lint, tests and build. Run it before you call a change done.
- `npx motif-explain src/pages/NotePage.tsx`: prints what each JSX expression compiles to, whether
  it is live or static and what it depends on. Use it when a value does not update.

## Layout

- `src/services/`: domain state and operations (`NotesService`, `SettingsService`), `@Injectable` singletons.
- `src/layouts/`: `MainLayout` (sidebar + outlet) and `NotesLayout` (one folder: list pane, search box, note
  outlet). `src/pages/`: `NotePage` (the editor), `NoteEmptyPage`, `SettingsPage` (loaded on demand),
  `NotFoundPage`. `src/parts/NoteRow.tsx`: one row of the list. Pages and layouts are classes, small parts are
  functions.
- `src/routes.ts`: the route table. `src/app.ts`: builds the `Application`. `src/main.ts`: mounts it.
- `tests/`: service tests and app tests that run the real router in jsdom.

## Styling

- The look comes from `@motifx-community/design-system`. `src/main.ts` imports its `styles.css` first (reset,
  fonts, tokens, themes, user preferences, base styles), then `src/styles.css`.
- `src/styles.css` uses tokens only: every color, size, radius, shadow, font and duration is a `var(--mx-…)`.
  Never write a literal color or pixel value; pick the nearest token (`--mx-space-*`, `--mx-radius-*`,
  `--mx-color-*`, `--mx-font-*`) or add one to the design system.
- Theme and density are attributes on `<html>`, written by the settings service: `data-theme="light|dark|high-contrast"`
  (none means the system preference) and `data-density="compact"`. No theme logic in components or in CSS.
- Reuse the control classes in `styles.css` before adding CSS: `button` / `.button` (pressable), `.accent`,
  `.ghost`, `.danger`, `.button--sm`; fields are plain `input` / `textarea`. The header comment of `styles.css`
  lists the markup it expects (`.app`, `.side`, `.list`, `.detail`, …).
- Layout CSS reads `data-layout` and `data-pane` on the root (written by `MainLayout`) and `.active` on nav links.
  Logical properties only (`padding-inline`, `inset-block-start`, `margin-inline-start`), so RTL works.
- App CSS stays un-layered: it wins over the design system's `@layer` rules by design.

## Rules

1. `view()` and function components run once. Reactive text is a field read (`{state.n}`) or a getter
   (`{() => a + b}`); a local value outside a getter is frozen.
2. Attributes take a value or a getter: `disabled={() => state.busy}` is live, a plain value is not.
3. DOM names: `class`, `onclick`, `oninput`, `for`. One modifier per JSX attribute (`onsubmit:prevent`).
4. State lives in services registered in DI; components resolve them with `this.getService(T)` (classes)
   or `FromService(T)` (functions). Never pass services down through props. Props carry what belongs to
   the parent/child relation: the item a row shows, a variant.
5. Keep one reactive object per entity. Change lists with `push`/`unshift`/`splice`; a new array rebuilds
   every row. List items are objects with a stable `key`.
6. Show and hide with `x-display` / `x-wait` (keeps the instance). `{cond && <X/>}` builds a new instance on
   every show; use it only when that is the point.
7. Do not declare a `const` inside a block-bodied arrow in a JSX child and return a ternary from it
   (`MJX001`). Use an expression-bodied arrow or a method.
8. A component prop that should stay live is passed as a getter and declared as `Bind<T>`, read with `read()`.
9. Two-way input binding: `<input x-model={() => state.title} />`.
10. Lifecycle: load data in `onConfig`, touch the live DOM in `onMounted`. Timers, sockets and `effect()`
    stops are registered with `this.motif.setDisposable(fn)`; prefer `this.bindings.watch(fn)`.
11. Async work that may finish after the component is gone goes through `this.using(promise, cb)` or
    `await this.doWork(promise)`.
12. Routes: a layout renders `<RouterView />`; links are `<RouterLink to="/x">` or `<a rel="router" href="/x">`;
    code navigates with `this.context.navigate('/x')`. Route params are strings: `useNavigation().params.id`.
    A param change rebuilds the page.
13. `ref` gives the component, not the DOM node; the node is `ref.element`.
14. Errors in hooks, handlers and effects do not throw; they are reported as coded `MotifError`s (`MJX…`) to
    `console.error`.

## Add a page

1. Create `src/pages/ReportsPage.tsx` with `export default class ReportsPage extends Component { override view() { … } }`.
2. Add `{ path: '/reports', control: ReportsPage }` (or `control: () => import('./pages/ReportsPage')`)
   to the frame's `childs` in `src/routes.ts`.
3. Add a `<RouterLink to="/reports" activeClass="active">` to the sidebar in `src/layouts/MainLayout.tsx` and a test in `tests/`.

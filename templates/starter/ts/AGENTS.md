# {{name}}: rules for coding agents

This is a MotifJS app (`@motifx/core` + `@motifx/compiler`) written in TypeScript without JSX. Every
element is a live component built with the MotifJS API, in the same shape the compiler produces from JSX:
`motifComponent(tag, (c) => { … })` configures a component once, `c.controls.add` places children,
`c.bindings.*` keeps values live. There is no virtual DOM and no re-render: a binding patches the one node
that depends on the data it reads. Full rules: https://motifjs.com/llms.txt

## Commands

- `{{pmRun}} dev`: dev server. `{{pmRun}} build`: production build.
- `{{pmRun}} test`: Vitest + jsdom, files in `tests/`.
- `{{pmRun}} typecheck`: `tsc --noEmit`.
- `{{pmRun}} lint`: `motif-lint`; every finding is a real contract violation.
- `{{pmRun}} check`: typecheck, lint, tests and build. Run it before you call a change done.
- `npx motif-explain <file.tsx>`: prints which `bindings.*` call each JSX expression compiles to. This
  project has no JSX, but the output is the imperative code to write when you port an example from the docs.

## Layout

- `src/services/`: domain state and operations (`NotesService`, `SettingsService`), `@Injectable` singletons.
- `src/layouts/`: `MainLayout` (sidebar + outlet) and `NotesLayout` (one folder: list pane, search box, note
  outlet). `src/pages/`: `NotePage` (the editor), `NoteEmptyPage`, `SettingsPage` (loaded on demand),
  `NotFoundPage`. `src/parts/NoteRow.ts`: one row of the list. Pages and layouts are classes whose `view()`
  returns the root component; small parts are functions that return a component.
- `src/routes.ts`: the route table. `src/app.ts`: builds the `Application`. `src/main.ts`: mounts it.
- `tests/`: service tests and app tests that run the real router in jsdom.

## Styling

- The look comes from `@motifx-community/design-system`. `src/main.ts` imports its `styles.css` first (reset,
  fonts, tokens, themes, user preferences, base styles), then `src/styles.css`.
- `src/styles.css` uses tokens only: every color, size, radius, shadow, font and duration is a `var(--mx-…)`.
  Never write a literal color or pixel value; pick the nearest token (`--mx-space-*`, `--mx-radius-*`,
  `--mx-color-*`, `--mx-font-*`) or add one to the design system.
- Theme and density are attributes on `<html>`, written by `SettingsService`: `data-theme="light|dark|high-contrast"`
  (none means the system preference) and `data-density="compact"`. No theme logic in components or in CSS.
- Reuse the control classes in `styles.css` before adding CSS: `button` / `.button` (pressable), `.accent`,
  `.ghost`, `.danger`, `.button--sm`; fields are plain `input` / `textarea`. The header comment of `styles.css`
  lists the markup it expects (`.app`, `.side`, `.list`, `.detail`, …).
- Layout CSS reads `data-layout` and `data-pane` on the root (written by `MainLayout`) and `.active` on nav links.
  Logical properties only (`padding-inline`, `inset-block-start`, `margin-inline-start`), so RTL works.
- App CSS stays un-layered: it wins over the design system's `@layer` rules by design.

## Rules

1. A component is built once: `motifComponent('div', (c) => { c.class.add('x'); c.controls.add(…); })`. The
   function is the component's `initializeComponent`; it runs right before the children are built and never
   again. A class page or layout extends `Component` with no element type (a fragment root) and returns its
   element from `view()`, so the grid and the flex column see that element, not a wrapper.
2. Live values are bindings. Text: `c.bindings.text(() => note.title || 'Untitled')`. Attributes:
   `c.attr.add({ disabled: () => state.busy, 'aria-pressed': () => note.pinned })`. Classes:
   `c.class.add(() => open() ? 'row active' : 'row')`. A plain string or number is written once.
3. Static text goes through `controls.add('Starter')`; a text next to an element is a `'text'` component or a
   string in the same `controls.add` call.
4. Children are added with `controls.add(...)`; they appear in the DOM at once, there is nothing to flush.
5. One of two branches: `c.bindings.ternary(() => cond, (frame) => frame.navigate(a()), (frame) => frame.navigate(b()))`
   where each branch is a `motifFragment({ initializeComponent })`; the branch is rebuilt only when the condition
   value changes.
6. Lists: a holder `new Component({ initializeComponent: (h) => h.bindings.list(() => rows, (item) => motifComponent(Row, { indexkey: () => item.id, item })) })`.
   Items are objects; change the array with `push`/`unshift`/`splice`. A new array rebuilds every row.
7. Show and hide with `bindings.display` / `bindings.wait`, registered in `preconfig` so a hidden element is never
   built: `motifComponent('p', { preconfig: (c) => c.bindings.display(() => cond), initializeComponent: … })`.
8. Two-way input binding: `field.bindings.model(() => note.title, (value) => (note.title = value))`.
9. Events: `c.motif.on('click', fn)`; modifiers chain: `form.motif.on('submit:prevent', fn)`. Listeners are
   removed with the component.
10. A reference to a built child: `motifComponent('input', { ref: (c) => (this.search = c), initializeComponent: … })`;
    the element is `this.search.element`.
11. State lives in services registered in DI; components resolve them with `this.getService(T)` (classes)
    or `FromService(T)` (functions). Never pass services down as arguments. Arguments carry what belongs to
    the parent/child relation: the item a row shows, a variant.
12. Keep one reactive object per entity. Change lists with `push`/`unshift`/`splice`; a new array rebuilds
    every row. `NotesService.create` returns the reactive object the rows read, not the raw one.
13. Lifecycle: load data in `onConfig`, touch the live DOM in `onMounted`. Timers, listeners on `document`
    and `effect()` stops are registered with `this.motif.setDisposable(fn)`; prefer `this.bindings.watch(fn)`.
14. Async work that may finish after the component is gone goes through `this.using(promise, cb)` or
    `await this.doWork(promise)`.
15. Routes: a layout places a `motifComponent(RouterView, { class: 'outlet' })`; links are
    `motifComponent(RouterLink, { to: '/x', activeClass: 'active', childs: [...] })` or an `<a>` with
    `attr.add({ rel: 'router', href: '/x' })`; code navigates with `this.context.navigate('/x')`. Route params
    are strings: `useNavigation().params.id`; the route's merged `meta` is `useNavigation().meta`. A param change
    rebuilds the page.
16. Errors in hooks, handlers and effects do not throw; they are reported as coded `MotifError`s (`MJX…`) to
    `console.error`.

## Add a page

1. Create `src/pages/ReportsPage.ts` with `export default class ReportsPage extends Component { override view() { return motifComponent('main', (main) => { … }); } }`.
2. Add `{ path: '/reports', control: ReportsPage }` (or `control: () => import('./pages/ReportsPage')`)
   to the frame's `childs` in `src/routes.ts`.
3. Add a `motifComponent(RouterLink, { to: '/reports', activeClass: 'active', childs: [text('Reports')] })` to
   the sidebar in `src/layouts/MainLayout.ts` and a test in `tests/`.

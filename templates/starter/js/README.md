# {{name}}

{{name}} is an app built with **MotifJS** (`@motifx/core`), a fine-grained reactive UI framework without a
virtual DOM. It was created from the `starter` template of `create-motifjs`: a complete notes app, written
in TypeScript without JSX: every element is built with the MotifJS API (`motifComponent(tag, (c) => { … })`,
`controls.add`, `bindings.*`, `class`, `attr`, `motif.on`), drawn with the MotifJS design system
(`@motifx-community/design-system`).

```bash
{{pmInstall}}
{{pmRun}} dev
```

## What is inside

Three panes: the sidebar with the folders, the list of the open folder, and the note itself.

- **Folders** (`/notes`, `/pinned`, `/archive`): every note that is not archived, the pinned ones, the archive.
  Each folder is a layout (`src/layouts/NotesLayout.js`): its list pane, with the search box, stays on screen
  while the notes under it open and close in its own `RouterView`.
- **A note** (`/notes/2`, `/pinned/2`, `/archive/6`): `src/pages/NotePage.js`. Title and text are edited in
  place and bound two-way to the note object; every keystroke updates the row in the list and the time in the
  meta line. The toolbar pins, archives or restores, and deletes after an inline confirmation.
- **No note open** (`/notes`): `src/pages/NoteEmptyPage.js`. On a wide screen it opens the folder's first
  note; on a phone it waits for a tap.
- **Settings** (`/settings`): theme and density, kept in `localStorage`; the archive can be emptied. Loaded on
  demand with `control: () => import(...)`, so it is a separate chunk.
- Any other address: `src/pages/NotFoundPage.js`, rendered inside the app frame.
- **Services** (`src/services/`), registered with `@Injectable({ lifetime: 'singleton' })`:
  - `NotesService`: the reactive list of notes with `list(folder, query)`, `count`, `find`, `create`, `touch`,
    `togglePin`, `archive` / `restore`, `remove`, `emptyArchive`. One reactive object per note: the editor,
    the rows and the folder counts all read the same objects.
  - `SettingsService`: theme and density, applied as `data-theme` / `data-density` on `<html>`, which is
    all the design system needs.

  Components resolve them from dependency injection: classes with `this.getService(NotesService)`, function
  components with `FromService(NotesService)`. Nothing is passed down as an argument.
- **Styles**: `src/main.js` imports the design system's `styles.css` first (reset, fonts, tokens, themes, user
  preferences, base styles), then `src/styles.css`, which uses tokens only. The header comment of
  `styles.css` lists the markup it expects.
- **Tests** (`tests/`): `NotesService` on its own, and the whole app running the real router in jsdom.

## Scripts

| Command | What it does |
|---|---|
| `{{pmRun}} dev` | Vite dev server |
| `{{pmRun}} build` | production build to `dist/` |
| `{{pmRun}} preview` | serves the production build |
| `{{pmRun}} test` | Vitest + jsdom |
| `{{pmRun}} typecheck` | `tsc --noEmit` |
| `{{pmRun}} lint` | `motif-lint`, the type-aware MotifJS checks |
| `{{pmRun}} check` | typecheck, lint, test and build |

Every live value is a binding you create yourself: `c.bindings.text(() => …)`, `c.attr.add({ disabled: () => … })`,
`c.class.add(() => …)`, `h.bindings.list(…)`, `c.bindings.display(…)`, `field.bindings.model(…)`. A plain string or
number is written once. When you port a JSX example from the docs, `npx motif-explain example.js` prints the
`bindings.*` calls it compiles to.

`@motifx/compiler` stays in `vite.config.js` without JSX: it compiles the `@Injectable` decorators and
removes development-only code from the production build.

## Folders

```text
src/
  main.js                mounts the app into #app, design-system styles first
  app.js                 builds the Application: router, fallbacks, development mode
  routes.js              the route table: three folder layouts, a note under each, settings
  layouts/
    MainLayout.js       the frame: sidebar and the outlet
    NotesLayout.js      one folder: the list pane, the search box and the note outlet
  pages/
    NotePage.js         the editor of one note
    NoteEmptyPage.js    a folder with no note open
    SettingsPage.js     theme, density, archive (loaded on demand)
    NotFoundPage.js
  parts/
    NoteRow.js          one row of the list
  services/
    notes.js             NotesService
    settings.js          SettingsService
  format.js              dates for the rows and the meta line
  styles.css             the app's own styles, on design-system tokens
tests/
  notes-service.test.js
  app.test.js
```

## Routing and hosting

The router runs in `history` mode, the default: addresses look like `/notes/2` and links do not reload the
page. The Vite dev server and `{{pmRun}} preview` answer every address with `index.html`, so a reload on
`/notes/2` works while you develop.

A static host must do the same: send `index.html` for any path that is not a file. Most hosts have a
setting or a rewrite rule for single-page apps. If yours has none, switch to `mode: 'hash'` in `src/app.js`;
addresses then look like `/#/notes/2` and work on any static server.

## Add a page

1. Create `src/pages/ReportsPage.js`:

   ```ts
   import { Component, ComponentBase, motifComponent } from '@motifx/core';

   export default class ReportsPage extends Component {
     override view() {
       return motifComponent('main', (main: ComponentBase) => {
         main.class.add('detail');
         const page = motifComponent('section', (page: ComponentBase) => {
           page.class.add('page');
           page.controls.add(motifComponent('h1', (h1: ComponentBase) => h1.controls.add('Reports')));
         });
         main.controls.add(page);
       });
     }
   }
   ```

2. Add it to the frame's `childs` in `src/routes.js`: `{ path: '/reports', control: ReportsPage }`, or
   `control: () => import('./pages/ReportsPage')` to load it on demand.
3. Link to it from the sidebar in `src/layouts/MainLayout.js`:
   `motifComponent(RouterLink, { to: '/reports', activeClass: 'active', childs: [text('Reports')] })`.

## Add a service

1. Create `src/services/clock.js`:

   ```ts
   import { Injectable, reactive } from '@motifx/core';

   @Injectable({ lifetime: 'singleton' })
   export class ClockService {
     readonly state = reactive({ now: Date.now() });
     tick() {
       this.state.now = Date.now();
     }
   }
   ```

2. Use it from a class component: `clock = this.getService(ClockService)!;` and bind to it,
   `motifComponent('time', (time) => time.bindings.text(() => new Date(this.clock.state.now).toLocaleTimeString()))`.
   In a function component use `const clock = FromService(ClockService)!;`.
3. Test it like `tests/notes-service.test.js`: construct it with `new ClockService()` and call its methods.

`@Injectable` registers the class when `Application.CreateBuilder().build()` runs; there is nothing to add to
`src/app.js`. A service that should live once per navigation uses `lifetime: 'scoped'`.

## Theme and density

The design system switches themes with attributes on `<html>`: `data-theme="light|dark|high-contrast"` (none
follows the operating system) and `data-density="compact"`. `SettingsService` writes them; the settings page
is the only UI for them. To restyle the app, override design-system tokens after `styles.css`:

```css
:root {
  --mx-color-accent-solid: #8764b8; /* every accent surface */
  --mx-color-accent-solid-hover: #9373c0;
  --mx-color-accent-solid-pressed: #7e5aaf;
  --mx-color-accent-fg: #5c2e91;
}
```

<!-- @if ai -->
## Working with coding agents

`AGENTS.md` holds the MotifJS rules for this project; `CLAUDE.md` and `.cursor/rules/motifjs.mdc` point to it.
Agents that read it start from the right model: no re-render, services from DI, bindings instead of re-running
code. The full rules are at https://motifjs.com/llms.txt.

<!-- @endif -->
## Learn more

- Documentation: https://motifjs.com
- Design system: https://github.com/motifjs-community/motifjs-design-system
- Source and issues: https://github.com/motifjsdev/motifjs

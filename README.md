# create-motifjs

create-motifjs is a project scaffolder for **MotifJS** (`@motifx/core`), the fine-grained reactive
UI framework without a virtual DOM. One command gives you a working app with the compiler, tests,
`motif-lint` and CI already wired.

```bash
npm create motifjs@latest my-app
```

Works the same with `pnpm create motifjs`, `yarn create motifjs` and `bun create motifjs`.
No telemetry: this tool collects nothing and sends nothing about you.

## What it asks

| Question | Flag | Default |
| --- | --- | --- |
| Project name | positional `name` | `motifjs-app` |
| Template | `--template <name>` | `starter` |
| Language | `--lang ts\|js` | `ts` |
| How to write components | `--style jsx\|imperative` | `jsx` |
| The template's own options | `--<option>`, `--no-<option>`, `--<option>=<value>` | per template |
| AI agent docs | `--ai` / `--no-ai` | no |
| MotifJS DevTools | `--devtools` / `--no-devtools` | yes |
| Package manager | `--pm npm\|pnpm\|yarn\|bun` | the one that ran the command |
| git init, install | `--no-git`, `--no-install` | yes |

`--yes` accepts every default without prompting, and so does a run without a TTY (CI, pipes):

```bash
npm create motifjs@latest my-app -- --style imperative --lang js --devtools --pm pnpm --no-git
```

- **JSX** writes views in JSX, compiled by `@motifx/compiler`.
- **Imperative** builds the same components in code through the MotifJS API, without JSX. The
  compiler stays in the build either way.
- **AI agent docs** add `AGENTS.md` with the MotifJS rules for coding agents, a `CLAUDE.md` and a
  Cursor rule that point to it. Afterwards `npx skills add motifjs-community/skills` installs the full
  MotifJS skill.
- **DevTools** adds `@motifx-community/devtools` as a dev dependency and mounts the in-page panel
  while developing: a button in the bottom-right corner, the panel opens when you click it. Production
  builds leave it out. `--no-devtools` skips it.

## Templates

| Template | For |
| --- | --- |
| `starter` | a complete notes app on the MotifJS design system: folders, editing in place, search, settings |

Templates come from the `templates/` folder of this repository on GitHub, so a new or fixed
template reaches everyone without a new npm release. Without a connection, when GitHub cannot be
reached, or when a template needs a newer create-motifjs, the copy bundled with the installed
version is used and a short note says so. `--offline` always uses the bundled copy.

## Adding MotifJS to an existing Vite project

No scaffolder needed:

```bash
npm i @motifx/core && npm i -D @motifx/compiler
```

Two lines in `vite.config.ts`:

```ts
import compiler from '@motifx/compiler';
export default defineConfig({
  plugins: [compiler()],
  esbuild: { jsx: 'preserve' }, // Vite ≤ 7 only; on Vite 8 the plugin handles it
});
```

Three keys in `tsconfig.json`:

```jsonc
{ "compilerOptions": { "jsx": "preserve", "useDefineForClassFields": true, "moduleResolution": "bundler" } }
```

esbuild and tsc must leave JSX alone so `@motifx/compiler` can lower it to fine-grained bindings.

## Writing a template

A template is a folder under `templates/` listed in `templates/registry.json`:

```text
templates/
├─ registry.json          the templates offered, with the oldest create-motifjs each one needs
└─ <name>/
   ├─ template.json       title, description, styles, languages, options and rules
   ├─ tsx/                TypeScript with JSX
   ├─ ts/                 TypeScript, imperative (no JSX)
   ├─ jsx/                JavaScript with JSX, generated from tsx/ by npm run generate:js
   └─ js/                 JavaScript, imperative, generated from ts/ by npm run generate:js
```

`template.json`:

```json
{
  "name": "starter",
  "title": "Starter",
  "description": "A complete notes app on the MotifJS design system: folders, editing in place, search, settings",
  "styles": ["jsx", "imperative"],
  "languages": ["ts", "js"],
  "options": [
    { "id": "tests", "message": "Add tests?", "type": "confirm", "default": true },
    { "id": "theme", "message": "Theme", "type": "select", "default": "light",
      "choices": [{ "value": "light", "label": "Light" }, { "value": "dark", "label": "Dark" }] }
  ],
  "rules": [
    { "when": "!ai", "exclude": ["AGENTS.md", "CLAUDE.md", ".cursor"] },
    { "when": "devtools", "devDependencies": { "@motifx-community/devtools": "^0.2.0" } },
    { "when": "!tests", "exclude": ["tests"] },
    { "when": "theme=dark", "scripts": { "theme": "echo dark" } }
  ]
}
```

- **Conditions** (`when`, `@if`) are an option id (`devtools`), its negation (`!ai`), or a value
  test (`theme=dark`, `lang!=js`). `lang`, `style`, `ai` and `devtools` are always available.
- **Rules** exclude files or folders and add `dependencies`, `devDependencies` or `scripts` to
  `package.json` when their condition holds.
- **Conditional blocks** keep or drop lines inside any text file. The marker lines themselves never
  reach the generated project:

  ```ts
  // @if devtools
  if (import.meta.env.DEV) import('@motifx-community/devtools').then((m) => m.mount());
  // @endif
  ```

  `// @if`, `// @else`, `// @endif` in code, `<!-- @if x -->` in HTML and Markdown, `/* @if x */` in
  CSS, `{/* @if x */}` inside JSX and `# @if x` in YAML. A block that is never closed stops the
  scaffold with the file and line.
- **Tokens** `{{name}}`, `{{pm}}`, `{{pmRun}}`, `{{pmInstall}}` and `{{motifxVersion}}` are replaced
  in text files. The gitignore file is stored as `_gitignore`.

## Working on a template

```bash
npm run playground -- --style imperative --lang ts --port 5300
```

The playground scaffolds the template into `.playground/<template>-<folder>`, installs it once and
starts its dev server. Every save under `templates/<template>/tsx` or `ts` is copied there with
tokens and `@if` blocks applied, so the browser updates while you edit the template itself. It takes
the same flags as the CLI (`--template`, `--style`, `--lang`, `--ai`, `--devtools`, template
options) plus `--port` and `--no-dev`. With `--lang js` it regenerates the JavaScript projects on
every save. Run the project's tests or `npm run check` inside the playground folder.
`@motifx-community/design-system` and `@motifx-community/devtools` are copied from the `motifjs-design-system`
and `motifjs-devtools` checkouts next to this repository when they are there: build them first, and delete the
playground's `node_modules` to pick up a new build.

## Contributing

`npm install`, then `npm run check`: typecheck, a check that the generated JavaScript projects are
up to date, the unit tests and the build. After changing a TypeScript project of a template, run
`npm run generate:js`. `npm run test:it` scaffolds every variant of every template into a temp
folder and runs its own lint, typecheck, tests and build; it is slow and needs the npm registry.
See [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)

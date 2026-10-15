# create-motifjs — agent notes

## What this is

The scaffolding CLI for MotifJS (`npm create motifjs@latest`). Plain TypeScript, Node ESM, two
runtime dependencies (`@clack/prompts`, `picocolors`). The CLI code is in `src/`, the templates are
full working projects under `templates/`.

## Build / test / lint commands

- `npm run build`: `tsc` to `dist/` (the bin entry is `dist/index.js`).
- `npm test`: Vitest unit tests (arguments, names, package managers, tokens, template manifests,
  conditions, conditional blocks, tar extraction, registry and fallback, scaffolding, the version
  pin). Fast, no network.
- `npm run generate:js`: writes the `jsx/` and `js/` folders of every template from its `tsx/` and
  `ts/` projects.
  `node scripts/generate-js.mjs --check` fails when they are out of date.
- `npm run test:it`: scaffolds every variant of every bundled template into the OS temp dir and
  runs install plus the project's own lint, typecheck, test and build with npm. Slow, needs the
  registry.
- `npm run playground -- --style <jsx|imperative> --lang <ts|js>`: a live copy of a template in
  `.playground/` (gitignored) with its dev server; saves under the template's `tsx/` or `ts/` are
  copied over with tokens and `@if` blocks applied.
- `npm run typecheck`, `npm run check` (typecheck, generated-JS check, tests, build).

## How the pieces fit

- `templates/registry.json` lists the templates offered and the oldest CLI version each one needs
  (`minCli`). `templates/<name>/template.json` describes one template: styles, languages, its own
  options and rules. Templates without a `template.json` are not offered.
- At run time the CLI loads `registry.json` from GitHub (`src/registry.ts`, 3 s timeout) and
  downloads the repository archive to extract the chosen template (`src/tar.ts`). It falls back to
  the copy bundled in the npm package when offline, when GitHub fails, when the remote registry has
  a newer schema, or when the template needs a newer CLI. Never run code from a downloaded template.
- The variant folder follows the file extensions: `tsx/` (TypeScript + JSX), `ts/` (TypeScript,
  imperative), `jsx/` (JavaScript + JSX), `js/` (JavaScript, imperative); `VARIANT_FOLDERS` in
  `src/template.ts` maps `lang` and `style` to them. `jsx/` and `js/` are generated; edit `tsx/`
  and `ts/` and run `npm run generate:js`.
  Generated code depends on `import`s of types being removable by Babel and on decorators staying
  as written.
- Choices are a flat map: `lang`, `style`, `ai`, `devtools` and the template's option ids. Rules
  (`src/template.ts`) and conditional blocks (`src/conditionals.ts`) evaluate the same condition
  syntax: `id`, `!id`, `id=value`, `id!=value`.
- `src/versions.ts` is the ONLY place the `@motifx/*` version lives. Templates reference it as the
  `{{motifxVersion}}` token; `tests/versions.test.ts` fails if a template pins its own copy. A
  prerelease is pinned exactly because it sits under the npm `next` tag; a `^` range would not
  match it.
- Tokens are `{{name}}`, `{{pm}}`, `{{pmRun}}`, `{{pmInstall}}`, `{{motifxVersion}}`, exact
  spellings only. Anything else in `{{…}}` is left untouched, so JSX samples like `{{ a: 1 }}` in a
  README survive.
- Templates ship `_gitignore`, renamed to `.gitignore` on scaffold: npm strips `.gitignore` files
  from published packages.
- `templates/minimal` and `templates/library` have no `template.json` and are not offered yet.

## MotifJS ground rules (short) — for edits under templates/

- `view()` runs once; reactive reads must be fields or getters.
- `class`/`onclick`, not `className`/`onClick`.
- Lists need object items + stable `key`; rows match by object identity.
- `x-wait` keeps state; `{cond && <X/>}` rebuilds.
- `ref` gives the component, the element is `ref.element`.
- External resources → `this.motif.setDisposable`.
- Components are objects: reach any one through `parent`, `controls`, `siblings`,
  `$(selector).fromComponent()` or a `ref`, and use its public members.

Full rules: https://motifjs.com/llms.txt

## Project-specific pitfalls

- The templates' `vite.config.ts` has no `esbuild: { jsx: 'preserve' }` line on purpose: Vite 8
  dropped the option, and `@motifx/compiler` runs first (`enforce: 'pre'`) and lowers the JSX before
  Vite's own transform sees it.
- Generated projects need Node 22+ (jsdom 30 / Vitest 5); the CLI itself runs on Node 20.19+.
- `npm create motifjs` passes flags after `--`, so the arg parser must tolerate a leading
  positional name and flag=value spellings alike. Unknown long flags are kept as template options
  and checked once the template is known.
- `bun test` would run bun's own test runner; every pm-rendered command goes through
  `runCommand()` which maps bun to `bun run`.
- Scoped project names (`@scope/app`) scaffold into a directory named after the part behind the
  slash (`directoryFor`).

## Where to look

- `src/index.ts`: bin entry and orchestration (registry → name and template → template download →
  choices → scaffold → git init → install → next steps)
- `src/registry.ts`: GitHub registry, archive download, bundled fallback, version comparison
- `src/template.ts`: `template.json` parsing, conditions, exclude globs
- `src/conditionals.ts`: `@if` / `@else` / `@endif` blocks
- `src/tar.ts`: gzip + tar reader with pax and GNU long names, safe extraction
- `src/scaffold.ts`: token renderer, binary-safe copy with rules, `package.json` additions,
  target-dir rules
- `src/prompts.ts`: @clack/prompts flow; every prompt is skipped when a flag decided the value
- `src/pm.ts` / `src/validate.ts` / `src/args.ts`: small pure helpers
- `scripts/generate-js.mjs`: TypeScript to JavaScript projects (Babel with retained lines, then
  Prettier), `tsconfig.json` to `jsconfig.json`, scripts without `typecheck`
- `tests/`: unit and engine tests, version pin, the env-gated integration suite;
  `tests/fixtures/demo` is a small template exercising every manifest feature

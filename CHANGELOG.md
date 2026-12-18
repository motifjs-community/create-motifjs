# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.1.0] - 2026-12-18

### Added

- The CLI: `npm create motifjs@latest [name]` asks for the project name, the template, the
  language (TypeScript or JavaScript), how to write components (JSX or imperative), the template's
  own options, AI agent docs, MotifJS DevTools, the package manager, git init and install. Every
  question has a flag (`--template`, `--lang`, `--style`, `--<option>`, `--ai`, `--devtools`,
  `--pm`, `--no-git`, `--no-install`); `--yes` or a run without a TTY takes the defaults.
- Templates from GitHub: the template list (`templates/registry.json`) and the chosen template
  are loaded from this repository, with the copy bundled in the npm package as the fallback
  (offline, GitHub unreachable, or a template that needs a newer CLI). `--offline` always uses
  the bundled copy.
- Template manifests (`template.json`): styles, languages, options of type confirm or select, and
  rules that exclude files or add dependencies and scripts when a condition holds.
- Conditional blocks in template files (`// @if`, `// @else`, `// @endif` and the HTML, CSS, JSX
  and YAML forms), removed from the generated project.
- The `starter` template: a complete notes app on the MotifJS design system (folders, editing in place,
  search, settings), as a JSX project and an
  imperative project, each in TypeScript and JavaScript.
- `npm run generate:js` writes the JavaScript projects of a template from its TypeScript projects.
- Package-manager detection from `npm_config_user_agent` (npm, pnpm, yarn, bun) and
  per-manager commands in the generated README and the printed next steps.
- The `@motifx/*` version pinned in one place (`src/versions.ts`) and enforced across templates
  by a test. New projects get `@motifx/core` and `@motifx/compiler` 2.0.0.

# Tool hints

Starting points, not instructions. Tools change: read the current docs and
`--version` before writing any config, and record what you checked in the
ADR. Written 2026-11; the bullets below come from eval runs on 2026-11-14.

| Rule | Go | TS / Next | Python / Django | Kotlin / Android | Swift / iOS |
|---|---|---|---|---|---|
| unit imports, layer direction | `internal/`, depguard, go-arch-lint | eslint-plugin-boundaries, dependency-cruiser, TS project references | import-linter, Tach | Gradle modules, Konsist, ArchUnit | SPM targets |
| forbidden calls | forbidigo | `no-restricted-imports` / `-syntax` | ruff `banned-api` | detekt `ForbiddenMethodCall` | SwiftLint custom rule |
| files outside known places | short test | boundaries `no-unknown-files` | short test | Konsist | short test |
| code / name formats | short test | `no-restricted-syntax` | short test | Konsist | short test |
| table ownership, tenant filter | short test, DB schemas + grants, RLS | short test | short test | short test | — |
| migration pairs | short test (Django and Atlas make it moot) | short test | moot | short test | — |
| templates build and test | `go build`/`go test` | `tsc`, test runner | `manage.py check`, pytest | `gradle check` | `swift build`/`xcodebuild test` |

semgrep covers most rows in every language, but it is a new tool: use it only
when the project already runs it.

- Dot folders: templates live in `.conventions/templates/`, and many tools
  skip dot folders silently: Go's `./...`, `**` globs in ESLint,
  eslint-plugin-boundaries and dependency-cruiser. A rule then matches
  nothing there and still passes. Build and lint the template through its
  `sample` copy, or name its path explicitly.
- Commit-msg hooks: prove's scratch copy has no `.git`, so `commitlint
  --edit <file>` fails there; pass the message on stdin
  (`commitlint < "$1"`) so the same hook works in both.
- pnpm 11 checks dependencies before each script and may try to reinstall
  over prove's linked `node_modules`; set `verifyDepsBeforeRun: false` in
  `pnpm-workspace.yaml`, or run the check through `npm run`.
- typescript-eslint caps the TypeScript version it supports; the newest
  TypeScript may be outside it. Check its peer range before picking.
- eslint-plugin-boundaries 7 reports nothing for `.ts` files until
  `import/resolver` is configured; a probe shows this at once.
- `nest new` 12 sets up oxlint, which has no `no-restricted-syntax` or
  `no-restricted-paths`; restricted syntax needs ESLint or a short test.
- Generators (`nest new`, `create-next-app`, `create-nuxt`) may write
  `AGENTS.md` or config with claims about the project; read them, keep what
  is true.
- ESLint selectors with a relative `:has(> …)` match nothing in some
  versions; a probe shows the rule is silent.
- prove.py's scratch copies go to the system temp folder; to keep them in
  the project set `TMPDIR` to a gitignored folder there (prove skips it).
  Never delete other `prove-*` folders: another session may own them.
- prove.py copies `node_modules` (instead of linking it) when the project
  has `next.config.*`, since Next 16 Turbopack refuses a link that points
  outside the project; the proven build is the production bundler. `tsc` on
  a fresh clone needs `next typegen` first (route types such as
  `LayoutProps`).
- The first `next build` rewrites `tsconfig.json`; run it once during setup
  and commit the result, or every fresh clone shows a diff.

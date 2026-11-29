<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Guidance

- Units are Next.js App Router routes under `app/<route>/` and API handlers under `app/api/<name>/route.ts`. Shared UI lives in `components/`; domain logic and Supabase data access live in `lib/`.
- `npm run check` must pass before finishing any change (`node --test tests/conventions.test.mjs`, `npm run lint`, `npx tsc --noEmit`). Run `npm run build` before merging.
- Add a unit: the `add-unit` skill.
- Change a unit, even slightly: the `change-unit` skill.
- Restructure code without changing what it does (code a check flags, duplicates, a file too big): the `refactor` skill.
- A decision the record does not make: stop and ask through the `conventions` skill, never decide it in code.
- Before writing a helper or component, search `components/` and `lib/` for an existing one.
- Before editing a unit, read `.conventions/rules.json` and the ADRs in `docs/adr/` it names.
- Units are added and changed without touching `.conventions/`, `docs/adr/`, `AGENTS.md`, or `CLAUDE.md`; changes to those files go through the `conventions` skill.

## Read First

- `.conventions/rules.json` — machine-readable architecture rules, unit paths, templates, and active exceptions.
- `docs/adr/` — accepted architecture decision records (`0001` through `0004`).
- `docs/audit/` — codebase audit reports and tracked findings.

## Run Locally

```bash
npm install
npm run dev
```

Requires `.env` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `GEMINI_API_KEY` (for `/api/analyze`).

## Git

- Commit subjects use Conventional Commits in English (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).

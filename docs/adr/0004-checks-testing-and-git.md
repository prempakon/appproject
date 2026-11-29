# 0004 — Checks, Testing, and Git Governance

Status: accepted
Decided-by: Owner, 2026-11-29
Tools: Node.js v22.20.0 (node --test), ESLint 9, TypeScript 5, checked 2026-11-29 from local CLI

## Context
The repository has `npm run lint` and `npx tsc --noEmit`, an empty `tests/` directory, and free-form commit messages.

## Decision
1. **Check command**: `npm run check` runs ESLint (`npm run lint`), TypeScript (`npx tsc --noEmit`), and Node's built-in test runner (`node --test tests/*.test.mjs`) sequentially, failing at the end if any step fails. `npm run build` is run before merge.
2. **Commit format**: Use Conventional Commits in English (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`) (`proseOnly` until a commit-msg hook or CI check is enabled).
3. **Record protection**: `.conventions/`, `docs/adr/`, `AGENTS.md`, and `CLAUDE.md` are modified only through `/conventions`.

## Why
Running all checks in one command ensures architecture rules, types, and lint stay green together without adding external test dependencies.

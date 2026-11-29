# 0001 — Project Layout, Boundaries, and Data Access

Status: accepted
Decided-by: Owner, 2026-11-29

## Context
Routes, components, and database calls were added incrementally, leaving components split between `components/` and `app/components/`, mixed relative and `@/` imports, and direct `supabaseClient` imports inside 6 page components.

## Decision
1. **Known places**: Application code lives only in `app/` (routes and `app/api/`), `components/` (shared UI), `lib/` (domain logic, types, Supabase data access), `context/` (React contexts), `supabase/` (database SQL/migrations), `tests/` (automated tests), and `public/` (static assets).
2. **Unit shape**: A web route unit under `app/<route>/` contains route files (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`) and does not nest arbitrary helper subfolders.
3. **Layer boundaries**: `lib/` may import only from `lib/` (never `app/`, `components/`, or `context/`); `components/` may import from `components/` and `lib/` (never `app/`); `app/` routes may not import from other `app/<route>/` folders.
4. **Shared components & imports**: New shared components belong in `components/` using `@/` imports (`app/components/` is a temporary exception until migrated).
5. **Data access boundary**: Pages and components access Supabase through `lib/` modules rather than importing `@/lib/supabaseClient` directly (existing 6 pages recorded as temporary exceptions).

## Why
Clear folder boundaries and a single data-access layer keep routes focused on UI, prevent cross-route coupling, and ensure consistent auth/error handling.

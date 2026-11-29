# Conventions Interview

- **Mode**: full
- **Started**: 2026-11-29

## Step 2 — Confirmed Structure & Boundaries
- **Confirmed by owner**: Yes (2026-11-29)
- **Web Routes (units)**: `app/<route>/`
- **API Routes (units)**: `app/api/<name>/route.ts`
- **Shared UI**: `components/` and `app/components/` (consolidation to be decided in Step 3)
- **Shared Logic & Data**: `lib/`, `context/`
- **Database / Migrations**: `supabase/` (`supabase/migrations/` + SQL scripts)
- **Tests**: `tests/`
- **Assets**: `public/`
- **Probes**: `known-places`, `unit-shape`, `layer-boundaries`

## Step 3 — Batch 1 Answers (2026-11-29)
- **Shared UI & Imports**: Consolidate under `components/` and standardize on `@/` imports (temporary exception for `app/components/`).
- **Data Access Boundary**: All Supabase queries must go through `lib/` modules; `app/` pages may not import `lib/supabaseClient` directly (temporary exception for the 6 existing pages).
- **File Size Limit**: Max 400 lines per file (temporary exceptions for existing oversized files to be split via `/refactor`).
- **API Error Shape**: Standard `{ error: string, code?: string }` with explicit HTTP status codes (400/401/403/404/429/500).

## Step 3 — Batch 2 Answers (2026-11-29)
- **Auth & Admin**: Server-side session + DB role verification (Supabase Auth + RLS) only; never trust `localStorage` or client-supplied roles (temporary exception for legacy `/admin` until remediated).
- **Migrations**: All new schema/RLS changes must be idempotent files in `supabase/migrations/YYYYMMDD_<slug>.sql` (no new loose `.sql` files in `supabase/` root).
- **Testing & Check**: `node --test` in `tests/` + `npm run lint` + `npx tsc --noEmit` as the main check command (plus `npm run build` before merge).
- **Git & Governance**: Conventional Commits in English (`proseOnly`); `.conventions/` and `docs/adr/` only modified via `/conventions`.

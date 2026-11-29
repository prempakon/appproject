# 0003 — API Error Shape, Server Auth, and Migrations

Status: accepted
Decided-by: Owner, 2026-11-29

## Context
API routes return `{ error: string }` ad hoc, `/admin` routes currently gate on client-side `localStorage.getItem('userRole')`, and `supabase/` mixes root `.sql` scripts with `supabase/migrations/`.

## Decision
1. **API error shape**: Every `app/api/` route returns `{ error: string, code?: string }` on failure with explicit HTTP status codes (`400`, `401`, `403`, `404`, `429`, `500`).
2. **Server-side auth & RLS**: Privileged operations and role checks must verify the Supabase Auth session and database `profiles.role` server-side or via strict RLS, never trusting `localStorage` or client-supplied role values (legacy `/admin` pages recorded as temporary exceptions until remediated).
3. **Database migrations**: All new schema and RLS changes must be added as idempotent timestamped files under `supabase/migrations/YYYYMMDD_<slug>.sql`, not as loose `.sql` files in `supabase/`.

## Why
Consistent API errors simplify client handling, server-side auth prevents privilege escalation, and ordered migrations prevent conflicting SQL scripts.

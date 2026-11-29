# 0002 — File Size Limits and Dead Code

Status: accepted
Decided-by: Owner, 2026-11-29

## Context
Several route pages grew past 500–2,000 lines (`app/main/page.tsx` at 2,130 lines), and unused components (`GlobalNavbar.tsx`, `FeatureNav.tsx`, `CareerRadarPreview.tsx`) plus 11 ESLint unused-variable/hook warnings accumulated.

## Decision
1. **Max file lines**: Source files in `app/`, `components/`, `lib/`, and `context/` must stay at or under 400 lines. Existing oversized files are recorded as temporary exceptions (expiring `2027-02-28`) to be split via `/refactor`.
2. **No dead code / unused warnings**: Unused variables, unused imports, and empty placeholder files are not allowed; ESLint runs as part of the check command.

## Why
Smaller, single-purpose files are faster to read, safer to edit, and less likely to accumulate duplicate logic.

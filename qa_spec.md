# QA Specification — LRU Intern (Baseline v1 & Target v2)

## 1. Automated Quality Gates (Mandatory on Every Change)
- [ ] `npm run check` exits `0`:
  - `node --test tests/conventions.test.mjs` — 6/6 tests pass (`known-places`, `unit-shape`, `layer-boundaries`, `data-access-boundary`, `max-file-lines <= 400`, `migrations-location`)
  - `npm run lint` — 0 errors, 0 warnings
  - `npx tsc --noEmit` — 0 TypeScript errors
- [ ] `npx next build --webpack` exits `0` with all static & dynamic routes compiled cleanly.

## 2. Authentication, Roles & Profile Gate (Baseline v1 — Active)
- [ ] Unauthenticated guest on `/` sees public `IntroLanding` with ONLY `/login` and `/setup` links (zero links to `/profile`, `/internships`, `/tracker`, `/resume`).
- [ ] Unauthenticated guest visiting `/profile`, `/internships`, `/tracker`, `/resume` is redirected to `/login?redirect=<path>`.
- [ ] First-time student with empty/placeholder name or invalid major cannot enter `/internships`, `/tracker`, `/resume` — redirected to `/profile?setup=1` (or `/setup?oauth=1` for new Google OAuth).
- [ ] All signed-in roles (`student`, `advisor`, `admin`) can open `/profile`, view their account card, upload an avatar (`<= 5 MB` JPG/PNG/WebP), edit details, and save directly with Navbar name refresh.
- [ ] `/api/admin/check` returns `401` when unauthenticated and checks only server-verified session email.

## 3. Baseline Core Features (Baseline v1 — Active)
- [ ] `/internships` supports both **ดูทั้งหมด** and **จับคู่จากข้อมูลของฉัน** across Tier 1 & Tier 2 with transparent match reasons and zero `%` scores.
- [ ] `/tracker` persists 4-stage Kanban transitions (`สนใจ` → `ยื่นแล้ว` → `สัมภาษณ์` → `ได้แล้ว`) and updates Navbar badge.
- [ ] `/resume` renders white A4 `[data-print-area]` with dark ink in BOTH Light and Dark themes, exports PDF, and generates public QR link.
- [ ] `/advisor` shows internship KPIs, advisee status table, and CSV export (zero legacy AI Portfolio panels).
- [ ] `/admin` provides 3 clean tabs (Places + CSV import + Tier 2 + Delete, Users & Advisor assignment + CSV export, Review moderation) in both Light and Dark themes.

## 4. Target v2 Acceptance Criteria (Pending Phase 1–4 Implementation)
- [ ] **13 Majors & Real Data:** All 13 SciTech majors selectable; position/department filter works; public explorer never exposes student names or private personal phone numbers (PDPA).
- [ ] **Track Lock:** Student confirms internship track once → selector becomes `disabled` on `/profile`; admin can unlock/change it in `/admin`.
- [ ] **Document Workflow, Self-Found Org & Multi-Round Re-Apply:**
  - Student can either select from Tier 1/2 OR submit a **self-found organization (`หาเอง`)** (officer can 1-click promote to Tier 1 PDPA-scrubbed).
  - Revision flow (`needs_revision`) lets student re-upload ONLY the rejected attachment without re-typing.
  - Rejection flow (`rejected_by_company`) archives Round 1, unlocks Round 2 while keeping track locked, reuses already-approved documents, and issues a new Round 2 Request Letter.
  - Download-first letter flow: Student downloads Request Letter → uploads Company Acceptance Proof → downloads Referral Letter.
- [ ] **Mentor Contact & 2-Layer Notifications:**
  - Mentor contact fields are visible ONLY to student owner, advisor, and admin (verified blocked from public/anon queries by RLS).
  - Navbar bell triggers on all 7 workflow events; Email notifications send on the 4 critical events (revision, request letter ready, referral letter ready, supervision/deadline).
- [ ] **Local NLP AI (Zero Lag):**
  - `lib/nlpMatching.ts` (TF-IDF + Cosine Similarity) combined with Rule-Based matching executes in `< 10ms` with zero external Cloud LLM calls, deterministic ranking, and factual match reasons (zero `%` display).
- [ ] **During/Post-Internship & Supervision:** Student submits logs/completion docs; advisor views supervision status & mentor contact.

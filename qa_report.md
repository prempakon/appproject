# QA Report — LRU Intern (v2)

**Date:** 2026-12-24  
**Scope:** Full UI/UX Audit Cleanup (15 items) + Real Supabase v2 DB & Storage Wiring Verification

---

## 1. Automated Checks Summary
| Check | Result | Notes |
| :--- | :--- | :--- |
| `node --test tests/conventions.test.mjs` | **PASS (6/6)** | All layer boundaries, route shapes, `<= 400` lines per file, and migration paths clean |
| `npm run lint` (`eslint`) | **PASS (0/0)** | 0 errors, 0 warnings |
| `npx tsc --noEmit` | **PASS (0)** | 0 TypeScript errors |
| `node --experimental-strip-types --test tests/nlp-matching.test.mjs` | **PASS (3/3)** | Local NLP TF-IDF + Cosine Similarity: 120 orgs in **4.0 ms** (`< 25ms`, zero Cloud API) |
| `npx next build --webpack` | **PASS (19/19)** | All 19 static pages + 5 dynamic routes compiled cleanly |

## 2. All 15 UI/UX & Frontend Audit Items Resolved
- **Deleted Dead Code & Legacy AI `%`:** Removed `components/WarmRibbonAccent.tsx`, legacy AI 6-axis `%` block & `DEMO_AI_SCORES` from `app/resume/view/page.tsx`, duplicate PDF button in `/resume/view`, duplicate `<Download />` icon in `/resume`, unused `ซิงก์ประกาศจาก API` button in `AdminInternshipPanel.tsx`, and replaced `LRU Portfolio` branding with `LRU Intern`.
- **Wired Real Supabase v2 DB & Storage (`lib/internshipWorkflowDb.ts`):**
  - Real file uploads to `portfolios/applications/<uid>/...` in `ApplicationFormCard` & `ApplicationProgressPanel` with clickable `เปิดดู ↗` links in `/advisor` and `/admin`.
  - Cross-device DB read/write for `internship_document_applications`, `notifications`, `preparation_calendar_events`, and `track_locked`.
  - DB-persisted Admin edits/promotions in `lib/internshipOverrides.ts`.
  - Auto-sync from `/applications` submission/acceptance/rejection to `/tracker` (`saveApplicationStatus`).
- **UI Hierarchy & Business-Rule Polish:**
  - `photoUrl` from `/profile` avatar passed into `<ResumePreview />` with show/hide toggle on A4; QR public sharing removed from `/resume` scope, replaced with private save + direct PDF download + `/applications` flow, and projects/certifications now render directly on the A4 sheet.
  - Single Primary CTA on `/profile` (`AccountProfileCard` downgraded to `btn-outline` for students).
  - Removed manual fake 4-stage stepper from `InternshipDetailPane` (replaced with read-only synced badge).
  - Replaced destructive major dropdown in `InternshipQuickBar` with read-only major badge.
  - Replaced fictional preview company on `/` (`IntroLanding`) with real CS 2/2569 `สำนักงานจังหวัดเลย`.
  - Moved `ซ่อนเอกสารส่วนตัวอัตโนมัติ` out of checkbox list in `ResumeStudioPanel` into plain informational note.
  - Live `ล็อกฝึกงาน` badge displayed in `AdminUsersPanel` main table row.
- **Academic Editorial UI Polish (Academic Navy `#1E3A5F` + `IBM Plex Sans Thai`):**
  - Updated Light/Dark tokens in `app/globals.css`, flattened shadows to crisp `1px` editorial borders, removed dead `--radar-*` / `.pdf-thumbnail` / `.file-size-limit` / `.exploration-badge` CSS.
  - Switched Thai font to `IBM Plex Sans Thai` in `app/layout.tsx` and made `NotificationBell` dropdown mobile-safe (`max-w-[calc(100vw-2rem)]`).
  - Removed manual Kanban (`/tracker` redirects to `/applications`) and Preparation Calendar UI; added 5-step visual status tracker & waiting hints inside `ApplicationProgressPanel.tsx`, upgraded `/advisor` KPIs/table to track real formal application statuses, and added complete PDPA-safe post-internship review loop (`PostInternshipReviewCard.tsx` → `/admin` Tab 4 queue → approved reviews auto-attach to Tier 1 orgs on `/internships`).
  - Refined table header density and `tabular-nums` alignment in `/advisor` and `/admin`.

## 3. Pending External Inputs (รอข้อมูลจริงจากคณะ)
1. รายชื่อสถานประกอบการจริงอีก 12 สาขาวิชา (CSV นำเข้าผ่าน `/admin` แท็บ 1)
2. ไฟล์แบบฟอร์มเอกสารราชการฉบับจริง (ใบสมัคร / หนังสือขอความอนุเคราะห์ / หนังสือส่งตัว / แบบฟอร์มนิเทศก์และประเมินผล)

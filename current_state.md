# Current State — LRU Intern (v2)

**Last Updated:** 2026-12-24  
**Project:** LRU Intern — Faculty of Science and Technology, Loei Rajabhat University  
**Status:** v2 Core Upgrade + Full UI/UX Audit Cleanup + Supabase v2 DB & Storage Wiring completed. Waiting for remaining real faculty documents/data (12 majors + official letter templates).

---

## 1. Tech Stack & Runtime
- **Framework:** Next.js `16.3.6` (App Router, Webpack build), React `19.2.8`, TypeScript `5`, Tailwind CSS `4`
- **Backend:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) — PostgreSQL, Auth (Email/Password + Google OAuth), Storage (`avatars`, `portfolios/applications/*`), Row Level Security (RLS)
- **Local AI (Zero-Lag):** `lib/nlpMatching.ts` — In-browser Local NLP (Thai/English Tokenizer, Skill Synonyms, TF-IDF + Cosine Similarity `< 10ms`, `$0` API cost, zero Cloud LLM calls, zero `%` display)
- **Notifications (2-Layer):** Layer 1 In-App Bell (`components/NotificationBell.tsx` synced with `public.notifications`) + Layer 2 Email API (`app/api/notifications/email/route.ts` via Resend for 4 critical workflow events)
- **Documents & QR:** `jspdf`, `html2canvas-pro`, `qrcode.react`, `lz-string`
- **Design System:** Clean Editorial / Academic Navy (Light default: `#FAFAFA` / `#FFFFFF` / Academic Navy `#1E3A5F` / Deep Navy `#132640` with `1px` `#E2E8F0` borders and `IBM Plex Sans Thai` + `Plus Jakarta Sans`) + Deep Slate (Dark: `#0B0D12` / `#111620`), with white A4 `[data-print-area]` + `@media print` preserved in all themes.

## 2. Implemented Routes & Real Wiring
- **Public:** `/` (`IntroLanding` with real `สำนักงานจังหวัดเลย` & `โรงพยาบาลเลย` preview data), `/login`, `/setup` (streamlined account creation — no premature avatar upload or track lock), `/auth/callback`, `/resume/view` (clean public resume without legacy AI 6-axis `%`), `/resume/[id]`
- **Protected Student Workspace:**
  - `/profile` — Account profile + avatar upload + 13 SciTech majors/skills/project summary + live Top-3 NLP match preview (preferred provinces section removed; single Primary CTA; track editable until formal application submission)
  - `/internships` — 2-Tier explorer (Browse All vs Match from My Profile), 13 SciTech majors, **22 real CS 2/2569 PDPA-scrubbed orgs**, Position/Department & Work Mode filters, read-only QuickBar major badge, read-only synced application status pill
  - `/applications` — Single source of truth for formal application submission (triggers **Locked Track Rule** on Round 1 submit) **AND built-in 5-step visual status tracker** (`ยื่นใบสมัคร → สาขาอนุมัติ → หนังสือขอฝึก → ใบตอบรับ & ส่งตัว → ออกฝึก & เสร็จสิ้น`), real file uploads to Supabase Storage (`lib/internshipWorkflowDb.ts`), self-found org proposals, multi-round revisions/re-apply, pre-letter cancel & post-letter change-org request, Download-First official letters, private mentor contacts (PDPA/RLS), during/post logs, and **PDPA-safe post-internship review submission** (`PostInternshipReviewCard.tsx`) feeding `/admin` review queue and live Tier 1 display
  - `/tracker`, `/main` — redirect to `/applications` (manual Kanban removed from Navbar so students have 4 crisp tabs: `ข้อมูล & ทักษะ`, `หาที่ฝึกงาน`, `ใบสมัคร & เอกสาร`, `เรซูเม่ A4`; Preparation Calendar UI removed)
  - `/resume` — 3-tab internship A4 PDF Resume Studio (`ข้อมูลผู้สมัคร`, `ทักษะ & โครงงาน`, `จัดหน้า A4`) displaying profile `photoUrl`, projects & certifications on A4, direct `ดาวน์โหลด PDF (A4)` + private DB save, and shortcut straight to `/applications` (QR public sharing removed from scope)
- **Staff:**
  - `/advisor` — Advisee KPIs, cross-device DB-synced Department Review Queue with clickable attachment links (`เปิดดู ↗`), private Mentor contact card, supervision notes, and CSV export
  - `/admin` — **4-Tab Management Hub**:
    1. `สถานประกอบการ & ประกาศ` (13 majors, CSV import, DB-persisted Edit/Promote/Create/Delete; legacy unused API sync button removed)
    2. `คิวใบสมัคร & ออกหนังสือ` (DB-synced 2-stage review with clickable document links, 1-click promote self-found org to Tier 1, Request/Referral letters, `etc.sci.lru@gmail.com` summary CSV export)
    3. `ผู้ใช้ อาจารย์ & ปลดล็อก` (live `ล็อกฝึกงาน` badge in table + DB-persisted Admin-only Unlock Track toggle)
    4. `คิวอนุมัติรีวิว` (review moderation; Preparation Calendar UI removed per user request)

## 3. Database & Security Baseline
- Migrations in `supabase/migrations/`:
  - `20261221_internship_platform.sql` — 6 core internship tables + 3-role RLS
  - `20261221_security_lockdown_resumes.sql` — drops `resumes_public_read`, revokes `anon` direct `SELECT` on `public.resumes`
  - `20261223_v2_workflow_and_notifications.sql` — adds `track_locked`, real-faculty org columns, `internship_document_applications`, `notifications`, `preparation_calendar_events` + strict 3-role RLS (mentor contact & private HR info protected)

## 4. Pending Faculty Inputs (รอข้อมูลจริงจากคณะ)
1. **รายชื่อสถานประกอบการจริงของอีก 12 สาขาวิชา** — ปัจจุบันมีข้อมูลจริงแล้ว **1/13 สาขา** (วท.บ.วิทยาการคอมพิวเตอร์ 2/2569 จำนวน 22 แห่ง) เมื่อได้ไฟล์ CSV จากคณะฯ สามารถนำเข้าผ่าน `/admin` แท็บ 1 ได้ทันทีโดยไม่ต้องแก้โค้ด
2. **ไฟล์แบบฟอร์มเอกสารราชการฉบับจริงจากคณะฯ** — แบบฟอร์มใบสมัคร, หนังสือขอความอนุเคราะห์, หนังสือส่งตัว, แบบฟอร์มบันทึก/นิเทศก์และประเมินผล เพื่อเปลี่ยนเทมเพลต HTML ใน `lib/internshipWorkflow.ts` ให้ตรงตราครุฑ/เลขที่หนังสือจริง 100%

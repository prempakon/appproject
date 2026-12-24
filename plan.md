# Implementation Plan — LRU Intern v2

**Status:** Waiting on Phase 0 (Faculty source documents & advisor title approval) before executing code changes in one clean upgrade cycle.

---

## Phase 0 — Requirements & Source Documents (Current Gate)
- [x] Collect preparation calendar (AY 2569–2570, 13 curricula, 13 activities / 44 hrs).
- [x] Collect real CS placement summary (2/2569, `4124903-64`, 22 organizations, 30 students).
- [x] Deliver updated Advisor Proposal (`docs/LRU_Intern_Advisor_Proposal.md` & `.txt`) with Local NLP (TF-IDF + Cosine Similarity) design and missing-items checklist.
- [ ] Advisor approves final project title & Local NLP scope.
- [ ] Collect official list of 13 majors + historical org data for remaining 12 majors.
- [ ] Collect official forms: application form, request letter, referral letter, required attachments list, during/post-internship & supervision forms.

## Phase 1 — Schema, 13 Majors & Track Lock
- [ ] Write SQL migration `supabase/migrations/<date>_v2_workflow_and_13_majors.sql` (new org columns, `track_locked`, formal application/attachment/letter tables, private storage bucket policies, 3-role RLS).
- [ ] Expand `SCITECH_MAJORS`, `MAJOR_SKILL_CATALOG`, and `INTERNSHIP_PROVINCES` to all 13 majors and real provinces.
- [ ] Seed/import real CS 22 organizations (PDPA-scrubbed) + remaining 12 majors.
- [ ] Implement track confirmation + lock in `/setup` and `/profile`, plus admin-only unlock in `/admin`.
- [ ] Add `ตำแหน่ง/แผนกที่ฝึก` filter in `/internships`.

## Phase 2 — Formal Document Workflow, Multi-Round Re-Apply & Notifications
- [ ] Build student application form + **self-found organization (`หาเอง`)** option + certified attachment uploader (`สำเนาบัตร ปชช.`, `Resume`, etc.) in private Supabase Storage.
- [ ] Build 2-stage review (Department → Officer), **return for revision (`needs_revision`)** with partial file re-upload, and **company rejection (`rejected_by_company`)** archiving Round 1 & unlocking Round 2 (reusing approved files while keeping track locked).
- [ ] Build Download-first letter flow: Officer uploads Request Letter → Student downloads & sends to company → Student uploads Company Acceptance Proof → Officer uploads Referral Letter → Student downloads.
- [ ] Build 2-layer notifications: `notifications` table + Navbar bell (7 events) + Email alerts for 4 critical milestones (Resend/SMTP).
- [ ] Upgrade `/admin` to 4 tabs (Organizations CRUD 13 majors, Applications & Letters queue + `etc.sci.lru@gmail.com` export, Users/Track Unlock, Reviews & 44-hr Calendar).

## Phase 3 — Zero-Lag Local NLP AI Engine
- [ ] Implement `lib/nlpMatching.ts` (Thai/English tokenization + TF-IDF + Cosine Similarity) combined with Rule-Based matching (`< 10ms`, zero Cloud LLM API calls).
- [ ] Add unit tests in `tests/` verifying deterministic ranking, synonym handling, and `< 10ms` latency on 100+ organizations.

## Phase 4 — Mentor Info, During/Post-Internship & Supervision
- [ ] Add private **Mentor / Site Supervisor contact form** (PDPA/RLS-protected) + student during-internship log & post-internship document submission.
- [ ] Add advisor/supervisor supervision tracking view (with direct mentor contact display) in `/advisor`.

## Phase 5 — Verification & Release
- [ ] Run full QA checklist (`qa_spec.md`) and update `qa_report.md`.
- [ ] Verify `npm run check` (conventions 6/6, ESLint 0, TypeScript 0) and `npx next build --webpack` (0 errors).
- [ ] Update final 5-chapter report guide (`docs/LRU_Intern_Project_Report_Guide.txt`).

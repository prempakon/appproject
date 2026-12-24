# Upgrade Specification — LRU Intern v2 (13 Majors + Document Workflow + Local NLP)

**Target Version:** v2.0  
**Status:** DRAFT — Blocked on 5 faculty source documents before full implementation (see Section 6).

---

## 1. Objectives
1. Expand the platform from 5 sample majors to all **13 curricula/majors** of the Faculty of Science and Technology, Loei Rajabhat University.
2. Enforce the advisor's **immutable internship track rule** (once confirmed by a student, `ฝึกประสบการณ์วิชาชีพ` vs `สหกิจศึกษา` cannot be changed by the student; admin-only unlock).
3. Implement the real **Student ↔ Department/Advisor ↔ Faculty Officer Document Workflow** (application form + certified attachments → request letter download → referral letter download → during/post-internship & supervision records).
4. Integrate a **Zero-Lag Local NLP AI Engine (TF-IDF + Cosine Similarity)** that satisfies academic & practical AI goals with `< 10ms` execution, `$0` API cost, and zero Cloud LLM bottlenecks.

---

## 2. Core Domain Upgrades

### 2.1 13 Majors & Real Organization Schema
- Replace the 5-major list in `lib/internshipMatching.ts` with the official **13 SciTech majors**.
- Expand `internship_organizations` (Tier 1) to match the real faculty summary structure (`2/2569` format):
  - `name`, `department` (แผนก/กลุ่มงาน), `address` (full address + postal code), `province` (add `เชียงใหม่`, `หนองบัวลำภู`, `สกลนคร`, etc.), `position_title` (ตำแหน่งงาน), `work_mode` (`Onsite` | `Hybrid` | `Online`), `contact_name`, `contact_position`, `contact_phone`, `contact_email`, `majors[]`, `skills[]`, `senior_count`, `latest_year`.
- **PDPA rule:** Public/student explorer views show only organization, department, position, province, mode, skills, and `senior_count` — NEVER student names or private personal phone numbers. Contact/recipient fields are restricted to staff and formal letter generation.
- Add **position / department (`ตำแหน่ง/แผนกที่ฝึก`)** filter alongside major, skill, province, and work mode.

### 2.2 Locked Internship Track Rule
- Add `track_locked boolean not null default false` and `track_locked_at timestamptz` to `student_internship_preferences`.
- Student must explicitly confirm their track (`ฝึกประสบการณ์วิชาชีพ` or `สหกิจศึกษา`) with a clear warning (`เลือกแล้วไม่สามารถเปลี่ยนเองได้`).
- Once locked, the track selector is `disabled` in `/profile`; only `admin` can unlock/modify it in `/admin`.

### 2.3 Formal Document Workflow (Student ↔ Department ↔ Faculty Officer)
1. **Application Submission & Self-Found Organization (`student_applications` upgrade):**
   - Student selects an organization from Tier 1/2 OR clicks **`+ เสนอสถานประกอบการใหม่ (หาเอง)`** (entering org name, department, full address + postal code, province, position, work mode, and letter recipient details — tagged `รอตรวจสอบหน่วยงานใหม่` so officer can 1-click add it to Tier 1 PDPA-scrubbed).
   - Student fills the official faculty application fields (prefilled from `/profile`) and uploads required **certified true copy (`เซ็นสำเนาถูกต้อง`)** attachments (ID card copy, Transcript, A4 Resume PDF) into a private Supabase Storage bucket with strict owner/advisor/admin RLS.
2. **Department Review & Revision Flow (`needs_revision`):**
   - Department lead / advisor verifies student applications and either approves to Faculty Officer queue (exportable in `etc.sci.lru@gmail.com` summary format) OR clicks **ส่งกลับแก้ไข** with a reason — student sees an alert and re-uploads ONLY the failed file without re-typing the form.
3. **Request Letter → Company Acceptance → Referral Letter (Download-First Flow):**
   - Officer generates/uploads **Request Letter (`หนังสือขอความอนุเคราะห์`)** → **Student downloads it** (with attachments/Resume A4) and sends it to the company *(optional officer flag if faculty mailed it directly)*.
   - Once accepted, **Student uploads Company Acceptance Proof** (photo/PDF/email screenshot) → Officer verifies and uploads **Referral Letter (`หนังสือส่งตัว`)** → **Student downloads Referral Letter** for reporting day.
4. **Company Rejection & Multi-Round Re-Apply (`rejected_by_company`):**
   - If the company declines, student (or officer) marks the round as `rejected_by_company` with a brief reason.
   - Round 1 is archived into history (never deleted), unlocking **ยื่นคำขอรอบที่ 2** while keeping **internship track locked** and **reusing already-approved profile/documents** (student only selects the new organization and gets a new Round 2 Request Letter). `/advisor` tags the student clearly (`ยื่นรอบที่ 2`).
5. **Mentor Contact Info, During/Post-Internship & Supervision (`นิเทศก์`):**
   - During onboarding / during-internship log, student records **Mentor / Site Supervisor Contact Info** (`mentor_name`, `mentor_position`, `mentor_phone`, `mentor_email`, optional `mentor_line`) — distinct from HR/letter recipient and **strictly private via RLS** (visible only to student owner, advisor/supervisor, and admin; never public).
   - Student submits during-internship logs, post-internship documents, and tagged review; advisor schedules supervision using mentor contact info.

### 2.4 Admin Hub v2 (`/admin` — Expanded 4-Tab Operations)
1. **Tab 1 — Organizations (13 Majors) & Postings:** CSV import, **Create / Edit / Delete** Tier 1 organizations with full real-faculty fields (`department`, full `address`, `position_title`, private `contact_*` recipient details), 1-click approve self-found organizations, plus Tier 2 manual posting & API sync.
2. **Tab 2 — Applications Queue & Official Letters:** 2-stage approval queue (Department Lead → Faculty Officer), inspect certified attachments, **return for revision (`ตีกลับแก้ไข`)**, inspect company acceptance proof, generate/upload multi-round **Request Letter** and **Referral Letter** for student download, and export branch summary table (`etc.sci.lru@gmail.com` format).
3. **Tab 3 — Users, Advisors & Track Unlock:** Manage user roles (`student`/`advisor`/`admin`), assign advisors, **Admin-only Unlock Track** override for student track mistakes, and export CSV.
4. **Tab 4 — Reviews & Preparation Calendar:** Approve/hide/restore post-internship reviews into Tier 1, and manage the annual 13-activity (44-hour) preparation calendar without code edits.

### 2.5 Two-Layer Notification System
- **Layer 1 — In-App Bell Notification (Core, $0):** `notifications` table (`id`, `user_id`, `title`, `message`, `link`, `is_read`, `created_at` with owner-only RLS) + unread-count bell icon on Navbar for all 3 roles covering 7 events: (1) Application submitted/re-submitted → Advisor/Admin, (2) Returned for revision → Student, (3) Department approved → Admin/Student, (4) Request/Referral Letter ready → Student, (5) Company acceptance uploaded → Admin/Advisor, (6) Company rejected (Round 2 unlocked) → Advisor/Admin, (7) Mentor info/post-internship/review submitted → Advisor/Admin.
- **Layer 2 — Email Notification (4 Critical Events):** Triggered via Resend (free tier 3,000/mo) or SMTP using existing signup emails (preferred over discontinued LINE Notify & complex LINE OA) for: (1) Revision required, (2) Request Letter ready to download, (3) Referral Letter ready to download, (4) Supervision / post-internship deadline reminder.

---

## 3. Zero-Lag Local NLP AI Engine (`lib/nlpMatching.ts`)

- **Algorithm:** TF-IDF (Term Frequency – Inverse Document Frequency) + **Cosine Similarity** implemented in pure TypeScript (`lib/nlpMatching.ts`) with Thai/English tokenization and Skill Synonym canonicalization.
- **Inputs:** Student skills + project summary (`StudentInternshipProfile`) compared against each organization's position title, department, required skills, and job description.
- **Integration:** Combined with deterministic Rule-Based criteria (13-major filter, skill overlap, senior placement count, province, work mode) to rank Tier 1 and Tier 2 places.
- **Properties:**
  - Runs locally in `< 10ms` per query — zero Cloud LLM calls, zero rate limits, `$0` token cost.
  - Privacy-safe (PDPA): student data never leaves the application/Supabase boundary.
  - Transparent output: displays factual match reasons & matched/missing skills (never random `%` scores).

---

## 4. Non-Functional & Architecture Constraints
- Every new/edited file under `app/`, `components/`, `lib/`, `context/` stays `<= 400` lines.
- All SQL schema/RLS changes go in `supabase/migrations/YYYYMMDD_<slug>.sql`.
- `app/` routes call `lib/` helpers (never direct `supabaseClient` imports).
- White A4 `[data-print-area]` + `@media print` remains strictly white background with dark ink in both Light and Dark themes.
- `npm run check` and `npx next build --webpack` must exit `0`.

---

## 5. Blocking Inputs Required From Faculty Before Implementation
1. Official list of all **13 majors/curricula** + historical organization lists for the other **12 majors** (CS 22 orgs already received).
2. Official **Internship / Cooperative Education Application Form** (exact field list & form code).
3. Sample **Request Letter (`หนังสือขอความอนุเคราะห์`)** and **Referral Letter (`หนังสือส่งตัว`)**.
4. Official list of **mandatory certified attachments** (`เซ็นสำเนาถูกต้อง`).
5. Sample **During-Internship Log**, **Post-Internship Documents**, and **Supervision Form (`นิเทศก์`)**.
6. Advisor confirmation of final project title and approval boundaries between Department Lead vs Faculty Officer.

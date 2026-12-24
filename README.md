# LRU Intern — ระบบบริหารจัดการและจับคู่สถานที่ฝึกงาน คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย

แพลตฟอร์มเว็บแอปพลิเคชันสำหรับบริหารจัดการการฝึกประสบการณ์วิชาชีพ สหกิจศึกษา และจับคู่สถานที่ฝึกงานด้วย **Local NLP AI** (Rule-Based + TF-IDF & Cosine Similarity `< 10ms` · ไม่มี Cloud LLM · 0 บาท) ครบวงจรสำหรับคณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย

## เอกสารหลัก (Spec-Driven & Advisor Proposal)
- **เสนออาจารย์ที่ปรึกษา:** [docs/LRU_Intern_Advisor_Proposal.md](./docs/LRU_Intern_Advisor_Proposal.md) | [ฉบับ Plain Text](./docs/LRU_Intern_Advisor_Proposal.txt)
- **Spec-Driven Docs (รากโปรเจกต์):**
  - [current_state.md](./current_state.md) — สถานะระบบปัจจุบัน (Baseline v1)
  - [upgrade_spec.md](./upgrade_spec.md) — สเปกอัปเกรด v2 (13 สาขา, Workflow เอกสาร, Track Lock, Local NLP TF-IDF/Cosine Similarity)
  - [plan.md](./plan.md) — แผนการพัฒนาแบ่งเฟส
  - [qa_spec.md](./qa_spec.md) — เกณฑ์ทดสอบและเงื่อนไขการผ่าน (Acceptance Criteria)
  - [qa_report.md](./qa_report.md) — บันทึกผลการตรวจสอบล่าสุด

## เทคโนโลยีหลัก
- **Frontend & API:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4
- **Backend & Security:** Supabase (PostgreSQL, Authentication + Google OAuth, Storage, Row Level Security)
- **PDF & QR Code:** `jsPDF`, `html2canvas-pro`, `qrcode.react`
- **Matching AI (v2):** Local NLP (TF-IDF + Cosine Similarity) ร่วมกับ Rule-Based Matching (`< 10ms`, ไม่ต้องใช้ Cloud LLM API)

## การรันและตรวจสอบคุณภาพโค้ด

```bash
npm install
npm run dev
npm run check
npm run build
```

ต้องตั้งค่า `.env` ด้วย `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` และ `ADMIN_EMAILS`

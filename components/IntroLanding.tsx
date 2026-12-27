import React from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, MapPin } from 'lucide-react';

const WORKFLOW_ROWS = [
  {
    num: '01',
    title: 'ระบุสาขา ทักษะ และโครงงานที่เคยทำ',
    desc: 'บันทึกทักษะที่มีและโครงงานเด่น เพื่อใช้เป็นเกณฑ์คัดกรองและดึงข้อมูลไปจัดเรซูเม่ต่อได้ทันที แก้ไขได้ตลอดเวลา',
  },
  {
    num: '02',
    title: 'สำรวจและจับคู่ที่ฝึกงาน 2 ชั้น',
    desc: 'เทียบฐานข้อมูลฝึกงานจริงของคณะฯ คู่กับประกาศเปิดรับใหม่ แสดงเหตุผลและทักษะที่ตรงกันแบบตรวจสอบได้ หรือเลือกดูทั้งหมดได้ทันที',
  },
  {
    num: '03',
    title: 'ยื่นใบสมัคร & หนังสือราชการครบวงจร',
    desc: 'ส่งใบสมัครพร้อมเอกสารรับรองสำเนาถูกต้อง ดาวน์โหลดหนังสือขอความอนุเคราะห์–ส่งตัว และติดตามสถานะการฝึกได้ในที่เดียว',
  },
  {
    num: '04',
    title: 'ส่งออกเรซูเม่ A4 พื้นขาวพร้อมแนบใบสมัคร',
    desc: 'นำข้อมูลโปรไฟล์ ทักษะ และโครงงานมาจัดลงหน้ากระดาษ A4 พื้นขาวมาตรฐาน พร้อมดาวน์โหลดเป็น PDF เพื่อแนบยื่นสมัครฝึกงานได้ทันที',
  },
] as const;

const ROLE_COLUMNS = [
  {
    role: 'นักศึกษา',
    lead: 'ตั้งแต่ปี 3–4 ที่เตรียมฝึกประสบการณ์',
    desc: 'ค้นหาและจับคู่สถานที่ฝึกงานจากฐานข้อมูลฝึกงานจริงของคณะฯ พร้อมเทียบทักษะแบบโปร่งใส ยื่นใบสมัครและออกหนังสือราชการ และพิมพ์เรซูเม่ A4 ได้จบในระบบเดียว',
  },
  {
    role: 'อาจารย์ที่ปรึกษา',
    lead: 'ติดตามความคืบหน้านักศึกษาในความรับผิดชอบ',
    desc: 'เห็นภาพรวมชัดเจนว่านักศึกษาคนใดได้ที่ฝึกงานแล้ว อยู่ระหว่างรอสัมภาษณ์ หรือยังต้องได้รับคำแนะนำเพิ่มเติม โดยไม่ต้องไล่เช็กจากแชตหลายกลุ่ม',
  },
  {
    role: 'เจ้าหน้าที่คณะฯ',
    lead: 'ดูแลฐานข้อมูลประวัติและประกาศเปิดรับ',
    desc: 'นำเข้าไฟล์ CSV ประวัติฝึกงานจริงประจำปี อัปเดตประกาศรับนักศึกษาฝึกงานจากหน่วยงานท้องถิ่น ออกหนังสือขอฝึก–ส่งตัว และตรวจสอบรีวิวก่อนเผยแพร่',
  },
] as const;

const SAMPLE_SKILLS = ['React', 'Next.js', 'TypeScript', 'SQL', 'Git'] as const;

export function IntroLanding() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* Band 1: Asymmetric Editorial Hero */}
      <section className="mx-auto max-w-[1280px] px-4 py-14 md:px-6 md:py-20 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16">
          <div>
            <p className="text-[13.5px] font-semibold tracking-tight text-[var(--ink-2)]">
              คณะวิทยาศาสตร์และเทคโนโลยี · มหาวิทยาลัยราชภัฏเลย
            </p>
            <h1 className="mt-4 text-[2.25rem] font-extrabold leading-[1.32] tracking-[-0.02em] text-[var(--ink)] sm:text-[2.85rem] lg:text-[3.15rem]">
              หาที่ฝึกงานที่ใช่ตามสายเรียน
              <span className="mt-1.5 block text-[var(--ink-3)]">
                ครบตั้งแต่จับคู่ถึง<span className="whitespace-nowrap">เรซูเม่ A4</span>
              </span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-[15.5px] leading-[1.7] text-[var(--ink-2)]">
              เทียบสาขาวิชาและทักษะของคุณกับฐานข้อมูลหน่วยงานและประกาศรับฝึกงานจริง
              แสดงเหตุผลที่ตรงกันชัดเจน โดยไม่มีการสุ่มคะแนน
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/login" className="btn-brand !h-11 !px-6 !text-[14.5px]">
                เข้าสู่ระบบใช้งาน
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/setup" className="btn-outline !h-11 !px-6 !text-[14.5px]">
                สมัครสมาชิกนักศึกษา
              </Link>
            </div>
          </div>

          {/* Software Window Frame Preview (static, non-interactive) */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                </span>
                <span className="ml-2 text-[12px] font-semibold text-[var(--ink-2)]">
                  LRU Intern · หาที่ฝึกงาน
                </span>
              </div>
              <span className="text-[11.5px] font-medium text-[var(--ink-3)]">
                ตัวอย่างหน้าจอ
              </span>
            </div>

            <div className="divide-y divide-[var(--border)]">
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[14px] font-extrabold text-[var(--accent)]">SL</div>
                    <div>
                      <p className="text-[15px] font-bold leading-snug text-[var(--ink)]">สำนักงานจังหวัดเลย</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[13px] text-[var(--ink-2)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" aria-hidden="true" />
                        จ.เลย · กลุ่มงานบริหารทรัพยากรบุคคลและสารสนเทศ
                      </p>
                    </div>
                  </div>
                  <span className="badge-verified shrink-0 rounded-md px-2 py-0.5 text-[11.5px] font-semibold">เคยรับ นศ. 2 คน</span>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="badge-cobalt rounded-md px-2 py-0.5 text-[12px] font-semibold">ทักษะตรง 5/6 รายการ</span>
                  {SAMPLE_SKILLS.map((skill) => (
                    <span key={skill} className="rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[12px] font-medium text-[var(--ink-2)]">{skill}</span>
                  ))}
                  <span className="badge-neutral rounded-md px-2 py-0.5 text-[12px] font-medium">Docker</span>
                </div>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[14px] font-extrabold text-[var(--ink)]">LH</div>
                    <div>
                      <p className="text-[15px] font-bold leading-snug text-[var(--ink)]">ศูนย์เทคโนโลยีสารสนเทศ โรงพยาบาลเลย</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[13px] text-[var(--ink-2)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" aria-hidden="true" />
                        จ.เลย · ดูแลระบบสารสนเทศโรงพยาบาลและฐานข้อมูล
                      </p>
                    </div>
                  </div>
                  <span className="badge-verified shrink-0 rounded-md px-2 py-0.5 text-[11.5px] font-semibold">เคยรับ นศ. 11 คน</span>
                </div>
                <p className="mt-2.5 pl-[58px] text-[12.5px] text-[var(--ink-3)]">ยืนยันจากประวัติฝึกงานจริงปี 2568 · หน่วยงานรัฐใกล้จังหวัดเลย</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-3">
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)]">
                <FileText className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                เรซูเม่ A4 พื้นขาว พร้อมดาวน์โหลด PDF แนบใบสมัคร
              </span>
              <span className="badge-neutral shrink-0 rounded-md px-2 py-0.5 text-[11.5px] font-semibold">ดึงจากโปรไฟล์</span>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Hairline Spec-Row Workflow */}
      <section className="border-y border-[var(--border)] bg-[var(--bg-surface)] py-16 md:py-20">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-4 md:px-6 lg:grid-cols-[0.42fr_0.58fr] lg:gap-16">
          <div>
            <h2 className="text-[1.75rem] font-extrabold leading-[1.22] tracking-[-0.02em] text-[var(--ink)] sm:text-[2rem]">
              ครบวงจรตั้งแต่เตรียมตัวจนถึงวันส่งใบสมัคร
            </h2>
            <p className="mt-4 max-w-[40ch] text-[15px] leading-[1.7] text-[var(--ink-2)]">
              ขั้นตอนทั้งหมดออกแบบให้ใช้ข้อมูลชุดเดียวกัน จับคู่ตามเงื่อนไขที่กำหนดชัดเจน
              ไม่มีการเดาสุ่มผลลัพธ์ และไม่บังคับกรอกข้อมูลซ้ำซ้อนเมื่อต้องจัดทำเรซูเม่
            </p>
          </div>

          <ol className="divide-y divide-[var(--border)] border-t border-[var(--border)] lg:border-t-0">
            {WORKFLOW_ROWS.map((row) => (
              <li key={row.num} className="grid grid-cols-[2.75rem_1fr] items-baseline gap-4 py-6 first:pt-5 lg:first:pt-0 last:pb-0">
                <span className="font-display text-[13.5px] font-bold tabular-nums text-[var(--accent)]">{row.num}</span>
                <div>
                  <h3 className="text-[17px] font-bold leading-snug text-[var(--ink)]">{row.title}</h3>
                  <p className="mt-1.5 max-w-[56ch] text-[14.5px] leading-[1.68] text-[var(--ink-2)]">{row.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Band 3: Contrasting Obsidian 3-Role Band + Closing CTA */}
      <section className="border-t border-white/10 bg-[#132640] py-16 text-white md:py-20">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6">
          <div className="max-w-[48ch]">
            <h2 className="text-[1.75rem] font-extrabold leading-[1.22] tracking-[-0.02em] text-white sm:text-[2rem]">
              ออกแบบเพื่อ 3 บทบาทของคณะวิทยาศาสตร์และเทคโนโลยี
            </h2>
            <p className="mt-3 text-[15px] leading-[1.68] text-slate-300">
              ข้อมูลทุกส่วนเชื่อมถึงกันอย่างเป็นระบบ พร้อมสิทธิ์การเข้าถึงแยกตามหน้าที่ของผู้ใช้งาน
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
            {ROLE_COLUMNS.map((item) => (
              <div key={item.role} className="border-t border-white/15 pt-5">
                <h3 className="text-[18px] font-bold text-white">{item.role}</h3>
                <p className="mt-1 text-[13.5px] font-medium text-slate-400">{item.lead}</p>
                <p className="mt-3 text-[14.5px] leading-[1.7] text-slate-300">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-6 border-t border-white/15 pt-8">
            <div>
              <p className="text-[17px] font-bold text-white">พร้อมเริ่มต้นวางแผนฝึกงานแล้วหรือยัง</p>
              <p className="mt-1 text-[14.5px] text-slate-300">เข้าสู่ระบบด้วยบัญชีของคุณ หรือสมัครสมาชิกนักศึกษาใหม่ได้ทันที</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/login" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[14.5px] font-bold text-[#132640] transition-colors hover:bg-slate-200">
                เข้าสู่ระบบ
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/setup" className="inline-flex h-11 items-center justify-center rounded-xl border border-white/25 px-6 text-[14.5px] font-semibold text-white transition-colors hover:bg-white/10">
                สมัครสมาชิกนักศึกษา
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Public-Link Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-[13px] text-[var(--ink-2)] md:px-6">
          <p><strong className="font-bold text-[var(--ink)]">LRU Intern</strong> · คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย</p>
          <div className="flex items-center gap-5 font-semibold">
            <Link href="/login" className="transition-colors hover:text-[var(--ink)]">เข้าสู่ระบบ</Link>
            <Link href="/setup" className="transition-colors hover:text-[var(--ink)]">สมัครสมาชิก</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ResumePreview from '../../components/ResumePreview';
import {
  decodeResumePayload,
  loadPublicResume,
  normalizeResume,
  publicResumeData,
} from '../../../lib/resume';
import { downloadElementAsPdf } from '../../../lib/pdf';
import { DEMO_PROFILES, type DemoProfile } from '../../../lib/demoProfiles';
import type { ResumeData, ResumeSupportingDocument, ScoreDimensions } from '../../../lib/platform.types';

const AXIS_DEFS: { key: keyof ScoreDimensions; label: string; desc: string; bar: string }[] = [
  { key: 'technical', label: 'ทักษะเทคนิค', desc: 'ความชำนาญเฉพาะทาง', bar: 'bg-blue-500' },
  { key: 'soft', label: 'ทักษะทั่วไป', desc: 'การปรับตัวและการทำงานร่วมกับผู้อื่น', bar: 'bg-violet-500' },
  { key: 'management', label: 'การบริหารจัดการ', desc: 'การวางแผนและควบคุมงาน', bar: 'bg-indigo-500' },
  { key: 'accuracy', label: 'ความแม่นยำของข้อมูล', desc: 'ความถูกต้องและน่าเชื่อถือของหลักฐาน', bar: 'bg-emerald-500' },
  { key: 'communication', label: 'การสื่อสาร', desc: 'การเรียบเรียงและนำเสนอผลงาน', bar: 'bg-amber-500' },
  { key: 'creativity', label: 'ความคิดสร้างสรรค์', desc: 'การคิดริเริ่มและแก้ปัญหา', bar: 'bg-purple-500' },
];

const DEMO_AI_SCORES: ScoreDimensions = {
  technical: 84,
  soft: 80,
  management: 72,
  accuracy: 88,
  communication: 82,
  creativity: 78,
};

const PRIVATE_DOC_RE = /กยศ|student\s*loan|บัตรประชาชน|citizen\s*id|\bid\s*card\b|ใบขับขี่|passport|หนังสือเดินทาง|เอกสารอื่นๆ/i;

type AnalysisRow = Record<string, unknown>;

function asScoreRecord(value: unknown): Partial<ScoreDimensions> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const rec = value as Record<string, unknown>;
  const out: Partial<ScoreDimensions> = {};
  for (const axis of AXIS_DEFS) {
    const n = Number(rec[axis.key]);
    if (Number.isFinite(n)) out[axis.key] = Math.min(100, Math.max(0, Math.round(n)));
  }
  return Object.keys(out).length > 0 ? out : null;
}

function pickAnalysisScores(row: AnalysisRow | null): ScoreDimensions | null {
  if (!row) return null;
  const radar = asScoreRecord(row.radar_scores) ?? asScoreRecord(row.scores);
  const pick = (v: unknown, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : fallback;
  };
  const base: ScoreDimensions = {
    technical: pick(row.technical, radar?.technical ?? 0),
    soft: pick(row.soft, radar?.soft ?? 0),
    management: pick(row.management, radar?.management ?? 0),
    accuracy: pick(row.accuracy, radar?.accuracy ?? 0),
    communication: pick((row as { communication?: unknown }).communication, radar?.communication ?? 0),
    creativity: pick((row as { creativity?: unknown }).creativity, radar?.creativity ?? 0),
  };
  return Object.values(base).some((v) => v > 0) ? base : null;
}

function pickAnalysisNote(row: AnalysisRow | null, key: keyof ScoreDimensions): string | null {
  if (!row) return null;
  const containers: unknown[] = [
    row.skill_notes,
    row.skillNotes,
    row.notes,
    row.radar_scores,
    row.scores,
    row.result,
    row.analysis,
    row.data,
    row.breakdown,
  ];
  for (const container of containers) {
    if (!container || typeof container !== 'object') continue;
    const rec = container as Record<string, unknown>;
    const aliases = [key, `${key}_note`, key === 'soft' ? 'general' : '', key === 'accuracy' ? 'data_accuracy' : ''].filter(Boolean);
    for (const alias of aliases) {
      const value = rec[alias];
      if (typeof value === 'string' && value.trim().length > 8) return value.trim();
      if (value && typeof value === 'object') {
        const nested = (value as Record<string, unknown>).note ?? (value as Record<string, unknown>).text;
        if (typeof nested === 'string' && nested.trim().length > 8) return nested.trim();
      }
    }
    for (const sub of ['_notes', 'notes', 'breakdown', 'details'] as const) {
      const inner = rec[sub];
      if (inner && typeof inner === 'object') {
        const innerRec = inner as Record<string, unknown>;
        for (const alias of aliases) {
          const value = innerRec[alias];
          if (typeof value === 'string' && value.trim().length > 8) return value.trim();
        }
      }
    }
  }
  return null;
}

function docCategory(doc: ResumeSupportingDocument): 'cert' | 'project' | 'activity' | 'other' {
  const hay = `${doc.category} ${doc.title}`;
  if (/เกียรติบัตร|ใบรับรอง|certificate|certification|รางวัล|award/i.test(hay)) return 'cert';
  if (/ผลงาน|โปรเจกต์|project|portfolio|โครงงาน|ชิ้นงาน/i.test(hay)) return 'project';
  if (/กิจกรรม|อบรม|seminar|training|workshop|อบรม|สัมมนา/i.test(hay)) return 'activity';
  return 'other';
}

const DOC_TABS: { key: 'cert' | 'project' | 'activity' | 'other'; label: string }[] = [
  { key: 'cert', label: 'ใบรับรอง / เกียรติบัตร' },
  { key: 'project', label: 'ผลงาน / โปรเจกต์' },
  { key: 'activity', label: 'กิจกรรม / อบรม' },
  { key: 'other', label: 'เอกสารที่อนุมัติ' },
];

function isImageUrl(url: string, fileType: string): boolean {
  return /image|jpe?g|png|webp|gif/i.test(`${fileType} ${url}`) || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url);
}

function escapeVcf(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export default function PublicResumePage() {
  return (
    <Suspense fallback={<ResumeLoading />}>
      <PublicResumeViewer />
    </Suspense>
  );
}

function ResumeLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9ff] p-6">
      <div className="text-center">
        <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="text-sm font-bold text-slate-500">กำลังโหลดเรซูเม่...</p>
      </div>
    </main>
  );
}

function PublicResumeViewer() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<ResumeData | null>(null);
  const [demo, setDemo] = useState<DemoProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisRow | null>(null);
  const [activeDoc, setActiveDoc] = useState<ResumeSupportingDocument | null>(null);
  const [docFilter, setDocFilter] = useState<string>('all');
  const previewRef = useRef<HTMLDivElement>(null);

  const showAi = searchParams.get('showAi') !== '0';

  useEffect(() => {
    let cancelled = false;
    const slug = searchParams.get('slug');
    const payload = searchParams.get('d');
    const userIdParam =
      (searchParams.get('userId') ?? searchParams.get('id') ?? searchParams.get('uid') ?? '').trim();
    const demoId = searchParams.get('demo');

    (async () => {
      try {
        // Demo profile: ?demo=<id> renders a sample resume + sample AI scores.
        // Bare /resume/view with no identifiers falls back to the teacher demo
        // so QR-style links never dead-end.
        const demoProfile =
          demoId
            ? DEMO_PROFILES.find((p) => p.id === demoId) ?? DEMO_PROFILES[0] ?? null
            : !slug && !payload && !userIdParam
              ? DEMO_PROFILES[0] ?? null
              : null;
        if (demoProfile) {
          if (!cancelled) {
            setDemo(demoProfile);
            setData(publicResumeData(normalizeResume(demoProfile.resume)));
          }
          return;
        }

        let resume: ResumeData | null = null;
        let ownerId: string | null = null;
        if (slug) {
          const [loaded, owner] = await Promise.all([
            loadPublicResume(slug),
            (async () => {
              try {
                const { supabase } = await import('../../../lib/supabaseClient');
                const { data: row } = await supabase
                  .from('resumes')
                  .select('user_id')
                  .eq('slug', slug)
                  .eq('is_public', true)
                  .maybeSingle();
                return (row as { user_id?: string } | null)?.user_id ?? null;
              } catch {
                return null;
              }
            })(),
          ]);
          resume = loaded;
          ownerId = owner;
        } else if (payload) {
          resume = decodeResumePayload(payload);
        } else if (userIdParam) {
          // Short QR links carry only the owner's user id. Prefer the
          // read-only public API (works for unauthenticated scanners even
          // when RLS blocks direct table reads), then fall back to a direct
          // Supabase query.
          try {
            const res = await fetch(`/api/resume/public?userId=${encodeURIComponent(userIdParam)}`);
            if (res.ok) {
              const body = (await res.json()) as {
                resume?: unknown;
                analysis?: AnalysisRow | null;
              };
              if (body.resume) {
                resume = normalizeResume(body.resume);
                ownerId = userIdParam;
                if (body.analysis && !cancelled) setAnalysis(body.analysis);
              }
            }
          } catch {
            // API unavailable — try the direct table read below.
          }
          if (!resume) {
            try {
              const { supabase } = await import('../../../lib/supabaseClient');
              const { data: row, error: rowError } = await supabase
                .from('resumes')
                .select('data,is_public')
                .eq('user_id', userIdParam)
                .eq('is_public', true)
                .order('updated_at', { ascending: false })
                .limit(1)
                .maybeSingle();
              if (!rowError && row) {
                resume = normalizeResume((row as { data?: unknown }).data);
                ownerId = userIdParam;
              }
            } catch {
              resume = null;
            }
          }
        }

        if (!resume) {
          if (!cancelled) setError('ไม่พบเรซูเม่นี้ หรือลิงก์อาจหมดอายุ/ถูกปิดการแชร์');
        } else if (!cancelled) {
          // Employers only see owner-approved docs; private categories
          // (กยศ., บัตรประชาชน, เอกสารอื่นๆ) are stripped even if toggled on.
          setData(publicResumeData(resume));
        }

        // AI 6-axis verification: latest analysis_results row for the owner.
        // RLS may hide it for anonymous viewers — fail silently.
        if (ownerId && searchParams.get('showAi') !== '0') {
          try {
            const { supabase } = await import('../../../lib/supabaseClient');
            const { data: row, error: rowError } = await supabase
              .from('analysis_results')
              .select('*')
              .eq('user_id', ownerId)
              .order('analyzed_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (!rowError && row && !cancelled) {
              setAnalysis(row as AnalysisRow);
            }
          } catch {
            // Supabase/RLS unavailable — section simply stays hidden.
          }
        }
      } catch {
        if (!cancelled) setError('เปิดเรซูเม่ไม่สำเร็จ กรุณาลองใหม่');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const handlePdf = async () => {
    if (!previewRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadElementAsPdf(
        previewRef.current,
        `resume-${(data?.fullName || 'lru-student').replace(/\s+/g, '-')}.pdf`,
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const aiScores = useMemo(
    () => (demo ? DEMO_AI_SCORES : pickAnalysisScores(analysis)),
    [demo, analysis],
  );

  const documents = useMemo(() => {
    const docs = (data?.documents ?? []).filter((doc) => !PRIVATE_DOC_RE.test(`${doc.category} ${doc.title}`));
    if (docFilter === 'all') return docs;
    return docs.filter((doc) => docCategory(doc) === docFilter);
  }, [data, docFilter]);

  const portfolioLink = data?.website || data?.github || null;

  const downloadVcf = () => {
    if (!data) return;
    const name = data.fullName.trim() || 'ลุยชอ portfolio';
    const nameParts = name.split(/\s+/);
    const family = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
    const given = nameParts[0] ?? '';
    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${escapeVcf(name)}`,
      `N:${escapeVcf(family)};${escapeVcf(given)};;;`,
      data.headline ? `TITLE:${escapeVcf(data.headline)}` : '',
      data.phone ? `TEL;TYPE=CELL:${escapeVcf(data.phone)}` : '',
      data.email ? `EMAIL;TYPE=INTERNET:${escapeVcf(data.email)}` : '',
      data.location ? `ADR;TYPE=HOME:${escapeVcf(data.location)}` : '',
      portfolioLink ? `URL:${escapeVcf(portfolioLink)}` : '',
      data.summary ? `NOTE:${escapeVcf(data.summary.slice(0, 300))}` : '',
      'END:VCARD',
    ].filter(Boolean);
    const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/\s+/g, '-')}.vcf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <ResumeLoading />;

  const actionBtn =
    'inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[11px] font-extrabold text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700';

  return (
    <div className="min-h-screen bg-[#f7f9ff] text-slate-800">
      <header data-print-hide className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                <path d="M19.5 21a3 3 0 003-3v-4.5a3 3 0 00-3-3h-15a3 3 0 00-3 3V18a3 3 0 003 3h15zM1.5 10.146V6a3 3 0 013-3h5.379a2.25 2.25 0 011.59.659l2.122 2.121c.14.141.331.22.53.22H19.5a3 3 0 013 3v1.146A4.483 4.483 0 0019.5 9h-15a4.483 4.483 0 00-3 1.146z" />
              </svg>
            </span>
            <span className="text-lg font-black tracking-tight text-slate-900">
              LRU <span className="text-blue-600">Portfolio</span>
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {demo && (
              <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-[11px] font-extrabold text-violet-700">
                โปรไฟล์ตัวอย่าง — {demo.label}
              </span>
            )}
            {data && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-extrabold text-slate-600 transition-colors hover:bg-slate-50"
                >
                  พิมพ์
                </button>
                <button
                  type="button"
                  onClick={handlePdf}
                  disabled={pdfBusy}
                  className="rounded-full bg-slate-900 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                >
                  {pdfBusy ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}
                </button>
              </>
            )}
            <Link href="/resume" className="rounded-full bg-blue-600 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-blue-700">
              สร้างเรซูเม่ของคุณ
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-10">
        {error ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-7 w-7">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <h1 className="mt-5 text-xl font-black text-slate-900">เปิดเรซูเม่ไม่สำเร็จ</h1>
            <p className="mt-2 text-sm font-medium text-slate-500">{error}</p>
            <Link href="/resume" className="mt-6 inline-block rounded-full bg-blue-600 px-6 py-3 text-sm font-extrabold text-white transition-colors hover:bg-blue-700">
              สร้างเรซูเม่ใหม่
            </Link>
          </div>
        ) : data ? (
          <>
            {/* 1-tap recruiter contact actions */}
            <div data-print-hide className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">ติดต่อผู้สมัคร</span>
              {data.phone && (
                <a href={`tel:${data.phone.replace(/[^+\d]/g, '')}`} className={actionBtn}>
                  โทรออก
                </a>
              )}
              {data.email && (
                <a href={`mailto:${data.email}`} className={actionBtn}>
                  ส่งอีเมล
                </a>
              )}
              {portfolioLink && (
                <a href={portfolioLink} target="_blank" rel="noopener noreferrer" className={actionBtn}>
                  พอร์ต / เว็บไซต์ ↗
                </a>
              )}
              <button type="button" onClick={downloadVcf} className={actionBtn}>
                บันทึกผู้ติดต่อ (.vcf)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="ml-auto rounded-full bg-slate-900 px-4 py-2 text-[11px] font-extrabold text-white transition-colors hover:bg-slate-800"
              >
                พิมพ์ / บันทึก PDF
              </button>
            </div>

            <div ref={previewRef}>
              <ResumePreview data={data} />
            </div>

            {/* Verified portfolio & certificates showcase */}
            {documents.length > 0 && (
              <section data-print-hide className="mt-8 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">ผลงานและหลักฐานที่เจ้าของอนุมัติ</h2>
                    <p className="mt-1 text-xs font-medium text-slate-500">เอกสารจริงจากพอร์ตโฟลิโอ — แตะเพื่อดูขนาดเต็ม</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-extrabold text-emerald-700">
                    {documents.length} รายการ
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDocFilter('all')}
                    className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                      docFilter === 'all' ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    ทั้งหมด
                  </button>
                  {DOC_TABS.map((tab) => {
                    const count = (data.documents ?? []).filter(
                      (doc) => !PRIVATE_DOC_RE.test(`${doc.category} ${doc.title}`) && docCategory(doc) === tab.key,
                    ).length;
                    if (count === 0) return null;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setDocFilter(tab.key)}
                        className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                          docFilter === tab.key ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-500 hover:border-slate-300'
                        }`}
                      >
                        {tab.label} ({count})
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setActiveDoc(doc)}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3 text-left transition-all hover:border-blue-300 hover:shadow-sm"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-5 w-5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                        </svg>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-extrabold text-slate-800 group-hover:text-blue-700">{doc.title}</span>
                        <span className="block text-[10px] font-bold text-slate-400">
                          {DOC_TABS.find((t) => t.key === docCategory(doc))?.label ?? doc.category} {doc.fileType ? `· ${doc.fileType}` : ''}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* AI 6-axis skill verification (owner-controlled via ?showAi=0) */}
            {showAi && aiScores && (
              <section data-print-hide className="mt-8 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">ผลวิเคราะห์ทักษะโดย AI</h2>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {demo ? 'คะแนนตัวอย่างสำหรับสาธิต — วิเคราะห์จากเอกสารพอร์ตโฟลิโอจริงของผู้สมัคร' : 'ตรวจสอบจากเอกสารพอร์ตโฟลิโอที่อัปโหลด — AI อ้างอิงหลักฐานรายไฟล์'}
                    </p>
                  </div>
                  {analysis && (
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-extrabold text-blue-700">
                      {analysis.analyzed_at ? new Date(String(analysis.analyzed_at)).toLocaleDateString('th-TH') : 'ล่าสุด'}
                    </span>
                  )}
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {AXIS_DEFS.map((axis) => {
                    const score = aiScores[axis.key] ?? 0;
                    const note = demo ? null : pickAnalysisNote(analysis, axis.key);
                    return (
                      <div key={axis.key} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-slate-800">{axis.label}</p>
                          <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-extrabold text-slate-600">
                            {score}%
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 rounded-full bg-slate-200">
                          <div className={`h-1.5 rounded-full ${axis.bar}`} style={{ width: `${score}%` }} />
                        </div>
                        <p className="mt-1.5 text-[9px] font-medium text-slate-400">{axis.desc}</p>
                        {note && (
                          <p className="mt-2 line-clamp-3 text-[10px] leading-relaxed text-slate-600">{note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <p data-print-hide className="mt-6 text-center text-[11px] font-bold text-slate-400">
              เรซูเม่นี้แชร์ผ่าน LRU Portfolio · ข้อมูลถูกส่งโดยเจ้าของโปรไฟล์
            </p>
          </>
        ) : null}
      </main>

      {/* Full-size document preview modal */}
      {activeDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => setActiveDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-slate-900">{activeDoc.title}</p>
                <p className="text-[10px] font-bold text-slate-400">
                  {activeDoc.category} {activeDoc.fileType ? `· ${activeDoc.fileType}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={activeDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-extrabold text-slate-600 hover:bg-slate-50"
                >
                  เปิดต้นฉบับ ↗
                </a>
                <button
                  type="button"
                  onClick={() => setActiveDoc(null)}
                  className="rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-extrabold text-white"
                >
                  ปิด
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4">
              {isImageUrl(activeDoc.url, activeDoc.fileType) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activeDoc.url} alt={activeDoc.title} className="mx-auto max-h-[75vh] rounded-lg shadow" />
              ) : (
                <iframe
                  src={activeDoc.url}
                  title={activeDoc.title}
                  className="h-[75vh] w-full rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

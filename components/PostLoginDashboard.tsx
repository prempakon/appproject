'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  FileText,
  FolderOpen,
  MapPin,
  QrCode,
  Search,
  Sparkles,
} from 'lucide-react';
import LandingPage from './LandingPage';
import type { MyAnalysisRow } from '../lib/profiles';
import type { Job } from '../lib/platform.types';
import { rankJobs, uniqueSkills } from '../lib/jobMatching';
import { emptyResume, loadResumeDraft, resumeSharePath } from '../lib/resume';
import { CAREER_OPTIONS } from '../lib/careers';

type AuthState = 'checking' | 'signedOut' | 'signedIn';

interface JobPreview {
  key: string;
  title: string;
  company: string;
  location: string;
  applyUrl: string;
  matchPct: number | null;
  matchedSkills: string[];
  matchScore: number;
}

const SKILL_AXES: { key: keyof NonNullable<MyAnalysisRow['radar_scores']>; label: string }[] = [
  { key: 'technical', label: 'ทักษะเทคนิค' },
  { key: 'soft', label: 'ทักษะทั่วไป' },
  { key: 'management', label: 'การบริหารจัดการ' },
  { key: 'communication', label: 'การสื่อสาร' },
  { key: 'creativity', label: 'ความคิดสร้างสรรค์' },
];

const ONBOARDING_STEPS = [
  { step: '1', title: 'วิเคราะห์พอร์ตด้วย AI', desc: 'อัปโหลดผลงานให้ AI สรุปทักษะและสายอาชีพ', href: '/main', Icon: Sparkles },
  { step: '2', title: 'จับคู่ตำแหน่งงาน', desc: 'ดูตำแหน่งงานที่ตรงกับทักษะและพื้นที่ของคุณ', href: '/jobs', Icon: Briefcase },
  { step: '3', title: 'สร้างเรซูเม่ & QR', desc: 'สร้างลิงก์สาธารณะพร้อม QR Code แชร์ผู้ประกอบการ', href: '/resume', Icon: FileText },
];

const FRONTEND_KEYWORDS = [
  'frontend', 'front-end', 'web developer', 'นักพัฒนาเว็บไซต์', 'โปรแกรมเมอร์',
  'software', 'react', 'next.js', 'javascript', 'typescript', 'html', 'css', 'ui', 'it',
];

const ROLE_ALIASES: Record<string, string[]> = {
  frontend: FRONTEND_KEYWORDS,
  'front-end': FRONTEND_KEYWORDS,
  'ส่วนหน้า': FRONTEND_KEYWORDS,
  'นักพัฒนาเว็บไซต์': FRONTEND_KEYWORDS,
  'เว็บ': ['web', 'web developer', 'frontend', 'developer', 'react', 'html', 'css', 'javascript', 'typescript', 'it'],
  'นักพัฒนา': ['developer', 'software', 'programmer', 'engineer', 'it', 'web developer'],
  backend: ['backend', 'back-end', 'server', 'api', 'developer', 'node'],
  'หลังบ้าน': ['backend', 'api', 'server', 'node', 'sql'],
  fullstack: ['full stack', 'fullstack', 'developer', 'software'],
  'software engineer': ['software', 'developer', 'engineer', 'programmer'],
  data: ['data', 'analyst', 'scientist', 'analytics', 'sql'],
  'บัญชี': ['accountant', 'accounting', 'audit', 'finance'],
  'การตลาด': ['marketing', 'digital marketing', 'seo', 'content'],
  'ครู': ['teacher', 'lecturer', 'education'],
  'พยาบาล': ['nurse', 'healthcare', 'hospital'],
  'ออกแบบ': ['design', 'graphic', 'ux', 'ui'],
  hr: ['hr', 'human resources', 'recruitment'],
  'โลจิสติกส์': ['logistics', 'supply chain', 'warehouse'],
};

function expandNeedles(raw: string[]): string[] {
  const out = new Set<string>();
  for (const needle of raw) {
    const n = needle.trim().toLowerCase();
    if (n.length < 2) continue;
    out.add(n);
    for (const [key, aliases] of Object.entries(ROLE_ALIASES)) {
      if (n.includes(key) || key.includes(n)) {
        for (const a of aliases) if (a.length >= 2) out.add(a);
      }
    }
  }
  return [...out].slice(0, 30);
}

function toScore(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
}

// jobs.career_en stores canonical English values (CAREER_OPTIONS). Map the
// analysis row's career/career_en (which may be a Thai label or free text)
// back to that canonical value so computeJobMatch's +20 career bonus applies.
const CAREER_VALUE_LOOKUP = new Map<string, string>();
for (const c of CAREER_OPTIONS) {
  CAREER_VALUE_LOOKUP.set(c.value, c.value);
  CAREER_VALUE_LOOKUP.set(c.label, c.value);
}

function resolveCareerEn(row: MyAnalysisRow | null): string | null {
  if (!row) return null;
  const en = typeof row.career_en === 'string' ? row.career_en.trim() : '';
  if (en) return CAREER_VALUE_LOOKUP.get(en) ?? en;
  const th = typeof row.career === 'string' ? row.career.trim() : '';
  return th ? CAREER_VALUE_LOOKUP.get(th) ?? null : null;
}

function WarmRibbonAccent({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="ribbon-warm-a" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6B1D5E" />
          <stop offset="38%" stopColor="#D91B5C" />
          <stop offset="72%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id="ribbon-warm-b" x1="0%" y1="90%" x2="95%" y2="10%">
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="45%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
      </defs>
      <path d="M-20 230 C 40 120, 110 70, 175 110 C 245 152, 290 215, 390 225" stroke="url(#ribbon-warm-b)" strokeWidth="26" strokeLinecap="round" opacity="0.88" />
      <path d="M-10 235 C 55 100, 130 48, 200 95 C 270 142, 315 212, 405 220" stroke="url(#ribbon-warm-a)" strokeWidth="18" strokeLinecap="round" opacity="0.92" />
      <path d="M10 238 C 72 88, 152 36, 224 88 C 292 138, 340 205, 420 218" stroke="#FDBA74" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
      <path d="M-30 222 C 25 142, 92 98, 150 132 C 215 170, 260 220, 350 228" stroke="#831843" strokeWidth="14" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}

export default function PostLoginDashboard() {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [profileName, setProfileName] = useState('');
  const [latest, setLatest] = useState<MyAnalysisRow | null>(null);
  const [portfolioCount, setPortfolioCount] = useState<number | null>(null);
  const [resumeExists, setResumeExists] = useState<boolean>(false);
  const [publicResumeUrl, setPublicResumeUrl] = useState<string | null>(null);
  const [topJobs, setTopJobs] = useState<JobPreview[]>([]);
  const [dataReady, setDataReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { getSessionUser } = await import('../lib/auth');
        const user = await getSessionUser();
        if (cancelled) return;
        if (!user) {
          setAuthState('signedOut');
          return;
        }
        setAuthState('signedIn');

        const [analyses, portfolios, profile, savedResume, board] = await Promise.all([
          import('../lib/profiles').then((m) => m.listMyAnalyses(user.id)).catch(() => [] as MyAnalysisRow[]),
          import('../lib/profiles').then((m) => m.listMyPortfolios(user.id)).catch(() => []),
          import('../lib/profiles').then((m) => m.getMyProfile(user.id)).catch(() => null),
          (async () => {
            try {
              const { supabase } = await import('../lib/supabaseClient');
              const { data } = await supabase
                .from('resumes')
                .select('*')
                .eq('user_id', user.id)
                .order('updated_at', { ascending: false })
                .limit(1);
              return (data?.[0] as Record<string, unknown> | undefined) ?? null;
            } catch {
              return null;
            }
          })(),
          import('../lib/jobs').then((m) => m.loadJobBoard()).catch(() => ({ jobs: [] as Job[], companies: [], source: 'db' as const })),
        ]);

        const latestAnalysis = analyses[0] ?? null;
        const jobQs = new URLSearchParams();
        const roleHint =
          latestAnalysis?.recommended_role ||
          latestAnalysis?.career_en ||
          latestAnalysis?.career ||
          '';
        if (roleHint) jobQs.set('matchRole', roleHint);
        if (latestAnalysis?.skills?.length) {
          jobQs.set('matchSkills', latestAnalysis.skills.slice(0, 8).join(','));
        }
        const apiJobs = await fetch(`/api/jobs?${jobQs.toString()}`, { cache: 'no-store' })
          .then((res) => (res.ok ? (res.json() as Promise<{ jobs?: Job[] }>) : { jobs: [] }))
          .then((d) => d.jobs ?? [])
          .catch(() => [] as Job[]);

        if (cancelled) return;
        const latestRow = analyses[0] ?? null;
        const draft = loadResumeDraft();

        setLatest(latestRow);
        setPortfolioCount(portfolios.length);
        setProfileName(profile?.name ?? '');

        const hasSavedResume = Boolean(savedResume);
        const hasDraftContent = Boolean(
          draft &&
            (draft.fullName.trim() ||
              draft.skills.length > 0 ||
              draft.experiences.length > 0 ||
              draft.education.length > 0),
        );
        setResumeExists(hasSavedResume || hasDraftContent);

        if (savedResume && savedResume.is_public !== false) {
          const id = typeof savedResume.id === 'string' ? savedResume.id : null;
          const slug = typeof savedResume.slug === 'string' ? savedResume.slug : null;
          if (id || slug) {
            setPublicResumeUrl(resumeSharePath(draft ?? emptyResume(), slug, id));
          }
        }

        const poolMap = new Map<string, Job>();
        for (const job of [...(board.jobs ?? []), ...apiJobs]) {
          const key = `${job.title.trim().toLowerCase()}|${(job.company?.name ?? '').trim().toLowerCase()}`;
          if (key && !poolMap.has(key)) poolMap.set(key, job);
        }
        const jobPool = [...poolMap.values()];

        const needles = expandNeedles([
          latestRow?.recommended_role ?? '',
          latestRow?.career ?? '',
          latestRow?.career_en ?? '',
          ...(latestRow?.job_keywords ?? []),
        ]);
        const userSkills = uniqueSkills([
          ...(latestRow?.skills ?? []),
          ...(draft?.skills ?? []),
          latestRow?.recommended_role ?? '',
          latestRow?.career ?? '',
          ...(latestRow?.job_keywords ?? []),
          ...needles,
        ]);

        // Same scoring as app/jobs/page.tsx: rankJobs() with career + skills,
        // then keep only genuinely relevant matches (score >= 20).
        const ranked = rankJobs(jobPool, {
          userSkills,
          preferredCareer: resolveCareerEn(latestRow),
          preferredLocation: draft?.location ?? '',
        });

        // Keep score >= 20; if fewer than 3 qualify, top up with score >= 10
        // jobs whose text hits IT/Web/Tech keywords (ranked is already score DESC).
        let relevantJobs = ranked.filter((match) => match.score >= 20);
        if (relevantJobs.length < 3) {
          const TECH_JOB_RE =
            /(frontend|front-end|web\s*dev|developer|dev\b|โปรแกรม|นักพัฒนา|ซอฟต์แวร์|software|programmer|react|next\.?js|javascript|typescript|\bhtml\b|\bcss\b|vue|angular|node\.?js|tech|ไอที|เทคโนโลยี|คอมพิวเตอร์|\bit\b)/i;
          const nearMatches = ranked.filter(
            (match) =>
              match.score >= 10 &&
              match.score < 20 &&
              TECH_JOB_RE.test(
                `${match.job.title} ${match.job.description ?? ''} ${match.job.company?.name ?? ''} ${match.job.career_en ?? ''}`,
              ),
          );
          relevantJobs = [...relevantJobs, ...nearMatches];
        }
        relevantJobs = relevantJobs.slice(0, 3);

        setTopJobs(
          relevantJobs.map((match) => {
            const companyName = match.job.company?.name ?? 'ไม่ระบุบริษัท';
            const rawUrl = (match.job.apply_url || match.job.company?.website || '').trim();
            const fallbackUrl = `https://www.google.com/search?q=${encodeURIComponent(
              `${match.job.title} ${companyName !== 'ไม่ระบุบริษัท' ? companyName : ''} สมัครงาน`.trim(),
            )}`;
            return {
              key: `job-${match.job.id}-${match.job.title}`,
              title: match.job.title,
              company: companyName,
              location: match.job.location || 'ไม่ระบุพื้นที่',
              applyUrl: rawUrl || fallbackUrl,
              matchPct: match.score,
              matchedSkills: match.matchedSkills.slice(0, 3),
              matchScore: match.score,
            };
          }),
        );
        setDataReady(true);
      } catch {
        if (!cancelled) setAuthState('signedOut');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (authState !== 'signedIn') {
    return <LandingPage />;
  }

  const scores = latest?.radar_scores ?? null;
  const skillAxes = scores
    ? SKILL_AXES.map((a) => ({ ...a, value: toScore(scores[a.key]) }))
    : [];
  const topSkillAxis = [...skillAxes].sort((a, b) => b.value - a.value)[0] ?? null;
  const evidenceConfidence = scores ? toScore(scores.accuracy) : null;
  const recommendedRole = latest?.recommended_role ?? latest?.career ?? null;
  const topExtractedSkills = (latest?.skills ?? []).slice(0, 6);
  const showOnboarding = dataReady && (!latest || !resumeExists);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_top_left,_#FFF2E6_0%,_#FBDCC8_44%,_#F7CBB4_78%,_#FCE4D4_100%)] text-zinc-950">
      {/* Subtle warm ambient corner wave matching the Trendverse palette */}
      <WarmRibbonAccent className="pointer-events-none fixed bottom-0 left-0 z-0 h-56 w-[420px] opacity-25 sm:h-72 sm:w-[540px]" />

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* ============ 1. WARM PEACH & OBSIDIAN WORKSPACE HEADER ============ */}
        <section className="relative overflow-hidden rounded-3xl border border-[#EBC7B2]/80 bg-white/75 p-6 shadow-[0_12px_36px_rgba(124,45,18,0.07)] backdrop-blur-md sm:p-8">
          <WarmRibbonAccent className="pointer-events-none -bottom-8 -right-6 absolute h-40 w-72 opacity-80 sm:h-48 sm:w-80" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-[#FFF0F6] px-3 py-1 text-xs font-bold text-[#9D174D]">
                  <Sparkles className="h-3.5 w-3.5" />
                  ภาพรวมพอร์ตโฟลิโอ
                </span>
                {recommendedRole && (
                  <span className="inline-flex items-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1 text-xs font-bold text-[#C2410C]">
                    สายงานแนะนำ: {recommendedRole}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-black tracking-tight text-zinc-950 sm:text-3xl">
                สวัสดี, {profileName || 'ผู้ใช้งาน'}
              </h1>
              <p className="max-w-xl text-sm font-medium text-zinc-600">
                {latest
                  ? 'สรุปสมรรถนะจากหลักฐานผลงานล่าสุด พร้อมตำแหน่งงานและเรซูเม่ของคุณในที่เดียว'
                  : 'อัปโหลดผลงานชิ้นแรกเพื่อให้ AI สรุปทักษะ แนะนำสายงาน และจับคู่งานที่เหมาะสมกับคุณ'}
              </p>
            </div>

            <div className="flex flex-shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href="/main"
                className="inline-flex items-center gap-2 rounded-full bg-[#141418] px-6 py-3 text-xs font-extrabold text-white shadow-md shadow-zinc-950/15 transition-all hover:bg-[#27272F] active:scale-95"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                วิเคราะห์พอร์ตด้วย AI
              </Link>
              <Link
                href="/resume"
                className="inline-flex items-center gap-2 rounded-full border border-zinc-900/20 bg-white/85 px-5 py-3 text-xs font-extrabold text-zinc-900 transition-colors hover:bg-white"
              >
                <FileText className="h-4 w-4 text-zinc-600" />
                แก้ไขเรซูเม่
              </Link>
            </div>
          </div>
        </section>

        {/* ============ 2. BENTO OVERVIEW: SKILLS + ASSETS ============ */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 7 cols — Skill Snapshot */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#EBC7B2]/80 bg-white/80 p-6 shadow-[0_10px_28px_rgba(124,45,18,0.05)] backdrop-blur-md lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-zinc-400">สมรรถนะจากผลวิเคราะห์ล่าสุด</p>
                  {dataReady ? (
                    topSkillAxis && topSkillAxis.value > 0 ? (
                      <h2 className="mt-1 text-xl font-black text-zinc-950">
                        เด่นสุด: {topSkillAxis.label} ({topSkillAxis.value}%)
                      </h2>
                    ) : (
                      <h2 className="mt-1 text-lg font-extrabold text-zinc-700">ยังไม่มีคะแนนสมรรถนะ</h2>
                    )
                  ) : (
                    <div className="mt-2 h-7 w-64 animate-pulse rounded-lg bg-[#F5E1D3]" />
                  )}
                </div>

                {dataReady && evidenceConfidence !== null && evidenceConfidence > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EED3C2] bg-[#FFF8F3] px-3 py-1 text-xs font-bold text-zinc-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ความเชื่อมั่นหลักฐาน {evidenceConfidence}%
                  </span>
                )}
              </div>

              {!dataReady ? (
                <div className="mt-5 space-y-3">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-6 animate-pulse rounded-lg bg-[#F5E1D3]" />
                  ))}
                </div>
              ) : latest ? (
                <>
                  <div className="mt-5 space-y-3">
                    {skillAxes.map((axis) => (
                      <div key={axis.key} className="grid grid-cols-12 items-center gap-3">
                        <span className="col-span-5 text-xs font-bold text-zinc-700 sm:col-span-4">
                          {axis.label}
                        </span>
                        <div className="col-span-5 h-2.5 overflow-hidden rounded-full bg-[#F5E5DA] sm:col-span-6">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7E22CE] via-[#E11D48] to-[#F97316] transition-all"
                            style={{ width: `${axis.value}%` }}
                          />
                        </div>
                        <span className="col-span-2 text-right text-xs font-extrabold tabular-nums text-zinc-900">
                          {axis.value}%
                        </span>
                      </div>
                    ))}
                  </div>

                  {topExtractedSkills.length > 0 && (
                    <div className="mt-5 border-t border-[#F0D9CB] pt-4">
                      <p className="mb-2 text-xs font-bold text-zinc-400">ทักษะที่ตรวจพบในผลงาน</p>
                      <div className="flex flex-wrap gap-1.5">
                        {topExtractedSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-[#EED3C2] bg-[#FFF8F3] px-3 py-1 text-xs font-semibold text-zinc-800"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[#E7C2AC] bg-[#FFF7F1] p-5">
                  <p className="text-sm font-bold text-zinc-800">เริ่มต้นวิเคราะห์พอร์ตโฟลิโอด้วย AI</p>
                  <p className="mt-1 text-xs font-medium text-zinc-500">
                    อัปโหลดเอกสารผลงาน ใบเซอร์ หรือทรานสคริปต์ เพื่อให้ระบบประเมินทักษะทั้ง 5 ด้านและแนะนำสายอาชีพ
                  </p>
                  <Link
                    href="/main"
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#111827] hover:opacity-75 transition-opacity"
                  >
                    อัปโหลดและวิเคราะห์เลย <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {latest && (
              <div className="mt-5 flex items-center justify-between border-t border-[#F0D9CB] pt-4 text-xs">
                <span className="font-medium text-zinc-500">
                  สายงานแนะนำ: <strong className="text-zinc-900">{recommendedRole ?? '-'}</strong>
                </span>
              </div>
            )}
          </div>

          {/* Right 5 cols — Portfolio Vault + Resume & QR */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            {/* Vault card — links to /gallery */}
            <div className="flex flex-1 flex-col justify-between rounded-3xl border border-[#EBC7B2]/80 bg-white/80 p-6 shadow-[0_10px_28px_rgba(124,45,18,0.05)] backdrop-blur-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-zinc-400">คลังผลงาน</p>
                  {dataReady ? (
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="text-3xl font-black tabular-nums text-zinc-950">
                        {portfolioCount ?? 0}
                      </span>
                      <span className="text-xs font-bold text-zinc-500">รายการที่บันทึกไว้</span>
                    </div>
                  ) : (
                    <div className="mt-2 h-8 w-28 animate-pulse rounded-lg bg-[#F5E1D3]" />
                  )}
                  <p className="mt-1.5 text-xs font-medium text-zinc-500">
                    จัดการเอกสาร ใบรับรอง และผลงานทั้งหมดในคลังของคุณ
                  </p>
                </div>
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FCE7F3] to-[#FFEDD5] text-[#BE185D]">
                  <FolderOpen className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#F0D9CB] pt-3.5 text-xs font-extrabold">
                <Link href="/main#portfolio-vault" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111827] hover:opacity-75 transition-opacity">
                  เปิดคลังผลงาน <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Resume & QR card */}
            <div className="flex flex-1 flex-col justify-between rounded-3xl border border-[#EBC7B2]/80 bg-white/80 p-6 shadow-[0_10px_28px_rgba(124,45,18,0.05)] backdrop-blur-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-zinc-400">เรซูเม่ & QR Code</p>
                  {dataReady ? (
                    <p className="mt-1.5 text-lg font-black text-zinc-950">
                      {publicResumeUrl
                        ? 'พร้อมแชร์สาธารณะแล้ว'
                        : resumeExists
                          ? 'มีแบบร่างเรซูเม่แล้ว'
                          : 'ยังไม่ได้สร้างเรซูเม่'}
                    </p>
                  ) : (
                    <div className="mt-2 h-7 w-40 animate-pulse rounded-lg bg-[#F5E1D3]" />
                  )}
                  <p className="mt-1 text-xs font-medium text-zinc-500">
                    {publicResumeUrl
                      ? 'แชร์ลิงก์หรือ QR Code ให้ผู้ประกอบการเปิดดูได้ทันที'
                      : 'สร้างเรซูเม่จากทักษะที่ AI วิเคราะห์และบันทึกลิงก์สาธารณะ'}
                  </p>
                </div>
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFEDD5] to-[#FEF3C7] text-[#C2410C]">
                  <QrCode className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#F0D9CB] pt-3.5 text-xs font-extrabold">
                <Link href="/resume" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111827] hover:opacity-75 transition-opacity">
                  {resumeExists ? 'แก้ไขเรซูเม่' : 'สร้างเรซูเม่'} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ============ 3. MATCHED JOBS SECTION ============ */}
        <section className="rounded-3xl border border-[#EBC7B2]/80 bg-white/80 p-6 shadow-[0_10px_28px_rgba(124,45,18,0.05)] backdrop-blur-md">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-black text-zinc-950">ตำแหน่งงานที่ตรงกับคุณ</h2>
              <p className="mt-0.5 text-xs font-medium text-zinc-500">
                {recommendedRole
                  ? `จับคู่จากสายงานที่แนะนำ (${recommendedRole}) และทักษะในโปรไฟล์ · คลิกการ์ดเพื่อไปยังเว็บไซต์รับสมัครทันที`
                  : 'ตำแหน่งงานที่เปิดรับในระบบและตลาดงานออนไลน์ · คลิกการ์ดเพื่อไปยังเว็บไซต์รับสมัครทันที'}
              </p>
            </div>
            {topJobs.length > 0 && (
              <Link
                href="/jobs"
                className="inline-flex items-center gap-1 self-start rounded-full border border-[#EBC7B2] bg-white px-4 py-1.5 text-xs font-extrabold text-zinc-800 transition-colors hover:bg-[#FFF7F1] sm:self-auto"
              >
                ดูตำแหน่งงานทั้งหมด <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {!dataReady ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-2xl bg-[#F5E1D3]" />
              ))}
            </div>
          ) : topJobs.length === 0 ? (
            <div className="mt-4 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#E7E0D8] bg-[#FFFBF8] p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white text-[#111827] shadow-xs">
                  <Search className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-zinc-900">ยังไม่มีตำแหน่งงานที่ตรงกับโปรไฟล์ในขณะนี้</p>
                  <p className="text-xs font-medium text-zinc-500">ระบบจับคู่งานด้วยคะแนนความเหมาะสมขั้นต่ำ 20% — ลองเพิ่มทักษะหรือวิเคราะห์พอร์ตเพื่อให้ได้งานที่ตรงสายมากขึ้น</p>
                </div>
              </div>
              <Link
                href="/jobs"
                className="flex-shrink-0 rounded-full bg-[#141418] px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#27272F]"
              >
                ค้นหาตำแหน่งงาน →
              </Link>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {topJobs.map((job) => (
                <a
                  key={job.key}
                  href={job.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-2xl border border-[#E7E0D8] bg-[#FFFBF8]/90 p-4 transition-all hover:-translate-y-0.5 hover:border-[#D8D2C8] hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-extrabold leading-snug text-[#111827] group-hover:text-[#BE185D] transition-colors">
                        {job.title}
                      </p>
                      <span className="flex-shrink-0 rounded-full bg-[#141418] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        {job.matchPct !== null
                          ? `${job.matchPct}% Match`
                          : job.matchScore > 0
                            ? 'ตรงสายงาน'
                            : 'แนะนำ'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-zinc-700">{job.company}</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                      <MapPin className="h-3 w-3" />
                      {job.location}
                    </p>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {job.matchedSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {job.matchedSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-[#EED3C2] bg-white px-2.5 py-0.5 text-[10px] font-bold text-zinc-700"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-[#F0D9CB]/80 pt-2 text-[11px] font-extrabold text-[#9D174D]">
                      <span>ไปที่เว็บไซต์รับสมัคร</span>
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>

        {/* ============ 4. ONBOARDING STEPS (NEW USERS ONLY) ============ */}
        {showOnboarding && (
          <section className="rounded-3xl border border-[#EBC7B2]/80 bg-white/80 p-6 shadow-[0_10px_28px_rgba(124,45,18,0.05)] backdrop-blur-md">
            <h2 className="text-base font-black text-zinc-950">เริ่มต้นใช้งาน 3 ขั้นตอน</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {ONBOARDING_STEPS.map((item) => (
                <Link
                  key={item.href + item.step}
                  href={item.href}
                  className="flex items-start gap-3 rounded-2xl border border-[#EED3C2] bg-[#FFFBF8] p-4 transition-colors hover:border-[#D97757] hover:bg-white"
                >
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FCE7F3] to-[#FFEDD5] text-[#BE185D]">
                    <item.Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-zinc-950">
                      {item.step}. {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-zinc-500">{item.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

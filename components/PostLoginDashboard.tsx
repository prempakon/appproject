'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Briefcase, FileText, FolderCheck, PieChart, QrCode, Search, Sparkles } from 'lucide-react';
import LandingPage from './LandingPage';
import type { MyAnalysisRow } from '../lib/profiles';
import type { Job, JobMatch } from '../lib/platform.types';
import { rankJobs, uniqueSkills } from '../lib/jobMatching';
import { loadResumeDraft } from '../lib/resume';

type AuthState = 'checking' | 'signedOut' | 'signedIn';

interface JobPreview {
  key: string;
  title: string;
  company: string;
  location: string;
  matchScore: number;
}

const AXIS_LABELS: { key: keyof NonNullable<MyAnalysisRow['radar_scores']>; label: string }[] = [
  { key: 'technical', label: 'ทักษะเทคนิค' },
  { key: 'soft', label: 'ทักษะทั่วไป' },
  { key: 'management', label: 'การบริหารจัดการ' },
  { key: 'accuracy', label: 'ความแม่นยำของข้อมูล' },
  { key: 'communication', label: 'การสื่อสาร' },
  { key: 'creativity', label: 'ความคิดสร้างสรรค์' },
];

const WORKFLOW_STEPS = [
  {
    step: '1',
    title: 'วิเคราะห์พอร์ตด้วย AI',
    desc: 'อัปโหลดผลงานให้ AI สรุปทักษะและเส้นทางอาชีพ',
    href: '/main',
    accent: 'from-blue-600 to-indigo-600',
    iconClass: 'bg-blue-50 text-blue-600',
    Icon: Sparkles,
  },
  {
    step: '2',
    title: 'จับคู่ตำแหน่งงาน',
    desc: 'ดูงานที่ตรงกับทักษะและสายอาชีพของคุณ',
    href: '/jobs',
    accent: 'from-emerald-500 to-teal-600',
    iconClass: 'bg-emerald-50 text-emerald-600',
    Icon: Briefcase,
  },
  {
    step: '3',
    title: 'สร้างเรซูเม่ & QR',
    desc: 'เรซูเม่พร้อมลิงก์สาธารณะและ QR Code แชร์ผู้ประกอบการ',
    href: '/resume',
    accent: 'from-violet-600 to-fuchsia-600',
    iconClass: 'bg-violet-50 text-violet-600',
    Icon: FileText,
  },
  {
    step: '4',
    title: 'วิเคราะห์ความพร้อมอาชีพ',
    desc: 'แดชบอร์ดคะแนน 6 มิติและความพร้อมรายสายงาน',
    href: '/analytics',
    accent: 'from-amber-500 to-orange-600',
    iconClass: 'bg-amber-50 text-amber-600',
    Icon: PieChart,
  },
];

// Bilingual aliases so a Thai recommended role (e.g. นักพัฒนาเว็บฟรอนต์เอนด์)
// also matches English-titled cached postings (frontend / react / developer…).
const ROLE_ALIASES: Record<string, string[]> = {
  frontend: ['frontend', 'front-end', 'react', 'next.js', 'developer', 'web developer'],
  'front-end': ['frontend', 'react', 'next.js', 'developer'],
  backend: ['backend', 'back-end', 'server', 'api', 'developer'],
  'full stack': ['full stack', 'fullstack', 'developer', 'software'],
  'fullstack': ['full stack', 'developer', 'software'],
  developer: ['developer', 'programmer', 'software', 'coding'],
  programmer: ['programmer', 'developer', 'software'],
  'software engineer': ['software', 'developer', 'engineer', 'programmer'],
  เว็บ: ['web', 'frontend', 'developer'],
  'นักพัฒนา': ['developer', 'software', 'programmer'],
  react: ['react', 'frontend', 'javascript'],
  'next.js': ['next.js', 'nextjs', 'react', 'frontend'],
  nextjs: ['next.js', 'react', 'frontend'],
  data: ['data', 'analyst', 'scientist', 'analytics'],
  'data analyst': ['data', 'analyst', 'analytics'],
  'data scientist': ['data', 'scientist', 'analytics', 'machine learning'],
  บัญชี: ['accountant', 'accounting', 'audit', 'บัญชี'],
  accountant: ['accountant', 'accounting', 'audit', 'finance'],
  การเงิน: ['finance', 'financial', 'accounting'],
  การตลาด: ['marketing', 'digital marketing', 'การตลาด'],
  marketing: ['marketing', 'digital marketing', 'seo', 'social media'],
  ครู: ['teacher', 'lecturer', 'education', 'ครู', 'อาจารย์'],
  teacher: ['teacher', 'lecturer', 'education', 'tutor'],
  อาจารย์: ['lecturer', 'teacher', 'education', 'อาจารย์'],
  พยาบาล: ['nurse', 'พยาบาล', 'healthcare', 'hospital'],
  nurse: ['nurse', 'พยาบาล', 'healthcare'],
  สุขภาพ: ['health', 'healthcare', 'medical', 'hospital'],
  ออกแบบ: ['design', 'graphic', 'ux', 'ui', 'ออกแบบ'],
  designer: ['designer', 'design', 'ux', 'ui', 'graphic'],
  'graphic design': ['graphic', 'design', 'illustrator', 'photoshop'],
  'ux': ['ux', 'ui', 'designer', 'experience'],
  'ui': ['ui', 'ux', 'designer', 'interface'],
  ท่องเที่ยว: ['hospitality', 'hotel', 'tourism', 'ท่องเที่ยว'],
  hospitality: ['hospitality', 'hotel', 'tourism', 'restaurant'],
  โยธา: ['civil', 'engineer', 'construction', 'โยธา'],
  'civil engineer': ['civil', 'engineer', 'construction', 'โยธา'],
  เครื่องกล: ['mechanical', 'engineer', 'machinery', 'เครื่องกล'],
  'mechanical engineer': ['mechanical', 'engineer', 'machinery'],
  'hr': ['hr', 'human resources', 'recruitment', 'บุคคล'],
  'human resources': ['hr', 'human resources', 'recruitment'],
  'ทรัพยากรบุคคล': ['hr', 'human resources', 'recruitment'],
  โลจิสติกส์: ['logistics', 'supply chain', 'โลจิสติกส์'],
  logistics: ['logistics', 'supply chain', 'warehouse'],
  ไอที: ['it', 'software', 'developer', 'data', 'cybersecurity'],
  'it support': ['it', 'support', 'helpdesk', 'sysadmin'],
  cybersecurity: ['cybersecurity', 'security', 'infosec'],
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

export default function PostLoginDashboard() {
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [profileName, setProfileName] = useState('');
  const [latest, setLatest] = useState<MyAnalysisRow | null>(null);
  const [portfolioCount, setPortfolioCount] = useState<number | null>(null);
  const [resumeExists, setResumeExists] = useState<boolean | null>(null);
  const [topJobs, setTopJobs] = useState<JobPreview[]>([]);
  const [matches, setMatches] = useState<JobMatch[] | null>(null);
  const [userSkillCount, setUserSkillCount] = useState(0);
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

        const [analyses, portfolios, profile, resumeRows, board] = await Promise.all([
          import('../lib/profiles').then((m) => m.listMyAnalyses(user.id)).catch(() => [] as MyAnalysisRow[]),
          import('../lib/profiles').then((m) => m.listMyPortfolios(user.id)).catch(() => []),
          import('../lib/profiles').then((m) => m.getMyProfile(user.id)).catch(() => null),
          (async () => {
            try {
              const { supabase } = await import('../lib/supabaseClient');
              // `.select('*')` + head count — never names optional columns.
              const { count, error } = await supabase
                .from('resumes')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id);
              if (error) return null;
              return (count ?? 0) > 0;
            } catch {
              return null;
            }
          })(),
          import('../lib/jobs').then((m) => m.loadJobBoard()).catch(() => ({ jobs: [] as Job[], companies: [], source: 'db' as const })),
        ]);

        if (cancelled) return;
        const latestRow = analyses[0] ?? null;
        setLatest(latestRow);
        setPortfolioCount(portfolios.length);
        setResumeExists(resumeRows);
        setProfileName(profile?.name ?? '');

        // Match jobs against the latest recommended role / keywords (bilingual).
        const needles = expandNeedles([
          latestRow?.recommended_role ?? '',
          latestRow?.career ?? '',
          latestRow?.career_en ?? '',
          ...(latestRow?.job_keywords ?? []),
        ]);

        const scoreJobText = (text: string) => {
          const hay = text.toLowerCase();
          let score = 0;
          for (const n of needles) {
            if (n && hay.includes(n)) score += n.includes(' ') ? 3 : 2;
          }
          return score;
        };

        const previews: JobPreview[] = [];
        for (const job of board.jobs ?? []) {
          const text = `${job.title} ${job.description ?? ''} ${job.company?.name ?? ''} ${job.location ?? ''} ${job.career_en ?? ''}`;
          const matchScore = scoreJobText(text);
          if (matchScore > 0) {
            previews.push({
              key: `db-${job.id}`,
              title: job.title,
              company: job.company?.name ?? 'ไม่ระบุบริษัท',
              location: job.location || 'ไม่ระบุพื้นที่',
              matchScore,
            });
          }
        }

        // Pseudo-Job rows for every cached external posting so rankJobs can
        // score them with the same bilingual text matching as DB jobs.
        const pseudoCacheJobs: Job[] = [];
        try {
          const { supabase } = await import('../lib/supabaseClient');
          const { data: cacheRows } = await supabase
            .from('job_search_cache')
            .select('jobs_payload')
            .order('updated_at', { ascending: false })
            .limit(20);
          const seen = new Set(previews.map((p) => p.title.toLowerCase()));
          let cacheIdx = 0;
          for (const row of cacheRows ?? []) {
            const payload = (row as { jobs_payload?: unknown }).jobs_payload;
            if (!Array.isArray(payload)) continue;
            for (const item of payload as Record<string, unknown>[]) {
              const title = typeof item.title === 'string' ? item.title : '';
              if (!title) continue;
              const company = typeof item.company === 'string' ? item.company : '';
              const location = typeof item.location === 'string' ? item.location : '';
              const description = typeof item.description === 'string' ? item.description : '';
              const employmentType = typeof item.employment_type === 'string' ? item.employment_type : '';
              if (pseudoCacheJobs.length < 150) {
                pseudoCacheJobs.push({
                  id: `cache-${cacheIdx++}`,
                  company_id: '',
                  title,
                  description: `${company} ${description}`.trim(),
                  responsibilities: [],
                  location: location || 'ไม่ระบุพื้นที่',
                  work_mode: 'onsite',
                  employment_type: employmentType,
                  required_skills: [],
                  nice_to_have: [],
                  career_en: null,
                  salary_range: null,
                  apply_url: null,
                  is_active: true,
                  source: 'live-api',
                });
              }
              if (seen.has(title.toLowerCase())) continue;
              const text = [title, company, location, description, employmentType].join(' ');
              const matchScore = scoreJobText(text);
              if (matchScore > 0) {
                seen.add(title.toLowerCase());
                previews.push({
                  key: `cache-${title}`,
                  title,
                  company: company || 'ไม่ระบุบริษัท',
                  location: location || 'ไม่ระบุพื้นที่',
                  matchScore,
                });
              }
            }
          }
        } catch {
          // cache table optional — DB jobs alone are enough
        }

        // ---- ความพร้อมสู่ตลาดงาน: real % match across jobs + job_search_cache ----
        const resumeDraft = loadResumeDraft();
        const userSkills = uniqueSkills([
          ...(latestRow?.skills ?? []),
          ...(resumeDraft?.skills ?? []),
          latestRow?.recommended_role ?? '',
          latestRow?.career ?? '',
          ...(latestRow?.job_keywords ?? []),
        ]);
        const computedMatches = rankJobs([...(board.jobs ?? []), ...pseudoCacheJobs], {
          userSkills,
          preferredCareer: latestRow?.career_en ?? null,
          preferredLocation: resumeDraft?.location ?? '',
        });
        setUserSkillCount(userSkills.length);
        setMatches(computedMatches);

        previews.sort((a, b) => b.matchScore - a.matchScore);
        setTopJobs(previews.slice(0, 3));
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
    // Guests (and the brief auth check) see the exact original landing page.
    return <LandingPage />;
  }

  const scores = latest?.radar_scores ?? null;
  const topAxis = scores
    ? AXIS_LABELS.map((a) => ({ ...a, value: toScore(scores[a.key]) })).sort((a, b) => b.value - a.value)[0]
    : null;
  const recommendedRole = latest?.recommended_role ?? latest?.career ?? null;

  // ความพร้อมสู่ตลาดงาน — computed from rankJobs over jobs + job_search_cache.
  const strongMatches = matches?.filter((m) => m.score >= 60).length ?? 0;
  const averageScore = matches?.length
    ? Math.round(matches.reduce((sum, m) => sum + m.score, 0) / matches.length)
    : 0;
  const topMatch = matches && matches.length > 0 ? matches[0] : null;
  const lowAxes = scores
    ? AXIS_LABELS.filter((a) => {
        const v = toScore(scores[a.key]);
        return v > 0 && v < 60;
      }).map((a) => a.label)
    : [];
  const suggestedSkills = [
    ...new Set([...lowAxes, ...(matches ?? []).slice(0, 5).flatMap((m) => m.missingSkills)]),
  ].slice(0, 8);
  const scoreByTitle = new Map((matches ?? []).map((m) => [m.job.title.trim().toLowerCase(), m.score]));

  return (
    <div className="min-h-screen bg-[#f7f9ff] text-slate-900">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* ============ 1. EXECUTIVE HERO BANNER + KPI CARDS ============ */}
        <section>
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 p-6 text-white shadow-lg shadow-blue-600/15 sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 right-24 h-48 w-48 rounded-full bg-indigo-300/20 blur-2xl" />
            <div className="relative">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.15em] text-blue-50">
                แดชบอร์ดภาพรวมพอร์ตโฟลิโอ
              </span>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
                สวัสดี, {profileName || 'ผู้ใช้งาน'}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm font-medium text-blue-100">
                {latest
                  ? `ผลวิเคราะห์ล่าสุดแนะนำสายงาน: ${recommendedRole ?? latest.career ?? 'กำลังประมวลผล'} — พร้อมใช้ทุกเครื่องมือได้เลย`
                  : 'เริ่มต้นเส้นทางอาชีพของคุณ — วิเคราะห์พอร์ตโฟลิโอ สร้างเรซูเม่ และจับคู่งานในที่เดียว'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/main"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-blue-700 shadow-md transition-all hover:bg-blue-50 active:scale-95"
                >
                  วิเคราะห์พอร์ตด้วย AI
                </Link>
                <Link
                  href="/resume"
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-extrabold text-white backdrop-blur transition-all hover:bg-white/20 active:scale-95"
                >
                  แก้ไขเรซูเม่
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {/* KPI 1 — recommended role */}
            <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">สายงานที่แนะนำล่าสุด</p>
                  {dataReady ? (
                    recommendedRole ? (
                      <p className="mt-2 text-lg font-black leading-snug text-slate-900">{recommendedRole}</p>
                    ) : (
                      <p className="mt-2 text-sm font-bold text-slate-500">ยังไม่มีผลวิเคราะห์</p>
                    )
                  ) : (
                    <div className="mt-3 h-8 animate-pulse rounded-lg bg-slate-100" />
                  )}
                </div>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Briefcase className="h-5 w-5" />
                </span>
              </div>
              <Link href="/main" className="mt-4 inline-block text-[11px] font-extrabold text-blue-600 hover:underline">
                {recommendedRole ? 'ดูรายละเอียด →' : 'เริ่มวิเคราะห์ →'}
              </Link>
            </div>

            {/* KPI 2 — top axis */}
            <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">ทักษะเด่นสูงสุด</p>
                  {dataReady ? (
                    topAxis && topAxis.value > 0 ? (
                      <>
                        <p className="mt-2 truncate text-lg font-black text-slate-900">{topAxis.label}</p>
                        <div className="mt-2.5 h-1.5 rounded-full bg-slate-100">
                          <div className="h-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-500" style={{ width: `${topAxis.value}%` }} />
                        </div>
                        <p className="mt-1 text-[11px] font-bold text-slate-400">{topAxis.value}%</p>
                      </>
                    ) : (
                      <p className="mt-2 text-sm font-bold text-slate-500">ยังไม่มีข้อมูลคะแนน</p>
                    )
                  ) : (
                    <div className="mt-3 h-8 animate-pulse rounded-lg bg-slate-100" />
                  )}
                </div>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Sparkles className="h-5 w-5" />
                </span>
              </div>
              <span className="mt-4 inline-block text-[11px] font-extrabold text-indigo-600">จากผลวิเคราะห์ 6 มิติ</span>
            </div>

            {/* KPI 3 — portfolio count */}
            <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">ผลงานในคลัง</p>
                  {dataReady ? (
                    <>
                      <p className="mt-1 text-3xl font-black leading-none text-slate-900">
                        {portfolioCount ?? 0}
                        <span className="ml-1 text-sm font-bold text-slate-400">รายการ</span>
                      </p>
                      <p className="mt-1.5 text-[11px] font-bold text-slate-400">ไฟล์ในคลังผลงานของคุณ</p>
                    </>
                  ) : (
                    <div className="mt-3 h-8 animate-pulse rounded-lg bg-slate-100" />
                  )}
                </div>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <FolderCheck className="h-5 w-5" />
                </span>
              </div>
              <Link href="/main" className="mt-4 inline-block text-[11px] font-extrabold text-blue-600 hover:underline">จัดการคลัง →</Link>
            </div>

            {/* KPI 4 — resume & QR */}
            <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">เรซูเม่ & QR Code</p>
                  {dataReady ? (
                    <>
                      <p className="mt-2 text-lg font-black text-slate-900">{resumeExists ? 'มีเรซูเม่แล้ว' : 'ยังไม่มีเรซูเม่'}</p>
                      <p className="mt-1 text-[11px] font-bold text-slate-400">แชร์ลิงก์สาธารณะให้ผู้ประกอบการสแกน</p>
                    </>
                  ) : (
                    <div className="mt-3 h-8 animate-pulse rounded-lg bg-slate-100" />
                  )}
                </div>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <QrCode className="h-5 w-5" />
                </span>
              </div>
              <div className="mt-4 flex gap-3">
                <Link href="/resume" className="text-[11px] font-extrabold text-blue-600 hover:underline">สร้าง/แก้ไข →</Link>
                <Link href="/resume/view" className="text-[11px] font-extrabold text-emerald-600 hover:underline">ดูแบบสาธารณะ →</Link>
              </div>
            </div>
          </div>
        </section>

        {/* ============ 2. 4-STEP WORKFLOW QUICK ACTIONS ============ */}
        <section>
          <h2 className="text-lg font-black text-slate-900">เริ่มต้นใช้งานต่อ</h2>
          <p className="mt-1 text-xs font-medium text-slate-500">เส้นทาง 4 ขั้นตอนจากผลงานสู่โอกาส</p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <Link
                key={item.href + item.step}
                href={item.href}
                className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.accent}`} />
                <div className="flex items-center gap-3 pt-1">
                  <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}>
                    <item.Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-extrabold text-slate-500">
                      ขั้นตอนที่ {item.step}
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold leading-snug text-slate-900">{item.title}</h3>
                  </div>
                </div>
                <p className="mt-3 text-[11px] font-medium leading-relaxed text-slate-500">{item.desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-extrabold text-blue-600 transition-transform group-hover:translate-x-1">
                  เปิดเลย <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* ============ 2.5 ความพร้อมสู่ตลาดงาน ============ */}
        <section>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)] md:p-8">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-lg font-black text-slate-900">ความพร้อมสู่ตลาดงาน</h2>
                <p className="mt-1 text-xs font-medium text-slate-500">เทียบทักษะจากการวิเคราะห์พอร์ตและเรซูเม่กับตำแหน่งงานที่เปิดรับจริง</p>
              </div>
              <Link href="/jobs" className="text-sm font-extrabold text-blue-600 hover:text-blue-800">
                ดูงานทั้งหมด →
              </Link>
            </div>

            {!dataReady ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
              </div>
            ) : !latest ? (
              <div className="mt-5 rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 px-6 py-8 text-center">
                <p className="text-sm font-bold text-amber-800">ยังไม่มีผลวิเคราะห์พอร์ต — เริ่มวิเคราะห์เพื่อดูความพร้อมและคำแนะนำทักษะ</p>
                <Link href="/main" className="mt-4 inline-flex rounded-full bg-blue-600 px-6 py-2.5 text-xs font-extrabold text-white hover:bg-blue-700">
                  เริ่มวิเคราะห์พอร์ตด้วย AI →
                </Link>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-50 p-4">
                    <p className="text-2xl font-black text-emerald-700">{strongMatches}</p>
                    <p className="mt-1 text-[11px] font-bold text-emerald-800/80">งานที่เหมาะมาก (≥60%)</p>
                  </div>
                  <div className="rounded-2xl bg-blue-50 p-4">
                    <p className="text-2xl font-black text-blue-700">{averageScore}%</p>
                    <p className="mt-1 text-[11px] font-bold text-blue-800/80">คะแนนเฉลี่ยทุกตำแหน่ง</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">ตำแหน่งที่ตรงที่สุด</p>
                  {topMatch ? (
                    <>
                      <p className="mt-1.5 text-sm font-black text-slate-900">{topMatch.job.title}</p>
                      <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                        {topMatch.job.company?.name ?? 'ไม่ระบุบริษัท'} · {topMatch.job.location}
                      </p>
                      <span className="mt-2 inline-block rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold text-blue-700">
                        {topMatch.score}% Match
                      </span>
                    </>
                  ) : (
                    <p className="mt-1.5 text-xs font-bold text-slate-400">
                      {userSkillCount === 0 ? 'เพิ่มทักษะเพื่อดูคำแนะนำ' : 'ยังไม่มีตำแหน่งงานให้เปรียบเทียบ'}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">ทักษะที่ควรเสริม</p>
                  {suggestedSkills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {suggestedSkills.map((skill) => (
                        <span key={skill} className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-800">
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs font-bold text-slate-400">
                      {userSkillCount === 0 ? 'เพิ่มทักษะในเรซูเม่หรือวิเคราะห์พอร์ตเพื่อดูคำแนะนำ' : 'ไม่มีช่องว่างทักษะที่สำคัญ'}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ============ 3. TOP MATCHED JOBS PREVIEW ============ */}
        <section>
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-lg font-black text-slate-900">ตำแหน่งงานที่ตรงกับคุณ</h2>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {recommendedRole ? `จับคู่จากสายงานที่แนะนำ: ${recommendedRole}` : 'ยังไม่มีข้อมูลจับคู่ — สำรวจงานทั้งหมดได้เลย'}
              </p>
            </div>
            <Link href="/jobs" className="text-sm font-extrabold text-blue-600 hover:text-blue-800">
              ดูตำแหน่งงานทั้งหมด →
            </Link>
          </div>

          {!dataReady ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : topJobs.length === 0 ? (
            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-8">
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Search className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-700">ยังไม่มีตำแหน่งงานที่จับคู่ได้ในขณะนี้</p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">สำรวจตลาดงานทั้งหมดและกรองตามสายอาชีพของคุณ</p>
              </div>
              <Link
                href="/jobs"
                className="flex-shrink-0 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-blue-700"
              >
                ค้นหาตำแหน่งงานที่ตรงกับคุณ →
              </Link>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {topJobs.map((job) => {
                const pct = scoreByTitle.get(job.title.trim().toLowerCase());
                return (
                <Link
                  key={job.key}
                  href="/jobs"
                  className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <p className="text-sm font-extrabold leading-snug text-slate-900 group-hover:text-blue-700">{job.title}</p>
                  <p className="mt-1 text-[11px] font-bold text-slate-500">{job.company}</p>
                  <p className="mt-1 text-[11px] font-medium text-slate-400">{job.location}</p>
                  <span className="mt-3 inline-block rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold text-blue-700">
                    {pct !== undefined ? `${pct}% Match` : `ตรงกับโปรไฟล์ ${job.matchScore > 4 ? 'สูง' : job.matchScore > 2 ? 'มาก' : 'พอใช้'}`}
                  </span>
                </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

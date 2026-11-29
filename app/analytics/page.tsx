'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import RadarChart from '../components/RadarChart';
import { loadJobBoard } from '../../lib/jobs';
import { rankJobs, matchTone, uniqueSkills } from '../../lib/jobMatching';
import { loadResumeDraft } from '../../lib/resume';
import { careerLabel, CAREER_OPTIONS } from '../../lib/careers';
import {
  buildScoreSnapshot,
  buildSkillFrequency,
  collectUserSkills,
  readinessSummary,
  type AnalysisLike,
} from '../../lib/careerAnalytics';
import type { Job, ResumeData, ScoreDimensions } from '../../lib/platform.types';
import type { MyAnalysisRow } from '../../lib/profiles';

const RADAR_LABELS = [
  'ทักษะเทคนิค',
  'ทักษะทั่วไป',
  'การบริหารจัดการ',
  'ความแม่นยำของข้อมูล',
  'การสื่อสาร',
  'ความคิดสร้างสรรค์',
];

// Bilingual keyword aliases per career track — used to measure skill overlap
// (Thai + English terms) against the user's analyzed skills and live postings.
const TRACK_ALIASES: Record<string, string[]> = {
  'Software Engineer': ['วิศวกรซอฟต์แวร์', 'ซอฟต์แวร์', 'software', 'developer', 'frontend', 'backend', 'full stack', 'programmer', 'coding'],
  'Data Scientist': ['นักวิทยาศาสตร์ข้อมูล', 'วิทยาศาสตร์ข้อมูล', 'data scientist', 'data analyst', 'analytics', 'machine learning', 'data'],
  'UX Designer': ['นักออกแบบประสบการณ์ผู้ใช้', 'ux', 'ui', 'ux designer', 'experience design', 'product designer'],
  'Cybersecurity Analyst': ['นักวิเคราะห์ความมั่นคงปลอดภัยไซเบอร์', 'ไซเบอร์', 'cybersecurity', 'security analyst', 'infosec', 'network security'],
  'Marketing Strategist': ['นักกลยุทธ์การตลาด', 'การตลาด', 'marketing', 'strategist', 'brand', 'marketing strategy'],
  'Finance Analyst': ['นักวิเคราะห์การเงิน', 'การเงิน', 'finance', 'financial analyst', 'financial'],
  'Accountant': ['นักบัญชี', 'บัญชี', 'accountant', 'accounting', 'audit', 'bookkeeping'],
  'Teacher': ['ครู', 'อาจารย์', 'teacher', 'lecturer', 'education', 'teaching', 'lesson'],
  'Nurse': ['พยาบาล', 'nurse', 'nursing', 'patient care', 'ward'],
  'Healthcare Specialist': ['บุคลากรสายสุขภาพ', 'สุขภาพ', 'health', 'medical', 'hospital', 'clinic', 'pharmacy'],
  'Graphic Designer': ['นักออกแบบกราฟิก', 'กราฟิก', 'graphic design', 'ออกแบบ', 'illustrator', 'photoshop', 'branding'],
  'Hospitality Specialist': ['งานบริการ', 'ท่องเที่ยว', 'hospitality', 'hotel', 'tourism', 'restaurant', 'chef'],
  'Civil Engineer': ['วิศวกรโยธา', 'โยธา', 'civil engineer', 'construction', 'โครงสร้าง'],
  'Mechanical Engineer': ['วิศวกรเครื่องกล', 'เครื่องกล', 'mechanical engineer', 'machinery'],
  'Digital Marketer': ['นักการตลาดดิจิทัล', 'digital marketing', 'การตลาดดิจิทัล', 'seo', 'social media', 'content'],
  'Human Resources': ['ทรัพยากรบุคคล', 'hr', 'human resources', 'recruitment', 'personnel'],
  'Logistics Specialist': ['โลจิสติกส์', 'logistics', 'supply chain', 'คลังสินค้า', 'shipping', 'warehouse'],
};

// --- Defensive extraction helpers -----------------------------------------
// analysis_results rows can carry skills/scores either as top-level columns
// or nested inside JSON payloads (result/analysis/data/breakdown), and skill
// entries may be plain strings or { name | skill | title } objects.

const asStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        for (const key of ['name', 'skill', 'title', 'label'] as const) {
          const v = rec[key];
          if (typeof v === 'string' && v.trim()) return v;
        }
      }
      return '';
    })
    .filter((s): s is string => s.trim() !== '');
};

const NESTED_PAYLOAD_KEYS = ['result', 'analysis', 'data', 'breakdown', 'payload'] as const;

const extractRowSkills = (row: MyAnalysisRow): string[] => {
  const raw = row as unknown as Record<string, unknown>;
  const direct = [...asStringArray(raw.skills), ...asStringArray(raw.detected_skills)];
  const nested = NESTED_PAYLOAD_KEYS.flatMap((key) => {
    const container = raw[key];
    if (!container || typeof container !== 'object') return [];
    const rec = container as Record<string, unknown>;
    return [...asStringArray(rec.skills), ...asStringArray(rec.detected_skills)];
  });
  return [...direct, ...nested];
};

const extractRadarScores = (row: MyAnalysisRow): Partial<ScoreDimensions> | null => {
  const raw = row as unknown as Record<string, unknown>;
  const candidates: unknown[] = [raw.radar_scores, raw.scores];
  for (const key of NESTED_PAYLOAD_KEYS) {
    const container = raw[key];
    if (!container || typeof container !== 'object') continue;
    const rec = container as Record<string, unknown>;
    candidates.push(rec.radar_scores, rec.scores);
  }
  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      const rec = candidate as Record<string, unknown>;
      if (['technical', 'soft', 'management', 'accuracy', 'communication', 'creativity'].some((k) => typeof rec[k] === 'number')) {
        return rec as Partial<ScoreDimensions>;
      }
    }
  }
  return null;
};

// job_search_cache.jobs_payload may be a direct array or wrap items under
// results / jobs_results / items.
const extractPayloadItems = (payload: unknown): Record<string, unknown>[] => {
  const items: Record<string, unknown>[] = [];
  const pushItems = (value: unknown) => {
    if (!Array.isArray(value)) return;
    for (const item of value) {
      if (item && typeof item === 'object') items.push(item as Record<string, unknown>);
    }
  };
  if (Array.isArray(payload)) {
    pushItems(payload);
  } else if (payload && typeof payload === 'object') {
    const rec = payload as Record<string, unknown>;
    for (const key of ['results', 'jobs_results', 'items', 'jobs'] as const) {
      pushItems(rec[key]);
    }
  }
  return items;
};

const apiJobToJob = (item: Record<string, unknown>, idx: number): Job => {
  const workMode = item.work_mode;
  const company = item.company && typeof item.company === 'object' ? (item.company as Job['company']) : null;
  return {
    id: typeof item.id === 'string' ? item.id : `api-${idx}`,
    company_id: typeof item.company_id === 'string' ? item.company_id : '',
    title: typeof item.title === 'string' ? item.title : '',
    description: typeof item.description === 'string' ? item.description : '',
    location: typeof item.location === 'string' ? item.location : '',
    work_mode: workMode === 'remote' || workMode === 'hybrid' ? workMode : 'onsite',
    employment_type: typeof item.employment_type === 'string' ? item.employment_type : '',
    required_skills: asStringArray(item.required_skills),
    nice_to_have: asStringArray(item.nice_to_have),
    career_en: typeof item.career_en === 'string' ? item.career_en : null,
    salary_range: typeof item.salary_range === 'string' ? item.salary_range : null,
    apply_url: typeof item.apply_url === 'string' ? item.apply_url : null,
    is_active: item.is_active !== false,
    source: 'live-api',
    company,
  };
};

export default function AnalyticsPage() {
  const router = useRouter();
  const [analyses, setAnalyses] = useState<MyAnalysisRow[]>([]);
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof loadJobBoard>>['jobs']>([]);
  const [cachedJobs, setCachedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [scoreMode, setScoreMode] = useState<'latest' | 'peak'>('latest');

  // --- Auth check: redirect unauthenticated visitors immediately ---
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { getSessionUser } = await import('../../lib/auth');
        const user = await getSessionUser();
        if (!cancelled && !user) {
          router.push('/login?redirect=' + window.location.pathname);
        }
      } catch {
        if (!cancelled) router.push('/login');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const draft = loadResumeDraft();
      let rows: MyAnalysisRow[] = [];
      let hasUser = false;

      try {
        const { getSessionUser } = await import('../../lib/auth');
        const user = await getSessionUser();
        if (user) {
          hasUser = true;
          const { listMyAnalyses } = await import('../../lib/profiles');
          rows = await listMyAnalyses(user.id);
        }
      } catch {
        // Supabase unavailable: fall back to the local resume draft.
      }

      const board = await loadJobBoard();

      // Cached SerpApi postings from job_search_cache — mapped to pseudo-Job
      // rows so readiness and % match can score them exactly like DB jobs.
      // Never throws on failure.
      const cached: Job[] = [];
      try {
        const { supabase } = await import('../../lib/supabaseClient');
        const { data: cacheRows, error: cacheError } = await supabase
          .from('job_search_cache')
          .select('jobs_payload')
          .order('updated_at', { ascending: false })
          .limit(50);
        if (!cacheError && Array.isArray(cacheRows)) {
          let cacheIdx = 0;
          for (const row of cacheRows) {
            const payload = (row as { jobs_payload?: unknown }).jobs_payload;
            for (const item of extractPayloadItems(payload)) {
              const title = typeof item.title === 'string' ? item.title.trim() : '';
              if (!title || cached.length >= 150) continue;
              const company = typeof item.company === 'string' ? item.company.trim() : '';
              const location = typeof item.location === 'string' ? item.location.trim() : '';
              const description = typeof item.description === 'string' ? item.description : '';
              const employmentType = typeof item.employment_type === 'string' ? item.employment_type : '';
              cached.push({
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
                company: company
                  ? { id: '', name: company, industry: '', location: '', website: null, description: '' }
                  : null,
              });
            }
          }
        }
      } catch {
        // Table missing or Supabase offline — readiness falls back to skill-only scoring.
      }

      // Guaranteed non-empty comparison pool: when both `jobs` and
      // `job_search_cache` are empty (fresh DB / RLS), ask /api/jobs for live
      // postings around the user's recommended role so the readiness metrics
      // still reflect the real market whenever user data exists.
      const hasUserData = rows.length > 0 || (draft?.skills?.length ?? 0) > 0 || Boolean(draft?.headline?.trim());
      if (board.jobs.length === 0 && cached.length === 0 && hasUserData) {
        try {
          const latestRow = rows[0];
          const roleHint =
            latestRow?.recommended_role ??
            latestRow?.career ??
            latestRow?.career_en ??
            draft?.headline ??
            '';
          const skillHint = [
            ...(latestRow?.skills ?? []),
            ...(draft?.skills ?? []),
          ]
            .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
            .slice(0, 12)
            .join(',');
          const params = new URLSearchParams();
          if (roleHint.trim()) params.set('role', roleHint.trim().slice(0, 120));
          if (skillHint) params.set('matchSkills', skillHint);
          const res = await fetch(`/api/jobs?${params.toString()}`);
          if (res.ok) {
            const body = (await res.json()) as { jobs?: unknown };
            const apiItems = Array.isArray(body.jobs) ? (body.jobs as Record<string, unknown>[]) : [];
            apiItems.slice(0, 60).forEach((item, idx) => {
              const job = apiJobToJob(item, idx);
              if (job.title) cached.push(job);
            });
          }
        } catch {
          // Live jobs API unavailable — metrics stay skill-only.
        }
      }

      if (cancelled) return;

      setAnalyses(rows);
      setResume(draft);
      setJobs(board.jobs);
      setCachedJobs(cached);
      setSignedIn(hasUser);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Normalize rows once: pull skills + 6-axis scores out of every supported
  // shape (top-level columns or nested result/analysis/data/breakdown JSON,
  // string[] or {name|skill|title}[] entries) so downstream helpers always
  // see the full detected profile.
  const normalizedAnalyses = useMemo<AnalysisLike[]>(
    () =>
      analyses.map((row) => ({
        skills: extractRowSkills(row),
        career: row.career,
        career_en: row.career_en,
        technical: row.technical ?? 0,
        soft: row.soft ?? 0,
        management: row.management ?? 0,
        accuracy: row.accuracy ?? 0,
        radar_scores: extractRadarScores(row) ?? row.radar_scores,
      })),
    [analyses],
  );

  // Combined skill set: every detected skill across analysis history + resume
  // skills + the AI-recommended role/keywords, so a completed analysis always
  // yields an active profile even when the resume form's skills array is empty.
  const skills = useMemo(() => {
    const latest = analyses[0];
    return uniqueSkills(
      collectUserSkills(normalizedAnalyses, resume, [
        ...normalizedAnalyses.flatMap((a) => a.skills),
        latest?.recommended_role ?? '',
        latest?.career ?? '',
        ...(latest?.job_keywords ?? []),
      ]),
    );
  }, [normalizedAnalyses, analyses, resume]);

  const snapshot = useMemo(
    () => buildScoreSnapshot(normalizedAnalyses, resume),
    [normalizedAnalyses, resume],
  );

  // Unique postings across both `jobs` and `job_search_cache`, deduped by
  // title+company so cached duplicates of DB rows don't double-count.
  const allJobs = useMemo(() => {
    const seen = new Set<string>();
    return [...jobs, ...cachedJobs].filter((job) => {
      const key = `${job.title}|${job.company?.name ?? ''}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [jobs, cachedJobs]);

  const matches = useMemo(
    () => rankJobs(allJobs, { userSkills: skills, preferredCareer: snapshot.careerEn, preferredLocation: resume?.location ?? '' }),
    [allJobs, skills, snapshot.careerEn, resume],
  );

  const summary = useMemo(() => readinessSummary(matches), [matches]);

  // Career readiness = 70% skill/portfolio overlap + 30% live market match.
  // Skill overlap is measured against bilingual aliases so every track scores
  // from real portfolio data even when no cached job postings exist yet.
  const readiness = useMemo(() => {
    const latest = analyses[0];
    const userBits = [
      ...skills,
      snapshot.career ?? '',
      snapshot.careerEn ?? '',
      latest?.recommended_role ?? '',
      latest?.career ?? '',
      latest?.career_en ?? '',
    ]
      .join(' ')
      .toLowerCase();

    const market = [
      ...jobs.map((job) => ({
        text: `${job.title} ${job.description ?? ''} ${job.company?.name ?? ''} ${job.location ?? ''}`.toLowerCase(),
        careerEn: job.career_en ?? null,
      })),
      ...cachedJobs.map((job) => ({
        text: `${job.title} ${job.description ?? ''} ${job.company?.name ?? ''} ${job.location ?? ''}`.toLowerCase(),
        careerEn: job.career_en ?? null,
      })),
    ];

    const tracks: { key: string; label: string; aliases: string[] }[] = CAREER_OPTIONS.map((c) => ({
      key: c.value,
      label: c.label,
      aliases: TRACK_ALIASES[c.value] ?? [c.label, c.value],
    }));

    // Dynamic track for the AI-recommended role when it isn't a fixed option.
    const dynRole = (latest?.recommended_role ?? latest?.career ?? '').trim();
    if (dynRole && !tracks.some((t) => t.key === dynRole || t.label === dynRole)) {
      const dynAliases = [
        dynRole,
        latest?.career_en ?? '',
        latest?.career ?? '',
        ...(latest?.job_keywords ?? []).slice(0, 4),
      ].filter((v, i, arr) => v.trim() !== '' && arr.findIndex((x) => x.trim().toLowerCase() === v.trim().toLowerCase()) === i);
      tracks.push({ key: `role:${dynRole}`, label: dynRole, aliases: dynAliases });
    }

    return tracks
      .map((track) => {
        const hits = track.aliases.filter((a) => a.trim() !== '' && userBits.includes(a.trim().toLowerCase()));
        const overlap = track.aliases.length
          ? Math.min(100, Math.round((hits.length / Math.min(4, track.aliases.length)) * 100))
          : 0;
        const careerHit =
          snapshot.careerEn === track.key ||
          (snapshot.career !== null && snapshot.career === track.label) ||
          (latest?.career_en ?? '').toLowerCase() === track.key.toLowerCase();
        const skillScore = careerHit ? Math.max(overlap, 70) : overlap;

        const related = market.filter(
          (m) =>
            (m.careerEn !== null && m.careerEn === track.key) ||
            track.aliases.some((a) => a.trim() !== '' && m.text.includes(a.trim().toLowerCase())),
        );
        const jobCount = related.length;
        const marketScore = jobCount === 0 ? 0 : Math.min(100, 25 + jobCount * 12);
        const value = Math.round(skillScore * 0.7 + marketScore * 0.3);
        return { career: track.key, label: track.label, value, jobCount, skillScore };
      })
      .sort((a, b) => b.value - a.value || b.jobCount - a.jobCount);
  }, [analyses, skills, snapshot, jobs, cachedJobs]);
  const frequency = useMemo(
    () => buildSkillFrequency(normalizedAnalyses, resume),
    [normalizedAnalyses, resume],
  );

  // Peak-per-axis mode: max score each dimension ever reached across analysis
  // history, so repeated runs never drag the radar down through averaging.
  const peakDims = useMemo<ScoreDimensions | null>(() => {
    if (normalizedAnalyses.length === 0) return null;
    const axes = ['technical', 'soft', 'management', 'accuracy', 'communication', 'creativity'] as const;
    const out = {} as Record<(typeof axes)[number], number>;
    for (const axis of axes) out[axis] = 0;
    for (const row of normalizedAnalyses) {
      const r = row.radar_scores;
      for (const axis of axes) {
        const n = typeof r?.[axis] === 'number' ? (r?.[axis] as number) : NaN;
        if (Number.isFinite(n)) {
          out[axis] = Math.max(out[axis], Math.min(100, Math.max(0, Math.round(n))));
        }
      }
    }
    return out;
  }, [normalizedAnalyses]);

  const activeDims: ScoreDimensions =
    scoreMode === 'peak' && peakDims ? peakDims : snapshot;

  const radarValues = [
    activeDims.technical,
    activeDims.soft,
    activeDims.management,
    activeDims.accuracy,
    activeDims.communication,
    activeDims.creativity,
  ];
  const latestAnalysis = analyses.length > 0 ? analyses[0] : null;
  const hasData = Boolean(latestAnalysis || resume);
  const maxFrequency = frequency[0]?.count ?? 1;

  // ทักษะที่ควรเสริม — competency axes scoring <60 plus skill gaps found in the
  // top job matches and track terms the profile doesn't evidence yet.
  const improveSkills = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    const push = (value: string) => {
      const clean = value.trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    };

    const axes: { key: keyof ScoreDimensions; label: string }[] = [
      { key: 'technical', label: 'ทักษะเทคนิค' },
      { key: 'soft', label: 'ทักษะทั่วไป' },
      { key: 'management', label: 'การบริหารจัดการ' },
      { key: 'accuracy', label: 'ความแม่นยำของข้อมูล' },
      { key: 'communication', label: 'การสื่อสาร' },
      { key: 'creativity', label: 'ความคิดสร้างสรรค์' },
    ];
    axes.forEach((axis) => {
      if ((activeDims[axis.key] ?? 0) < 60) push(axis.label);
    });

    matches.slice(0, 5).forEach((match) => match.missingSkills.slice(0, 2).forEach(push));

    // Track terms expected for the recommended career that aren't evidenced
    // by the combined skill list yet.
    const trackKey = snapshot.careerEn ?? latestAnalysis?.career_en ?? null;
    const aliases = trackKey ? (TRACK_ALIASES[trackKey] ?? []) : [];
    const have = skills.join(' ').toLowerCase();
    aliases
      .filter((alias) => alias.trim().length >= 4 && !have.includes(alias.trim().toLowerCase()))
      .slice(0, 3)
      .forEach(push);

    return out.slice(0, 8);
  }, [activeDims, matches, snapshot.careerEn, latestAnalysis, skills]);

  const statCards = [
    { label: 'คะแนนทักษะเทคนิค', desc: 'ความรู้และความชำนาญเฉพาะทางที่ใช้ปฏิบัติงานในสายอาชีพ', value: activeDims.technical, tone: 'bg-blue-500' },
    { label: 'คะแนนทักษะทั่วไป', desc: 'การปรับตัว การเรียนรู้สิ่งใหม่ และการทำงานร่วมกับผู้อื่น', value: activeDims.soft, tone: 'bg-violet-500' },
    { label: 'คะแนนการบริหารจัดการ', desc: 'การวางแผน บริหารเวลา และควบคุมงานหรือทีมให้สำเร็จ', value: activeDims.management, tone: 'bg-indigo-500' },
    { label: 'ความน่าเชื่อถือของข้อมูล', desc: 'ความถูกต้อง ครบถ้วน และความน่าเชื่อถือของเอกสารหลักฐาน', value: activeDims.accuracy, tone: 'bg-emerald-500' },
    { label: 'คะแนนการสื่อสาร', desc: 'การเรียบเรียง อธิบาย และนำเสนอผลงานให้เข้าใจชัดเจน', value: activeDims.communication, tone: 'bg-amber-500' },
    { label: 'คะแนนความคิดสร้างสรรค์', desc: 'การคิดริเริ่ม ออกแบบ และแก้ปัญหาในมุมมองใหม่', value: activeDims.creativity, tone: 'bg-purple-500' },
  ];

  return (
    <div className="min-h-screen bg-[#f7f9ff] text-slate-800">
      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        {!signedIn && (
          <div className="mb-4 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-[11px] font-extrabold text-blue-700 flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
            โหมดสำรวจแบบสาธารณะ — เข้าสู่ระบบเพื่อดูผลวิเคราะห์พอร์ตโฟลิโอของคุณ
          </div>
        )}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-600">Career Analytics</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 md:text-4xl">แดชบอร์ดวิเคราะห์เส้นทางอาชีพ</h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-slate-500">
              รวมผลวิเคราะห์พอร์ตโฟลิโอ ทักษะจากเรซูเม่ และตำแหน่งงานที่เปิดรับ เพื่อดูว่าคุณพร้อมแค่ไหนสำหรับแต่ละสายอาชีพ
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/main" className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700">
              อัปโหลดผลงาน
            </Link>
            <Link href="/resume" className="rounded-full bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-slate-800">
              แก้ไขเรซูเม่
            </Link>
          </div>
        </div>

        {!loading && !hasData && (
          <div className="mt-6 rounded-3xl border border-dashed border-amber-300 bg-amber-50/70 px-6 py-10 text-center">
            <h2 className="text-lg font-black text-amber-900">ยังไม่มีข้อมูลเพียงพอสำหรับวิเคราะห์</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm font-medium text-amber-800/80">
              อัปโหลดใบเซอร์ ทรานสคริปต์ หรือผลงานให้ AI วิเคราะห์ หรือกรอกทักษะในเรซูเม่ก่อน แล้วกลับมาดูแดชบอร์ดนี้ ระบบจะคำนวณคะแนนและจับคู่งานให้อัตโนมัติ
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/main" className="rounded-full bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-blue-700">
                เริ่มวิเคราะห์พอร์ตโฟลิโอ
              </Link>
              <Link href="/resume" className="rounded-full border border-amber-300 bg-white px-5 py-2.5 text-xs font-extrabold text-amber-800 hover:bg-amber-100">
                กรอกเรซูเม่
              </Link>
            </div>
          </div>
        )}

        {!signedIn && hasData && (
          <p className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-blue-800">
            กำลังแสดงข้อมูลจากเรซูเม่ที่บันทึกไว้ในเครื่องนี้ — เข้าสู่ระบบเพื่อรวมผลวิเคราะห์จากพอร์ตโฟลิโอของคุณด้วย
          </p>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">ภาพรวมทักษะ 6 มิติ</h2>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {snapshot.source === 'analysis'
                    ? 'อ้างอิงผลวิเคราะห์พอร์ตโฟลิโอล่าสุด'
                    : 'ประมาณการจากทักษะและประสบการณ์ในเรซูเม่'}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-extrabold text-slate-600">
                {latestAnalysis ? new Date(latestAnalysis.analyzed_at).toLocaleDateString('th-TH') : 'เรซูเม่'}
              </span>
            </div>

            {analyses.length > 0 && (
              <div className="mt-4 inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
                {(
                  [
                    { value: 'latest', label: 'คะแนนล่าสุด (Latest)' },
                    { value: 'peak', label: 'คะแนนสูงสุดรายด้าน (Peak per Axis)' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => setScoreMode(mode.value)}
                    className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                      scoreMode === mode.value
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-500 hover:text-blue-700'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            )}
            {analyses.length > 0 && (
              <p className="mt-2 text-xs text-slate-500">
                {scoreMode === 'peak'
                  ? 'รวมคะแนนสูงสุดที่เคยทำได้ในแต่ละด้านจากประวัติการวิเคราะห์ทั้งหมด'
                  : 'แสดงผลคะแนนจากการวิเคราะห์พอร์ตโฟลิโอครั้งล่าสุด'}
              </p>
            )}

            <div className="mt-4 grid items-center gap-6 md:grid-cols-[280px_minmax(0,1fr)]">
              <div className="mx-auto w-full max-w-[320px]">
                <RadarChart labels={RADAR_LABELS} values={radarValues} size={400} />
              </div>
              <div className="space-y-3">
                {statCards.map((stat) => (
                  <div key={stat.label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-600">{stat.label}</span>
                      <span className="text-slate-900">{stat.value}%</span>
                    </div>
                    <p className="mb-2 mt-0.5 text-xs text-slate-500">{stat.desc}</p>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className={`h-2 rounded-full ${stat.tone}`} style={{ width: `${Math.max(0, Math.min(100, stat.value))}%` }} />
                    </div>
                  </div>
                ))}
                <div className="rounded-2xl bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">สายอาชีพที่ตรงที่สุด</p>
                  <p className="mt-1 text-sm font-black text-slate-800">
                    {careerLabel(snapshot.careerEn ?? latestAnalysis?.career_en)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
            <h2 className="text-lg font-black text-slate-900">ความพร้อมสู่ตลาดงาน</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">เทียบโปรไฟล์ของคุณกับตำแหน่งงานที่เปิดรับในระบบ</p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-emerald-50 p-4">
                <p className="text-2xl font-black text-emerald-700">{summary.strongMatches}</p>
                <p className="mt-1 text-[11px] font-bold text-emerald-800/80">งานที่เหมาะมาก (≥60%)</p>
              </div>
              <div className="rounded-2xl bg-blue-50 p-4">
                <p className="text-2xl font-black text-blue-700">{summary.averageScore}%</p>
                <p className="mt-1 text-[11px] font-bold text-blue-800/80">คะแนนเฉลี่ยทุกตำแหน่ง</p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-100 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">ตำแหน่งที่ตรงที่สุด</p>
              {summary.topMatch ? (
                <>
                  <p className="mt-1.5 text-sm font-black text-slate-900">{summary.topMatch.job.title}</p>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                    {summary.topMatch.job.company?.name ?? 'ไม่ระบุบริษัท'} · {summary.topMatch.job.location}
                  </p>
                  <span className={`mt-2 inline-block rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${matchTone(summary.topMatch.score).className}`}>
                    {matchTone(summary.topMatch.score).label} {summary.topMatch.score}%
                  </span>
                </>
              ) : (
                <p className="mt-1.5 text-xs font-bold text-slate-400">ยังไม่มีตำแหน่งงานให้เปรียบเทียบ</p>
              )}
              <Link href="/jobs" className="mt-3 inline-block text-[11px] font-extrabold text-blue-600 hover:underline">
                ดูงานทั้งหมด →
              </Link>
            </div>

            <div className="mt-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">ทักษะที่ควรเสริม</p>
              {improveSkills.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {improveSkills.map((skill) => (
                    <span key={skill} className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-800">
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-xs font-bold text-slate-400">
                  {latestAnalysis ? 'ไม่มีช่องว่างทักษะสำคัญจากข้อมูลล่าสุด' : 'เพิ่มทักษะเพื่อดูคำแนะนำ'}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
            <h2 className="text-lg font-black text-slate-900">ความพร้อมรายสายอาชีพ</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">รวมความพร้อมทักษะจากพอร์ต (70%) กับตำแหน่งงานที่เปิดรับจริง (30%) เรียงจากสูงไปต่ำ</p>

            <div className="mt-5 space-y-4">
              {readiness.map((item) => (
                <div key={item.career}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-xs font-bold">
                    <span className="text-slate-700">{item.label}</span>
                    <span className="text-slate-900">{item.value}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full ${
                        item.value >= 60 ? 'bg-emerald-500' : item.value >= 35 ? 'bg-blue-500' : 'bg-slate-300'
                      }`}
                      style={{ width: `${item.value}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] font-bold text-slate-400">
                    {item.jobCount > 0
                      ? `พบ ${item.jobCount} ตำแหน่งงานที่ตรงกัน • ทักษะตรง ${item.skillScore}%`
                      : 'ประเมินจากทักษะในพอร์ตของคุณ (ยังไม่มีประกาศงานในแคช)'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
            <h2 className="text-lg font-black text-slate-900">ทักษะที่พบบ่อยในโปรไฟล์</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">นับจากผลวิเคราะห์ล่าสุดและทักษะในเรซูเม่</p>

            {frequency.length === 0 ? (
              <p className="mt-8 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-xs font-bold text-slate-400">
                ยังไม่พบทักษะ — เพิ่มทักษะในเรซูเม่หรืออัปโหลดผลงานให้ AI วิเคราะห์
              </p>
            ) : (
              <div className="mt-5 space-y-3.5">
                {frequency.map((item) => (
                  <div key={item.skill}>
                    <div className="mb-1 flex items-center justify-between text-xs font-bold">
                      <span className="truncate text-slate-700">{item.skill}</span>
                      <span className="ml-2 flex shrink-0 items-center gap-1.5">
                        {item.documents > 1 && (
                          <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[9px] font-extrabold text-blue-700">
                            พบใน {item.documents} เอกสาร
                          </span>
                        )}
                        <span className="text-slate-400">{item.count}</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                        style={{ width: `${Math.max(6, Math.round((item.count / maxFrequency) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">ประวัติการวิเคราะห์ล่าสุด</h2>
              <p className="mt-1 text-xs font-medium text-slate-500">ผลจาก AI ล่าสุด 5 รายการ</p>
            </div>
            <Link href="/main" className="text-[11px] font-extrabold text-blue-600 hover:underline">
              ไปที่หน้าวิเคราะห์ →
            </Link>
          </div>

          {analyses.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs font-bold text-slate-400">
              {signedIn ? 'ยังไม่มีผลวิเคราะห์ — อัปโหลดผลงานเพื่อเริ่มต้น' : 'เข้าสู่ระบบเพื่อดูประวัติการวิเคราะห์ของคุณ'}
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                    <th className="py-2.5 pr-4">ไฟล์ / หลักฐาน</th>
                    <th className="py-2.5 pr-4">สายอาชีพ</th>
                    <th className="py-2.5 pr-4">เทคนิค</th>
                    <th className="py-2.5 pr-4">ทั่วไป</th>
                    <th className="py-2.5 pr-4">บริหาร</th>
                    <th className="py-2.5">วันที่</th>
                  </tr>
                </thead>
                <tbody>
                  {analyses.slice(0, 5).map((row) => (
                    <tr key={row.id} className="border-b border-slate-50 last:border-0">
                      <td className="max-w-[200px] truncate py-3 pr-4 font-bold text-slate-700">{row.portfolio_title}</td>
                      <td className="py-3 pr-4 font-bold text-slate-600">
                        {careerLabel(row.career_en ?? row.career)}
                      </td>
                      <td className="py-3 pr-4 font-extrabold text-blue-700">{row.technical ?? 0}%</td>
                      <td className="py-3 pr-4 font-extrabold text-violet-700">{row.soft ?? 0}%</td>
                      <td className="py-3 pr-4 font-extrabold text-indigo-700">{row.management ?? 0}%</td>
                      <td className="py-3 font-bold text-slate-400">
                        {new Date(row.analyzed_at).toLocaleDateString('th-TH')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
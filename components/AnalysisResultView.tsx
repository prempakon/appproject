import React from 'react';
import RadarChart from '@/app/components/RadarChart';
import type { ScoreDimensions } from '@/lib/platform.types';

export const ANALYSIS_RADAR_LABELS = [
  'ทักษะเทคนิค',
  'ทักษะทั่วไป',
  'การบริหารจัดการ',
  'ความแม่นยำของข้อมูล',
  'การสื่อสาร',
  'ความคิดสร้างสรรค์',
] as const;

const RADAR_KEYS = ['technical', 'soft', 'management', 'accuracy', 'communication', 'creativity'] as const;

export interface AnalysisSkillNotes {
  technical?: string | null;
  soft?: string | null;
  management?: string | null;
  accuracy?: string | null;
  communication?: string | null;
  creativity?: string | null;
}

// Generic dictionary-style descriptions the model sometimes falls back to —
// treated as "no evidence note" so the card never shows a canned definition.
const GENERIC_NOTE_PHRASES = new Set([
  'ทักษะการสื่อสารและนำเสนอผลงาน',
  'ระดับความน่าเชื่อถือของหลักฐานที่ AI ใช้วิเคราะห์',
  'ความสามารถในการคิดไอเดียและออกแบบงานใหม่',
  'การสื่อสารและการทำงานร่วมกับผู้อื่น',
  'การวางแผน การจัดลำดับความสำคัญ และการส่งมอบงาน',
  'ความเชี่ยวชาญเฉพาะทางจากหลักฐานที่ AI วิเคราะห์',
]);

function evidenceNote(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  return GENERIC_NOTE_PHRASES.has(v) ? null : v;
}

// Alternate keys the API/DB may use per axis (e.g. `general`, `data_accuracy`).
const NOTE_KEY_ALIASES: Record<string, string[]> = {
  technical: ['technical', 'technical_note', 'hardSkills'],
  soft: ['soft', 'general', 'soft_note', 'general_skills'],
  management: ['management', 'management_note'],
  accuracy: ['accuracy', 'data_accuracy', 'dataAccuracy', 'accuracy_note', 'data_accuracy_note'],
  communication: ['communication', 'communication_note'],
  creativity: ['creativity', 'creativity_note'],
};

// Containers that may nest per-axis reasons inside the scores/breakdown object.
const NOTE_CONTAINER_KEYS = ['notes', 'skillNotes', 'skill_notes', 'reasons', 'breakdown', 'details', 'scores', 'axisNotes', 'dimensionNotes'];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function noteFromSources(axis: string, sources: (Record<string, unknown> | null | undefined)[]): string | null {
  const keys = NOTE_KEY_ALIASES[axis] ?? [axis];
  for (const src of sources) {
    if (!src) continue;
    for (const key of keys) {
      const hit = evidenceNote(typeof src[key] === 'string' ? (src[key] as string) : null);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * Resolve an axis's evidence note from every shape it may arrive in:
 * top-level `skillNotes`, alias keys, and nested note containers inside the
 * scores/breakdown object (`radar_scores._notes`, `scores.notes`, …).
 */
export function resolveAxisNote(
  axis: string,
  skillNotes?: AnalysisSkillNotes | null,
  scores?: Partial<ScoreDimensions> | null,
): string | null {
  const scoreRec = asRecord(scores);
  const containers: (Record<string, unknown> | null | undefined)[] = [asRecord(skillNotes)];
  if (scoreRec) {
    containers.push(scoreRec);
    for (const key of NOTE_CONTAINER_KEYS) containers.push(asRecord(scoreRec[key]));
    // One more level: radar_scores._notes / breakdown may itself nest notes.
    for (const key of NOTE_CONTAINER_KEYS) {
      const inner = asRecord(scoreRec[key]);
      if (inner) for (const nested of NOTE_CONTAINER_KEYS) containers.push(asRecord(inner[nested]));
    }
  }
  return noteFromSources(axis, containers);
}

const CAREER_TH: Record<string, string> = {
  'Software Engineer': 'วิศวกรซอฟต์แวร์',
  'Data Scientist': 'นักวิทยาศาสตร์ข้อมูล',
  'UX Designer': 'นักออกแบบประสบการณ์ผู้ใช้',
  'Cybersecurity Analyst': 'นักวิเคราะห์ความมั่นคงปลอดภัยไซเบอร์',
  'Marketing Strategist': 'นักกลยุทธ์การตลาด',
  'Finance Analyst': 'นักวิเคราะห์การเงิน',
};

function clampScore(value: unknown, fallback: number): number {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/**
 * Normalize legacy/partial `radar_scores` rows to a complete 0–100 profile.
 * Missing axes are derived from the values that do exist, so historical rows
 * never render `0%`, `undefined`, or `NaN`.
 */
export function normalizeScoreDimensions(scores?: Partial<ScoreDimensions> | null): ScoreDimensions {
  const source = scores ?? {};
  const technical = clampScore(source.technical, 0);
  const soft = clampScore(source.soft, 0);
  const management = clampScore(source.management, 0);
  const accuracy = clampScore(source.accuracy, Math.round((technical + soft + management) / 3));
  const communication = clampScore(source.communication, Math.round((technical + soft) / 2));
  const creativity = clampScore(source.creativity, Math.round((soft + management) / 2));
  return { technical, soft, management, accuracy, communication, creativity };
}

function resolveCareerLabel(career?: string | null, careerEn?: string | null): { label: string; isFallback: boolean } {
  const raw = (career ?? '').trim();
  if (raw) return { label: raw, isFallback: false };
  const en = (careerEn ?? '').trim();
  if (en) {
    const hit = Object.keys(CAREER_TH).find((k) => k.toLowerCase() === en.toLowerCase());
    return { label: hit ? CAREER_TH[hit] : en, isFallback: true };
  }
  return { label: 'ยังระบุสายงานไม่ได้', isFallback: true };
}

type CareerPersona =
  | 'developer'
  | 'healthcare'
  | 'teacher'
  | 'accountant'
  | 'designer'
  | 'hospitality'
  | 'engineer';

const PERSONA_MATCHERS: { persona: CareerPersona; pattern: RegExp }[] = [
  { persona: 'developer', pattern: /developer|software|programmer|frontend|backend|full\s*stack|web|data\s*(scientist|analyst|engineer)|ai\b|it\b|ซอฟต์แวร์|โปรแกรมเมอร์|นักพัฒนา|ไอที|ข้อมูล/i },
  { persona: 'healthcare', pattern: /nurse|doctor|health|medical|pharmac|physical\s*therap|dentist|พยาบาล|แพทย์|สาธารณสุข|เภสัช|กายภาพ|ทันต/i },
  { persona: 'teacher', pattern: /teacher|tutor|educator|lecturer|professor|ครู|อาจารย์|การศึกษา|สอน/i },
  { persona: 'accountant', pattern: /account|finance|financial|bank|audit|บัญชี|การเงิน|ธนาคาร|ตรวจสอบ/i },
  { persona: 'designer', pattern: /design|artist|creative|graphic|ux\b|ui\b|illustrat|ออกแบบ|ศิลป|กราฟิก|ครีเอทีฟ/i },
  { persona: 'hospitality', pattern: /hotel|hospitality|tourism|chef|culinary|food|travel|โรงแรม|ท่องเที่ยว|อาหาร|บริการ/i },
  { persona: 'engineer', pattern: /engineer|mechanic|electric|civil|industrial|construction|วิศวกร|ช่าง|ไฟฟ้า|โยธา|อุตสาหกรรม/i },
];

export function resolveCareerPersona(career?: string | null, careerEn?: string | null): CareerPersona {
  const haystack = `${career ?? ''} ${careerEn ?? ''}`.trim();
  if (!haystack) return 'developer';
  const hit = PERSONA_MATCHERS.find(({ pattern }) => pattern.test(haystack));
  return hit?.persona ?? 'developer';
}

const PERSONA_THEME: Record<CareerPersona, { from: string; to: string; halo: string }> = {
  developer: { from: '#60a5fa', to: '#1d4ed8', halo: '#bfdbfe' },
  healthcare: { from: '#34d399', to: '#047857', halo: '#a7f3d0' },
  teacher: { from: '#a78bfa', to: '#6d28d9', halo: '#ddd6fe' },
  accountant: { from: '#fbbf24', to: '#b45309', halo: '#fde68a' },
  designer: { from: '#f472b6', to: '#be185d', halo: '#fbcfe8' },
  hospitality: { from: '#fb923c', to: '#c2410c', halo: '#fed7aa' },
  engineer: { from: '#38bdf8', to: '#0369a1', halo: '#bae6fd' },
};

/**
 * Tier 1 avatar — a role-matched "3D-style" vector character instead of the
 * generic briefcase. Colour, hat, and prop are chosen from the career label so
 * every profession in the demo presets gets a recognisable mascot.
 */
export function CareerAvatar({ persona }: { persona: CareerPersona }) {
  const theme = PERSONA_THEME[persona];
  const bodyId = `career-body-${persona}`;
  const faceId = `career-face-${persona}`;
  const haloId = `career-halo-${persona}`;
  return (
    <div className="relative flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-white shadow-lg shadow-slate-900/10 ring-1 ring-slate-900/5">
      <svg viewBox="0 0 64 64" role="img" aria-label="ตัวละครแทนสายอาชีพ" className="h-[58px] w-[58px]">
        <defs>
          <linearGradient id={bodyId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.from} />
            <stop offset="100%" stopColor={theme.to} />
          </linearGradient>
          <radialGradient id={faceId} cx="35%" cy="25%" r="80%">
            <stop offset="0%" stopColor="#fff1e6" />
            <stop offset="100%" stopColor="#f3c39d" />
          </radialGradient>
          <radialGradient id={haloId} cx="50%" cy="35%" r="60%">
            <stop offset="0%" stopColor={theme.halo} />
            <stop offset="100%" stopColor={theme.halo} stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="32" cy="31" r="30" fill={`url(#${haloId})`} />
        {/* shoulders / torso */}
        <path d="M9 64c0-11.6 10.3-19 23-19s23 7.4 23 19z" fill={`url(#${bodyId})`} />
        <path d="M9 64c0-11.6 10.3-19 23-19 3.2 0 6.2.4 8.9 1.2C34 49 28.4 54.7 27.4 64z" fill="#ffffff" fillOpacity="0.18" />
        {/* neck + head */}
        <rect x="28" y="34" width="8" height="9" rx="3.5" fill="#e8b18a" />
        <circle cx="32" cy="25" r="11.5" fill={`url(#${faceId})`} />
        <path d="M20.8 22.3c.8-6.1 5.7-9.8 11.6-9.8 6 0 10.6 3.6 11.3 9.1-3.3.3-6.1-1.6-8.4-3.2-2.5 2.6-6.9 4.1-14.5 3.9z" fill="#1f2937" />
        <circle cx="27.4" cy="26.3" r="1.35" fill="#1f2937" />
        <circle cx="36.6" cy="26.3" r="1.35" fill="#1f2937" />
        <circle cx="27.8" cy="25.9" r="0.45" fill="#ffffff" />
        <circle cx="37" cy="25.9" r="0.45" fill="#ffffff" />
        <path d="M29.2 30.6c1.7 1.7 3.9 1.7 5.6 0" stroke="#b06a4b" strokeWidth="1.3" strokeLinecap="round" fill="none" />

        {/* role props */}
        {persona === 'developer' && (
          <g>
            <rect x="17" y="45" width="30" height="16" rx="3" fill="#0f172a" />
            <rect x="19.5" y="47.5" width="25" height="10" rx="1.5" fill="#38bdf8" />
            <text x="32" y="55.4" textAnchor="middle" fontSize="6" fontWeight="700" fill="#0f172a">&lt;/&gt;</text>
          </g>
        )}
        {persona === 'healthcare' && (
          <g>
            <path d="M22 45h20v6.5c0 3-2.6 5.5-10 5.5s-10-2.5-10-5.5z" fill="#ffffff" />
            <path d="M27 45l5 5.5 5-5.5" fill="#e2e8f0" />
            <path d="M24 46v5c0 3.2 3.1 5.6 8 5.6s8-2.4 8-5.6v-5" stroke="#0ea5e9" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <circle cx="40" cy="52" r="2.4" fill="#e11d48" />
            <circle cx="40" cy="52" r="1.1" fill="#fff" />
          </g>
        )}
        {persona === 'teacher' && (
          <g>
            <path d="M18 15.5L32 10l14 5.5-14 5.6z" fill="#111827" />
            <rect x="30.5" y="20" width="3" height="7" rx="1.5" fill="#111827" />
            <path d="M22 47h20l-2 12H24z" fill="#fef3c7" />
            <path d="M32 47v12" stroke="#cbd5e1" strokeWidth="1.4" />
          </g>
        )}
        {persona === 'accountant' && (
          <g>
            <path d="M29 45h6l1.4 5-4.4 3-4.4-3z" fill="#b91c1c" />
            <rect x="20" y="48" width="15" height="13" rx="2" fill="#1e293b" />
            <rect x="22" y="50" width="11" height="4" rx="1" fill="#94a3b8" />
            {[0, 1, 2].map((row) =>
              [0, 1, 2].map((col) => (
                <rect key={`${row}-${col}`} x={22 + col * 4} y={55 + row * 2} width="2.6" height="1.4" rx="0.7" fill="#f8fafc" />
              )),
            )}
          </g>
        )}
        {persona === 'designer' && (
          <g>
            <path d="M18 17c4-5 11-5 15-1l2 3-16 3z" fill="#be185d" />
            <circle cx="35" cy="53" r="9" fill="#ffffff" />
            <circle cx="35" cy="45.5" r="2.1" fill="#ef4444" />
            <circle cx="28.6" cy="51" r="2.1" fill="#3b82f6" />
            <circle cx="41.4" cy="51" r="2.1" fill="#22c55e" />
            <circle cx="32" cy="58" r="2.1" fill="#eab308" />
            <circle cx="38" cy="58" r="1.7" fill="#a855f7" />
          </g>
        )}
        {persona === 'hospitality' && (
          <g>
            <path d="M22 17c-2.5-3.5 1-6 3.5-4.5C26 9 30 8 32 10.4 34 8 38 9 38.5 12.5 41 11 44.5 13.5 42 17z" fill="#ffffff" />
            <rect x="21" y="16.5" width="22" height="4" rx="2" fill="#f8fafc" />
            <path d="M29 45h6l1.5 6-4.5 3-4.5-3z" fill="#111827" />
            <rect x="24" y="52" width="16" height="9" rx="2.5" fill="#ffffff" fillOpacity="0.9" />
            <path d="M24 56h16" stroke="#f97316" strokeWidth="1.2" />
          </g>
        )}
        {persona === 'engineer' && (
          <g>
            <path d="M20 22a12 12 0 0124 0z" fill="#facc15" />
            <rect x="18.5" y="21" width="27" height="3.6" rx="1.8" fill="#eab308" />
            <rect x="30" y="12" width="4" height="8" rx="1.6" fill="#fde047" />
            <circle cx="38" cy="52" r="6.4" fill="#ffffff" fillOpacity="0.92" />
            <circle cx="38" cy="52" r="2.4" fill="#0369a1" />
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <rect key={angle} x="37" y="44.4" width="2" height="2.6" rx="0.8" fill="#0369a1" transform={`rotate(${angle} 38 52)`} />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}

/** Tier 1 — Career Match Banner (สรุปสายงานที่สอดคล้อง) */
export function CareerMatchBanner({
  career,
  careerEn,
  meta,
  action,
}: {
  career?: string | null;
  careerEn?: string | null;
  meta?: string | null;
  action?: React.ReactNode;
}) {
  const { label, isFallback } = resolveCareerLabel(career, careerEn);
  const persona = resolveCareerPersona(career, careerEn);
  return (
    <div className="border border-slate-100 rounded-2xl p-6 flex items-center gap-5 bg-gradient-to-r from-blue-50/80 via-white to-white">
      <CareerAvatar persona={persona} />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-extrabold text-slate-800 leading-relaxed text-balance">{label}</p>
        {isFallback && (
          <p className="text-[11px] text-slate-400 leading-relaxed mt-1">
            หลักฐานยังน้อย อัปโหลดใบเซอร์ ทรานสคริปต์ หรืองานโปรเจกต์เพิ่มเพื่อให้ AI แนะนำสายงานได้
          </p>
        )}
        {meta && (
          <p className="mt-1 text-[11px] font-medium text-slate-400 truncate" title={meta}>{meta}</p>
        )}
      </div>
      {action && <div className="flex-shrink-0" data-pdf-hide>{action}</div>}
    </div>
  );
}

/** Tier 2 — 2-Column RadarChart + 6-Axis Skill Cards */
export function AnalysisRadarGrid({
  scores,
  skillNotes,
  chartSize = 360,
}: {
  scores?: Partial<ScoreDimensions> | null;
  skillNotes?: AnalysisSkillNotes | null;
  chartSize?: number;
}) {
  const normalized = normalizeScoreDimensions(scores);
  const noteFor = (key: 'technical' | 'soft' | 'management' | 'accuracy' | 'communication' | 'creativity') =>
    resolveAxisNote(key, skillNotes, scores);
  const cards = [
    { key: 'technical', label: 'ทักษะเทคนิค', desc: 'ความชำนาญเฉพาะทางและการปฏิบัติงานจริง', score: normalized.technical, note: noteFor('technical') ?? 'ประเมินจากทักษะเฉพาะทางที่พบในเอกสารที่ส่งมา', bar: 'bg-blue-500', badge: 'border-blue-100 bg-blue-50 text-blue-700' },
    { key: 'soft', label: 'ทักษะทั่วไป', desc: 'การปรับตัว การเรียนรู้ และการทำงานร่วมกับผู้อื่น', score: normalized.soft, note: noteFor('soft') ?? 'ประเมินจากทักษะการทำงานร่วมกับผู้อื่นในหลักฐาน', bar: 'bg-violet-500', badge: 'border-violet-100 bg-violet-50 text-violet-700' },
    { key: 'management', label: 'การบริหารจัดการ', desc: 'การวางแผน บริหารเวลา และควบคุมงานหรือทีม', score: normalized.management, note: noteFor('management') ?? 'ประเมินจากการวางแผนและการส่งมอบงานในหลักฐาน', bar: 'bg-indigo-500', badge: 'border-indigo-100 bg-indigo-50 text-indigo-700' },
    { key: 'accuracy', label: 'ความแม่นยำของข้อมูล', desc: 'ความถูกต้อง ครบถ้วน และความน่าเชื่อถือของหลักฐาน', score: normalized.accuracy, note: noteFor('accuracy') ?? 'ประเมินจากความครบถ้วนและความชัดเจนของเอกสารหลักฐาน', bar: 'bg-emerald-500', badge: 'border-emerald-100 bg-emerald-50 text-emerald-700' },
    { key: 'communication', label: 'การสื่อสาร', desc: 'การเรียบเรียง อธิบาย และนำเสนอผลงาน', score: normalized.communication, note: noteFor('communication') ?? 'ประเมินจากการนำเสนอและการสื่อสารในผลงาน', bar: 'bg-amber-500', badge: 'border-amber-100 bg-amber-50 text-amber-700' },
    { key: 'creativity', label: 'ความคิดสร้างสรรค์', desc: 'การคิดริเริ่ม ออกแบบ และแก้ปัญหาแนวใหม่', score: normalized.creativity, note: noteFor('creativity') ?? 'ประเมินจากไอเดียและงานออกแบบในหลักฐาน', bar: 'bg-purple-500', badge: 'border-purple-100 bg-purple-50 text-purple-700' },
  ];
  return (
    <div className="border border-slate-100 rounded-2xl bg-slate-50/50 p-4 sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5">
          <div className="w-full max-w-[400px] mx-auto flex items-center justify-center p-0">
            <RadarChart
              labels={[...ANALYSIS_RADAR_LABELS]}
              values={RADAR_KEYS.map((key) => normalized[key])}
              size={chartSize}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:col-span-7">
          {cards.map((card) => (
            <div key={card.key} className="flex h-full flex-col rounded-xl border border-slate-100 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-semibold text-slate-900">{card.label}</p>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${card.badge}`}>{card.score}</span>
              </div>
              <div className="mt-2.5 mb-3 h-1.5 rounded-full bg-slate-200">
                <div className={`h-1.5 rounded-full ${card.bar}`} style={{ width: `${card.score}%` }} />
              </div>
              <p className="mb-3 text-xs leading-snug text-slate-500">{card.desc}</p>
              <div className="mt-auto rounded-xl border border-slate-100 bg-slate-50/90 p-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
                {card.note}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Tier 3 — Detected Skills Tag Cloud (ทักษะที่ตรวจพบจากเอกสาร) */
export function DetectedSkillsCloud({ skills }: { skills: string[] }) {
  const safeSkills = Array.isArray(skills) ? skills.filter((skill): skill is string => typeof skill === 'string' && skill.trim() !== '') : [];
  return (
    <section>
      <div className="flex items-center gap-3 mb-4">
        <h4 className="text-sm font-extrabold text-slate-800">ทักษะที่ตรวจพบจากเอกสาร</h4>
        <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-2 py-0.5 rounded border border-blue-100">{safeSkills.length} ทักษะ</span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {safeSkills.length > 0 ? (
          safeSkills.map((skill, i) => (
            <span key={`${skill}-${i}`} className="px-3 py-1.5 text-xs font-bold rounded-md bg-blue-50 text-blue-700 border border-blue-100">{skill}</span>
          ))
        ) : (
          <p className="text-xs font-medium text-slate-600">ไม่พบทักษะจากไฟล์ที่ส่ง — ดูรายการไฟล์ที่ AI ไม่นับด้านล่าง</p>
        )}
      </div>
    </section>
  );
}

export interface AnalysisResultViewProps {
  career?: string | null;
  careerEn?: string | null;
  scores?: Partial<ScoreDimensions> | null;
  skills: string[];
  skillNotes?: AnalysisSkillNotes | null;
  meta?: string | null;
  action?: React.ReactNode;
  chartSize?: number;
  className?: string;
}

/**
 * Unified 3-Tier AI Analysis Layout shared by `/main` and the
 * "ผลการวิเคราะห์ทักษะด้วยระบบ AI" modal. Legacy 3-bar progress rows are
 * intentionally absent — every consumer renders this single component.
 */
export function AnalysisResultView({
  career,
  careerEn,
  scores,
  skills,
  skillNotes,
  meta,
  action,
  chartSize = 360,
  className = '',
}: AnalysisResultViewProps) {
  return (
    <div className={`w-full space-y-6 ${className}`.trim()}>
      {/* Tier 1 — Career Match Banner */}
      <section>
        <h4 className="text-sm font-extrabold text-slate-800 mb-4">สรุปสายงานที่สอดคล้อง</h4>
        <CareerMatchBanner career={career} careerEn={careerEn} meta={meta} action={action} />
      </section>

      {/* Tier 2 — RadarChart + 6 skill cards */}
      <section>
        <h4 className="text-sm font-extrabold text-slate-800 mb-4">ระดับทักษะรายด้าน</h4>
        <AnalysisRadarGrid scores={scores} skillNotes={skillNotes} chartSize={chartSize} />
      </section>

      {/* Tier 3 — Detected skills tag cloud */}
      <DetectedSkillsCloud skills={skills} />
    </div>
  );
}

export default AnalysisResultView;

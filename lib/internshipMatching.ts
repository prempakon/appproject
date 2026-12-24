// Pure deterministic + Local NLP (TF-IDF Cosine Similarity) matching helpers
// for LRU Intern (Zero Cloud LLM API calls, < 10ms, 0% numeric % display).

import {
  buildTfIdfCorpus,
  computeTfIdfCosineSimilarity,
  type TfIdfCorpus,
} from './nlpMatching';

export type InternshipTier = 1 | 2;

export type InternshipStatus = 'saved' | 'applied' | 'interview' | 'accepted' | 'rejected';

export interface SeniorReview {
  quote: string;
  tags: string[];
  author: string;
  academicYear: number;
}

export interface InternshipPlace {
  id: string;
  tier: InternshipTier;
  mono: string;
  avatarBg: string;
  avatarFg: string;
  name: string;
  /** Position or job title (e.g. Software Developer, นักวิชาการคอมพิวเตอร์) */
  role?: string;
  /** Department or division (e.g. กลุ่มงานสุขภาพดิจิทัล, กองสื่อสาร) */
  department?: string;
  /** Full postal address (used for official letters) */
  address?: string;
  org?: string;
  province: string;
  mode: string;
  allowance: string;
  majors: string[];
  skills: string[];
  description: string;
  seniorCount?: number;
  latestYear?: number;
  reviews?: SeniorReview[];
  source?: string;
  deadline?: string;
  applyUrl?: string;
  /** Private HR / letter recipient info — shown to staff/letters only, never public */
  contactName?: string;
  contactPosition?: string;
  contactPhone?: string;
  contactEmail?: string;
}

export interface StudentInternshipProfile {
  name: string;
  major: string;
  track: string;
  /** Advisor rule: once confirmed, student cannot freely swap internship tracks */
  trackLocked?: boolean;
  skills: string[];
  provinces: string[];
  modes: string[];
  projectSummary: string;
}

export interface MatchEvaluation {
  /** Internal sort key only — never display as a percentage score to users. */
  score: number;
  majorHit: boolean;
  matchedSkills: string[];
  missingSkills: string[];
  provHit: boolean;
  nlpSimilarity: number;
  reasons: string[];
}

export interface PendingReviewItem {
  id: string;
  organizationName: string;
  major: string;
  cohort: string;
  quote: string;
  tags: string[];
  status: 'pending' | 'approved' | 'hidden';
}

export interface PrepCalendarEvent {
  id: string;
  orderNo: number;
  dateLabel: string;
  title: string;
  hours: number;
  targetGroup: string;
  responsible: string;
}

/** 13 Curricula of the Faculty of Science and Technology, Loei Rajabhat University */
export const SCITECH_MAJORS = [
  'วิทยาการคอมพิวเตอร์',
  'เทคโนโลยีสารสนเทศ',
  'วิทยาการข้อมูลและการวิเคราะห์',
  'วิทยาศาสตร์สิ่งแวดล้อม',
  'เคมี',
  'ชีววิทยา',
  'ฟิสิกส์',
  'คณิตศาสตร์และสถิติ',
  'สาธารณสุขศาสตร์',
  'วิทยาศาสตร์และเทคโนโลยีการอาหาร',
  'เกษตรศาสตร์',
  'เทคโนโลยีการเกษตร',
  'วิทยาศาสตร์ทั่วไป',
] as const;

export const MAJOR_SKILL_CATALOG: Record<string, string[]> = {
  วิทยาการคอมพิวเตอร์: [
    'React',
    'Next.js',
    'TypeScript',
    'SQL',
    'Python',
    'Node.js',
    'Git',
    'Docker',
    'REST API',
    'UI/UX',
    'IT Support',
    'Network',
  ],
  เทคโนโลยีสารสนเทศ: [
    'HTML/CSS',
    'JavaScript',
    'SQL',
    'Network',
    'IT Support',
    'PHP',
    'Linux',
    'Cybersecurity',
    'Digital Operations',
  ],
  วิทยาการข้อมูลและการวิเคราะห์: [
    'Python',
    'SQL',
    'Power BI',
    'Excel ขั้นสูง',
    'Data Analysis',
    'Machine Learning',
    'Statistics',
  ],
  วิทยาศาสตร์สิ่งแวดล้อม: [
    'GIS / QGIS',
    'ตรวจวิเคราะห์น้ำ',
    'EIA',
    'ISO 14001',
    'สถิติสิ่งแวดล้อม',
    'Excel ขั้นสูง',
  ],
  เคมี: ['HPLC / GC', 'Titration', 'QA/QC', 'ISO 17025', 'วิเคราะห์ตัวอย่าง', 'ความปลอดภัยแล็บ'],
  ชีววิทยา: ['จุลชีววิทยา', 'เพาะเลี้ยงเนื้อเยื่อ', 'กล้องจุลทรรศน์', 'เก็บตัวอย่างภาคสนาม', 'Lab Safety'],
  ฟิสิกส์: ['อิเล็กทรอนิกส์', 'Arduino / IoT', 'การสอบเทียบเครื่องมือ', 'วิเคราะห์ข้อมูล', 'พลังงานทดแทน'],
  คณิตศาสตร์และสถิติ: ['Python', 'R', 'SQL', 'Power BI', 'Excel ขั้นสูง', 'Data Analysis', 'SPSS'],
  สาธารณสุขศาสตร์: ['ระบาดวิทยา', 'อนามัยสิ่งแวดล้อม', 'อาชีวอนามัย', 'ส่งเสริมสุขภาพ', 'ฐานข้อมูลสุขภาพ'],
  วิทยาศาสตร์และเทคโนโลยีการอาหาร: ['GMP / HACCP', 'QA/QC อาหาร', 'วิเคราะห์คุณค่าอาหาร', 'จุลชีววิทยาอาหาร', 'พัฒนาผลิตภัณฑ์'],
  เกษตรศาสตร์: ['การจัดการแปลงเกษตร', 'วิเคราะห์ดินและปุ๋ย', 'อารักขาพืช', 'เกษตรอินทรีย์', 'Smart Farming'],
  เทคโนโลยีการเกษตร: ['Smart Farming', 'IoT การเกษตร', 'แปรรูปผลผลิต', 'โดรนเพื่อการเกษตร', 'การจัดการฟาร์ม'],
  วิทยาศาสตร์ทั่วไป: ['การจัดการห้องปฏิบัติการ', 'สื่อการสอนวิทย์', 'ทักษะการทดลอง', 'STEM', 'ความปลอดภัยแล็บ'],
};

export const INTERNSHIP_PROVINCES = [
  'เลย',
  'กรุงเทพมหานคร',
  'ขอนแก่น',
  'อุดรธานี',
  'เชียงใหม่',
  'หนองบัวลำภู',
  'สกลนคร',
  'ชลบุรี',
] as const;

export const INTERNSHIP_TRACKS = [
  'ฝึกประสบการณ์วิชาชีพ (2–4 เดือน)',
  'สหกิจศึกษา (4 เดือนขึ้นไป)',
] as const;

export const INTERNSHIP_STAGES: {
  key: Exclude<InternshipStatus, 'rejected'>;
  label: string;
  shortLabel: string;
  color: string;
}[] = [
  { key: 'saved', label: 'สนใจ / เล็งไว้', shortLabel: 'สนใจ', color: '#0055FF' },
  { key: 'applied', label: 'ยื่นใบสมัครแล้ว', shortLabel: 'ยื่นแล้ว', color: '#D97706' },
  { key: 'interview', label: 'นัดสัมภาษณ์', shortLabel: 'สัมภาษณ์', color: '#B45309' },
  { key: 'accepted', label: 'ได้ที่ฝึกงานแล้ว', shortLabel: 'ได้แล้ว', color: '#047857' },
];

const SKILL_SYNONYMS: Record<string, string> = {
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  nodejs: 'node.js',
  ts: 'typescript',
  js: 'javascript',
  postgres: 'sql',
  postgresql: 'sql',
  mysql: 'sql',
  qgis: 'gis / qgis',
  gis: 'gis / qgis',
  hplc: 'hplc / gc',
  gc: 'hplc / gc',
  'ui / ux': 'ui/ux',
  ux: 'ui/ux',
  ui: 'ui/ux',
};

function canonicalizeSkill(skill: string): string {
  const clean = skill.trim().toLowerCase();
  return SKILL_SYNONYMS[clean] ?? clean;
}

export function buildPlacesNlpCorpus(places: InternshipPlace[]): TfIdfCorpus {
  return buildTfIdfCorpus(
    places.map((p) => [p.name, p.role ?? '', p.department ?? '', p.skills.join(' '), p.description].join(' ')),
  );
}

export function evaluateInternshipMatch(
  place: InternshipPlace,
  profile: StudentInternshipProfile,
  corpus?: TfIdfCorpus,
): MatchEvaluation {
  const studentSkillSet = new Set(profile.skills.map(canonicalizeSkill));
  const majorHit = place.majors.includes(profile.major);
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const sk of place.skills) {
    if (studentSkillSet.has(canonicalizeSkill(sk))) matchedSkills.push(sk);
    else missingSkills.push(sk);
  }

  const provHit =
    profile.provinces.includes(place.province) ||
    (place.mode.toLowerCase().includes('online') && profile.modes.includes('Remote'));
  const skillRatio = matchedSkills.length / Math.max(1, place.skills.length);

  // Local NLP (TF-IDF + Cosine Similarity) between student profile & place role/description
  const studentDoc = [profile.major, profile.skills.join(' '), profile.projectSummary].join(' ');
  const placeDoc = [place.name, place.role ?? '', place.department ?? '', place.skills.join(' '), place.description].join(' ');
  const activeCorpus = corpus ?? buildTfIdfCorpus([studentDoc, placeDoc]);
  const nlpSimilarity = computeTfIdfCosineSimilarity(studentDoc, placeDoc, activeCorpus);

  // S = 70% Exact/Synonym Skill Overlap + 30% Local NLP Cosine Similarity
  const combinedSkillFactor = 0.7 * skillRatio + 0.3 * nlpSimilarity;

  // Tier 1: 30 Major + 35 Skill&NLP + 20 Senior History + 15 Location
  // Tier 2: 30 Major + 45 Skill&NLP + 15 Location + 10 Freshness
  const majorScore = majorHit ? 30 : 0;
  const skillScore = combinedSkillFactor * (place.tier === 1 ? 35 : 45);
  const historyOrFreshness =
    place.tier === 1 ? Math.min(20, (place.seniorCount ?? 0) * 4) : 10;
  const locScore = provHit ? 15 : 0;

  const reasons: string[] = [];
  if (majorHit) reasons.push(`ตรงสาขา${profile.major}`);
  if (matchedSkills.length > 0) {
    reasons.push(`ทักษะตรง ${matchedSkills.length}/${place.skills.length} รายการ`);
  }
  if (nlpSimilarity >= 0.18) {
    reasons.push('โครงงานและรายละเอียดงานสอดคล้องกัน');
  }
  if (place.tier === 1 && (place.seniorCount ?? 0) > 0) {
    reasons.push(`เคยรับ นศ.คณะฯ ${place.seniorCount} คน`);
  }
  if (provHit) reasons.push(`พื้นที่ ${formatProvinceLabel(place.province, true)}`);

  return {
    score: majorScore + skillScore + historyOrFreshness + locScore,
    majorHit,
    matchedSkills,
    missingSkills,
    provHit,
    nlpSimilarity,
    reasons,
  };
}

export function formatProvinceLabel(province: string, short = false): string {
  if (province.trim().toLowerCase() === 'online') {
    return short ? 'ออนไลน์' : 'ออนไลน์ (Online)';
  }
  return short ? `จ.${province}` : `จังหวัด${province}`;
}

export function buildExternalSearchLinks(
  major: string,
  skills: string[],
  province?: string,
): { label: string; url: string }[] {
  const parts = ['ฝึกงาน', major, ...skills.slice(0, 2)].filter(Boolean);
  if (province && province !== 'all') parts.push(province);
  const kw = encodeURIComponent(parts.join(' '));
  return [
    { label: 'JobThai', url: `https://www.jobthai.com/th/jobs?keyword=${kw}` },
    { label: 'JobsDB', url: `https://th.jobsdb.com/th/jobs?keywords=${kw}` },
    {
      label: 'LinkedIn',
      url: `https://www.linkedin.com/jobs/search/?keywords=${kw}&location=Thailand`,
    },
  ];
}

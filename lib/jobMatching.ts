import type { Job, JobMatch } from './platform.types';

// Synonym groups so Thai + English AI skill labels match real job postings accurately.
const SKILL_GROUPS: string[][] = [
  ['javascript', 'js', 'จาวาสคริปต์'],
  ['typescript', 'ts'],
  ['react', 'react.js', 'reactjs'],
  ['next.js', 'nextjs'],
  ['vue', 'vue.js', 'vuejs'],
  ['angular', 'angularjs'],
  ['node.js', 'nodejs', 'node'],
  ['frontend', 'front-end', 'front end', 'frontend development', 'ส่วนติดต่อผู้ใช้', 'ฟรอนต์เอนด์', 'ส่วนหน้า'],
  ['backend', 'back-end', 'back end', 'backend development', 'แบ็กเอนด์', 'หลังบ้าน'],
  ['web development', 'การพัฒนาเว็บไซต์', 'พัฒนาเว็บ', 'เว็บแอปพลิเคชัน'],
  ['system analysis', 'system analysis & design', 'วิเคราะห์และออกแบบระบบ', 'data flow diagram', 'dfd'],
  ['sql', 'mysql', 'postgresql', 'postgres', 'ฐานข้อมูล'],
  ['excel', 'microsoft excel', 'google sheets'],
  ['power bi', 'powerbi'],
  ['tableau', 'tableau desktop'],
  ['git', 'github', 'gitlab'],
  ['html', 'html5'],
  ['css', 'css3', 'tailwind', 'tailwind css'],
  ['figma', 'figma design'],
  ['ui/ux', 'ui design', 'ux design', 'ออกแบบ ui', 'ออกแบบ ux'],
  ['data visualization', 'dataviz', 'dashboard', 'แดชบอร์ด'],
  ['digital marketing', 'online marketing', 'การตลาดดิจิทัล', 'การตลาดออนไลน์'],
  ['social media', 'โซเชียลมีเดีย'],
  ['content strategy', 'content planning', 'คอนเทนต์'],
  ['google analytics', 'ga4'],
  ['network security', 'cybersecurity', 'ความมั่นคงปลอดภัยไซเบอร์'],
  ['linux', 'ubuntu', 'unix'],
  ['python', 'py'],
  ['pandas', 'python pandas'],
  ['machine learning', 'ml', 'แมชชีนเลิร์นนิง'],
  ['statistics', 'สถิติ'],
  ['accounting', 'บัญชี', 'การบัญชี'],
  ['financial analysis', 'financial modeling', 'วิเคราะห์การเงิน', 'การเงิน'],
  ['rest api', 'restful api', 'api'],
  ['react native', 'react-native'],
  ['firebase', 'google firebase'],
  ['seo', 'search engine optimization'],
  ['copywriting', 'copy writing'],
  ['canva', 'canva design'],
];

const CANONICAL = new Map<string, string>();
for (const group of SKILL_GROUPS) {
  for (const term of group) CANONICAL.set(term, group[0]);
}

export function normalizeSkill(skill: string): string {
  return skill
    .toLowerCase()
    .replace(/[()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function canonicalSkill(skill: string): string {
  const normalized = normalizeSkill(skill);
  return CANONICAL.get(normalized) ?? normalized;
}

/**
 * Extracts both the full normalized skill AND any known canonical tech/domain
 * tokens embedded inside verbose AI labels like:
 * "การพัฒนาเว็บไซต์ด้วย React (React.js)" -> ["react", "web development", ...]
 */
export function expandUserSkillKeys(userSkills: string[]): Map<string, string> {
  const keyToLabel = new Map<string, string>();
  for (const raw of userSkills) {
    const clean = raw.trim();
    if (!clean) continue;
    const norm = normalizeSkill(clean);
    const primary = CANONICAL.get(norm) ?? norm;
    if (primary && !keyToLabel.has(primary)) keyToLabel.set(primary, clean);

    // Extract parenthetical English terms, e.g. "(Frontend Web Development)" or "(React.js)"
    for (const m of clean.matchAll(/\(([^)]+)\)/g)) {
      const inner = normalizeSkill(m[1]);
      if (inner) {
        const innerCanon = CANONICAL.get(inner) ?? inner;
        if (!keyToLabel.has(innerCanon)) keyToLabel.set(innerCanon, m[1].trim());
      }
    }

    // Match any known synonym term appearing inside the skill phrase
    const padded = ` ${norm} `;
    for (const [term, canon] of CANONICAL.entries()) {
      const hasThai = /[\u0e00-\u0e7f]/.test(term);
      const hit = hasThai ? norm.includes(term) : padded.includes(` ${term} `);
      if (hit && !keyToLabel.has(canon)) {
        keyToLabel.set(canon, clean);
      }
    }
  }
  return keyToLabel;
}

export function matchSkills(userSkills: string[], requiredSkills: string[]) {
  const userKeyMap = expandUserSkillKeys(userSkills);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const skill of requiredSkills) {
    const key = canonicalSkill(skill);
    if (key && userKeyMap.has(key)) matched.push(skill);
    else missing.push(skill);
  }
  return { matched, missing };
}

export function uniqueSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const skill of skills) {
    const clean = skill.trim();
    const key = canonicalSkill(clean);
    if (!clean || !key || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

export interface MatchContext {
  userSkills: string[];
  preferredCareer?: string | null;
  preferredLocation?: string | null;
}

export function computeJobMatch(job: Job, context: MatchContext): JobMatch {
  const userSkills = uniqueSkills(context.userSkills);
  const userKeyMap = expandUserSkillKeys(userSkills);
  const { matched, missing } = matchSkills(userSkills, job.required_skills ?? []);
  const nice = matchSkills(userSkills, job.nice_to_have ?? []).matched;

  const matchedSet = new Set(matched.map(canonicalSkill));
  const hay = normalizeSkill(
    `${job.title} ${job.company?.name ?? ''} ${job.description ?? ''} ${job.employment_type ?? ''}`,
  );
  const hayPadded = ` ${hay} `;

  for (const [key, label] of userKeyMap.entries()) {
    if (!key || key.length < 2 || matchedSet.has(key)) continue;
    const hasThai = /[\u0e00-\u0e7f]/.test(key);
    const found = hasThai ? hay.includes(key) : hayPadded.includes(` ${key} `);
    if (found) {
      matchedSet.add(key);
      matched.push(label);
    }
  }

  const explicitRequired = job.required_skills?.length ?? 0;
  const requiredCount = explicitRequired > 0 ? explicitRequired : Math.max(1, Math.min(3, matched.length || 2));
  const skillRatio = Math.min(1, matched.length / requiredCount);
  const skillScore = Math.round(skillRatio * 100);

  let score = skillRatio * 65;
  const reasons: string[] = [];

  if (matched.length > 0) {
    reasons.push(`ตรงกับทักษะในโปรไฟล์ ${matched.length} รายการ`);
  }
  if (userSkills.length === 0) {
    reasons.push('ยังไม่มีข้อมูลทักษะ — เพิ่มทักษะในเรซูเม่หรือวิเคราะห์พอร์ตโฟลิโอ');
  }

  const prefCareer = (context.preferredCareer ?? '').trim();
  const prefNorm = normalizeSkill(prefCareer);
  const titleNorm = normalizeSkill(job.title);
  const careerMatches =
    Boolean(prefCareer) &&
    (job.career_en === prefCareer ||
      (prefNorm.length >= 3 && (titleNorm.includes(prefNorm) || hay.includes(prefNorm))) ||
      (userKeyMap.has('frontend') && /front[-\s]?end|react|next\.?js|web\s*developer/i.test(job.title)) ||
      (userKeyMap.has('backend') && /back[-\s]?end|node\.?js|api|developer/i.test(job.title)));

  if (careerMatches) {
    score += 22;
    reasons.push('สายอาชีพตรงกับผลวิเคราะห์ของคุณ');
  }

  const preferredLocation = (context.preferredLocation ?? '').trim();
  if (!preferredLocation || preferredLocation === 'all') {
    score += 5;
  } else if (job.work_mode === 'remote') {
    score += 12;
    reasons.push('รองรับการทำงานแบบรีโมท');
  } else if (
    normalizeSkill(job.location).includes(normalizeSkill(preferredLocation)) ||
    normalizeSkill(preferredLocation).includes(normalizeSkill(job.location))
  ) {
    score += 12;
    reasons.push(`ทำเลตรงกับที่ต้องการ (${job.location})`);
  }

  score += Math.min(8, nice.length * 2);
  score += 5;

  return {
    job,
    score: Math.max(0, Math.min(100, Math.round(score))),
    skillScore,
    matchedSkills: matched,
    missingSkills: missing,
    matchedNiceToHave: nice,
    reasons,
  };
}

export function rankJobs(jobs: Job[], context: MatchContext): JobMatch[] {
  return jobs
    .filter((job) => job.is_active !== false)
    .map((job) => computeJobMatch(job, context))
    .sort((a, b) => b.score - a.score || a.job.title.localeCompare(b.job.title));
}

export function matchTone(score: number): { label: string; className: string; bar: string } {
  if (score >= 75) {
    return { label: 'เหมาะสมมาก', className: 'text-emerald-700 bg-emerald-50 border-emerald-200', bar: 'bg-emerald-500' };
  }
  if (score >= 50) {
    return { label: 'เหมาะสม', className: 'text-blue-700 bg-blue-50 border-blue-200', bar: 'bg-blue-500' };
  }
  if (score >= 30) {
    return { label: 'พอเป็นไปได้', className: 'text-amber-700 bg-amber-50 border-amber-200', bar: 'bg-amber-500' };
  }
  return { label: 'ต้องพัฒนาอีก', className: 'text-slate-600 bg-slate-100 border-slate-200', bar: 'bg-slate-400' };
}

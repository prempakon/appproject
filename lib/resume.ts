import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type {
  ResumeAccent,
  ResumeCertificate,
  ResumeData,
  ResumeEducation,
  ResumeExperience,
  ResumeProject,
  ResumeSupportingDocument,
} from './platform.types';

export const RESUME_STORAGE_KEY = 'lru_resume_draft';

export interface ResumeAccentTheme {
  id: ResumeAccent;
  label: string;
  sheet: string;
  band: string;
  heading: string;
  headingBorder: string;
  role: string;
  chip: string;
  bullet: string;
  swatch: string;
}

// Full class strings (never interpolated) so Tailwind can see every variant.
export const RESUME_ACCENTS: Record<ResumeAccent, ResumeAccentTheme> = {
  ocean: {
    id: 'ocean',
    label: 'โอเชียนบลู',
    sheet: 'bg-[#f8fbff]',
    band: 'from-blue-600 via-sky-500 to-cyan-400',
    heading: 'text-blue-700',
    headingBorder: 'border-blue-200',
    role: 'text-blue-700',
    chip: 'border-blue-100 bg-blue-50 text-blue-700',
    bullet: 'bg-blue-500',
    swatch: 'bg-gradient-to-br from-blue-600 to-cyan-400',
  },
  emerald: {
    id: 'emerald',
    label: 'เอเมอรัลด์',
    sheet: 'bg-[#f7fdf9]',
    band: 'from-emerald-600 via-teal-500 to-lime-400',
    heading: 'text-emerald-700',
    headingBorder: 'border-emerald-200',
    role: 'text-emerald-700',
    chip: 'border-emerald-100 bg-emerald-50 text-emerald-700',
    bullet: 'bg-emerald-500',
    swatch: 'bg-gradient-to-br from-emerald-600 to-lime-400',
  },
  violet: {
    id: 'violet',
    label: 'ไวโอเลต',
    sheet: 'bg-[#fbf9ff]',
    band: 'from-violet-600 via-purple-500 to-fuchsia-400',
    heading: 'text-violet-700',
    headingBorder: 'border-violet-200',
    role: 'text-violet-700',
    chip: 'border-violet-100 bg-violet-50 text-violet-700',
    bullet: 'bg-violet-500',
    swatch: 'bg-gradient-to-br from-violet-600 to-fuchsia-400',
  },
  amber: {
    id: 'amber',
    label: 'แอมเบอร์',
    sheet: 'bg-[#fffcf5]',
    band: 'from-amber-500 via-orange-500 to-yellow-400',
    heading: 'text-amber-700',
    headingBorder: 'border-amber-200',
    role: 'text-amber-700',
    chip: 'border-amber-100 bg-amber-50 text-amber-800',
    bullet: 'bg-amber-500',
    swatch: 'bg-gradient-to-br from-amber-500 to-yellow-400',
  },
  rose: {
    id: 'rose',
    label: 'โรส',
    sheet: 'bg-[#fff9fa]',
    band: 'from-rose-600 via-pink-500 to-orange-300',
    heading: 'text-rose-700',
    headingBorder: 'border-rose-200',
    role: 'text-rose-700',
    chip: 'border-rose-100 bg-rose-50 text-rose-700',
    bullet: 'bg-rose-500',
    swatch: 'bg-gradient-to-br from-rose-600 to-orange-300',
  },
  graphite: {
    id: 'graphite',
    label: 'แกรไฟต์',
    sheet: 'bg-[#f9fafb]',
    band: 'from-slate-800 via-slate-700 to-slate-500',
    heading: 'text-slate-800',
    headingBorder: 'border-slate-300',
    role: 'text-slate-700',
    chip: 'border-slate-200 bg-slate-100 text-slate-700',
    bullet: 'bg-slate-600',
    swatch: 'bg-gradient-to-br from-slate-800 to-slate-500',
  },
};

export const RESUME_ACCENT_OPTIONS = Object.values(RESUME_ACCENTS);

export function normalizeAccent(value: unknown): ResumeAccent {
  return typeof value === 'string' && value in RESUME_ACCENTS
    ? (value as ResumeAccent)
    : 'ocean';
}

export function formatCertificate(item: ResumeCertificate): string {
  const name = item.name.trim();
  const issuer = item.issuer.trim();
  const date = item.date.trim();
  return [name, issuer, date ? `(${date})` : ''].filter(Boolean).join(' · ');
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function emptyResume(overrides: Partial<ResumeData> = {}): ResumeData {
  return {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    github: '',
    summary: '',
    skills: [],
    experiences: [],
    education: [],
    projects: [],
    certifications: [],
    accent: 'ocean',
    certificateItems: [],
    documents: [],
    documentSharing: { certificates: false, projects: false, militaryExemption: false },
    ...overrides,
  };
}

function text(value: unknown, max = 400): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function normalizeExperiences(value: unknown): ResumeExperience[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .slice(0, 8)
    .map((item) => ({
      id: text(item.id, 80) || newId(),
      role: text(item.role, 120),
      company: text(item.company, 120),
      start: text(item.start, 40),
      end: text(item.end, 40),
      details: text(item.details, 1200),
    }));
}

function normalizeEducation(value: unknown): ResumeEducation[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .slice(0, 6)
    .map((item) => ({
      id: text(item.id, 80) || newId(),
      degree: text(item.degree, 160),
      institution: text(item.institution, 160),
      year: text(item.year, 40),
      gpa: text(item.gpa, 20),
    }));
}

function normalizeProjects(value: unknown): ResumeProject[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .slice(0, 8)
    .map((item) => ({
      id: text(item.id, 80) || newId(),
      name: text(item.name, 160),
      detail: text(item.detail, 1200),
      link: text(item.link, 300),
    }));
}

function normalizeCertificateItems(value: unknown, legacy: unknown): ResumeCertificate[] {
  if (Array.isArray(value) && value.length > 0) {
    return value
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .slice(0, 20)
      .map((item) => ({
        id: text(item.id, 80) || newId(),
        name: text(item.name ?? item.title, 200),
        issuer: text(item.issuer, 200),
        date: text(item.date, 60),
        documented: item.documented === true,
      }))
      .filter((item) => item.name.length > 0);
  }
  const legacyList = Array.isArray(legacy)
    ? legacy.filter((s): s is string => typeof s === 'string').map((s) => s.trim()).filter(Boolean)
    : [];
  return legacyList.slice(0, 20).map((name) => ({
    id: newId(),
    name,
    issuer: '',
    date: '',
    documented: false,
  }));
}

function normalizeDocuments(value: unknown): ResumeSupportingDocument[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      id: text(item.id, 80) || newId(),
      title: text(item.title, 200),
      url: text(item.url, 800),
      category: text(item.category, 80),
      fileType: text(item.fileType, 80),
    }))
    .filter((item) => item.title.length > 0 && /^https?:\/\//i.test(item.url))
    .slice(0, 8);
}

export function normalizeResume(value: unknown): ResumeData {
  const data = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const rawCertifications = Array.isArray(data.certifications)
    ? data.certifications.filter((s): s is string => typeof s === 'string').map((s) => s.trim()).filter(Boolean).slice(0, 20)
    : [];
  const certificateItems = normalizeCertificateItems(data.certificateItems, data.certifications);
  const sharingRaw = (typeof data.documentSharing === 'object' && data.documentSharing !== null
    ? data.documentSharing
    : {}) as Record<string, unknown>;
  return emptyResume({
    fullName: text(data.fullName, 120),
    headline: text(data.headline, 160),
    email: text(data.email, 160),
    phone: text(data.phone, 60),
    location: text(data.location, 120),
    website: text(data.website, 300),
    github: text(data.github, 300),
    summary: text(data.summary, 1600),
    skills: Array.isArray(data.skills)
      ? data.skills.filter((s): s is string => typeof s === 'string').map((s) => s.trim()).filter(Boolean).slice(0, 40)
      : [],
    experiences: normalizeExperiences(data.experiences),
    education: normalizeEducation(data.education),
    projects: normalizeProjects(data.projects),
    // Keep both shapes in sync: structured items drive the editor, the flat
    // string list keeps previews, analytics and older saved resumes working.
    certifications: rawCertifications.length > 0
      ? rawCertifications
      : certificateItems.map(formatCertificate).filter(Boolean),
    accent: normalizeAccent(data.accent),
    certificateItems,
    documents: normalizeDocuments(data.documents),
    documentSharing: {
      certificates: sharingRaw.certificates === true,
      projects: sharingRaw.projects === true,
      militaryExemption: sharingRaw.militaryExemption === true,
    },
  });
}

const PRIVATE_DOCUMENT_RE = /กยศ|student\s*loan|บัตรประชาชน|citizen\s*id|\bid\s*card\b|ใบขับขี่|passport|หนังสือเดินทาง/i;
const MILITARY_DOCUMENT_RE = /ทหาร|เกณฑ์|military|exempt|ยกเว้น/i;
const CERTIFICATE_DOCUMENT_RE = /เกียรติบัตร|ใบรับรอง|certificate|certification|รางวัล|award/i;
const PROJECT_DOCUMENT_RE = /ผลงาน|โปรเจกต์|project|portfolio|โครงงาน|ชิ้นงาน/i;

/** Private documents are never exposed on the public QR resume. */
export function isPrivateSupportingDocument(doc: ResumeSupportingDocument): boolean {
  return PRIVATE_DOCUMENT_RE.test(`${doc.category} ${doc.title}`);
}

/**
 * Build the public version of a resume: only owner-approved supporting
 * documents are embedded, and private categories (กยศ./ID card) are removed
 * even if the owner accidentally toggled a group on.
 */
export function publicResumeData(resume: ResumeData): ResumeData {
  const sharing = resume.documentSharing ?? {
    certificates: false,
    projects: false,
    militaryExemption: false,
  };
  const documents = (resume.documents ?? []).filter((doc) => {
    if (isPrivateSupportingDocument(doc)) return false;
    const hay = `${doc.category} ${doc.title}`;
    if (MILITARY_DOCUMENT_RE.test(hay)) return sharing.militaryExemption;
    if (CERTIFICATE_DOCUMENT_RE.test(hay)) return sharing.certificates;
    if (PROJECT_DOCUMENT_RE.test(hay)) return sharing.projects;
    return false;
  });
  return { ...resume, documents: documents.slice(0, 6) };
}

export function loadResumeDraft(): ResumeData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(RESUME_STORAGE_KEY);
    return raw ? normalizeResume(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveResumeDraft(data: ResumeData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Draft is a convenience; ignore quota errors.
  }
}

export function encodeResumePayload(data: ResumeData): string {
  return compressToEncodedURIComponent(JSON.stringify(normalizeResume(data)));
}

export function decodeResumePayload(payload: string): ResumeData | null {
  try {
    const json = decompressFromEncodedURIComponent(payload);
    if (!json) return null;
    return normalizeResume(JSON.parse(json));
  } catch {
    return null;
  }
}

export function makeResumeSlug(): string {
  return `cv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export interface SavedResume {
  id: string;
  user_id: string;
  slug: string;
  data: ResumeData;
  is_public: boolean;
  created_at?: string;
  updated_at?: string;
}

export async function savePublicResume(
  userId: string,
  data: ResumeData,
  slug: string,
  isPublic = true,
): Promise<SavedResume> {
  const { supabase } = await import('./supabaseClient');
  const { data: row, error } = await supabase
    .from('resumes')
    .upsert(
      {
        user_id: userId,
        slug,
        data: normalizeResume(data),
        is_public: isPublic,
      },
      { onConflict: 'slug' },
    )
    .select('id,user_id,slug,data,is_public,created_at,updated_at')
    .single();
  if (error) throw error;
  return { ...row, data: normalizeResume(row.data) } as SavedResume;
}

export async function loadMySavedResume(userId: string): Promise<SavedResume | null> {
  try {
    const { supabase } = await import('./supabaseClient');
    const { data, error } = await supabase
      .from('resumes')
      .select('id,user_id,slug,data,is_public,created_at,updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return { ...data, data: normalizeResume(data.data) } as SavedResume;
  } catch {
    return null;
  }
}

export async function setMyResumeVisibility(
  userId: string,
  slug: string,
  isPublic: boolean,
): Promise<void> {
  const { supabase } = await import('./supabaseClient');
  const { error } = await supabase
    .from('resumes')
    .update({ is_public: isPublic })
    .eq('user_id', userId)
    .eq('slug', slug);
  if (error) throw error;
}

export async function loadPublicResume(slug: string): Promise<ResumeData | null> {
  try {
    const { supabase } = await import('./supabaseClient');
    const { data, error } = await supabase
      .from('resumes')
      .select('data,is_public')
      .eq('slug', slug)
      .eq('is_public', true)
      .maybeSingle();
    if (error) throw error;
    return data ? normalizeResume(data.data) : null;
  } catch {
    return null;
  }
}

export async function loadResumeById(id: string): Promise<ResumeData | null> {
  try {
    const { supabase } = await import('./supabaseClient');
    const { data, error } = await supabase
      .from('resumes')
      .select('data,is_public,user_id')
      .eq('id', id)
      .eq('is_public', true)
      .maybeSingle();
    if (error) throw error;
    return data ? normalizeResume(data.data) : null;
  } catch {
    return null;
  }
}

export function resumeSharePath(data: ResumeData, slug?: string | null, id?: string | null): string {
  if (id) return `/resume/${encodeURIComponent(id)}`;
  if (slug) return `/resume/view?slug=${encodeURIComponent(slug)}`;
  return `/resume/view?d=${encodeURIComponent(encodeResumePayload(data))}`;
}

export function resumeSkillList(data: ResumeData | null): string[] {
  return data?.skills?.filter(Boolean) ?? [];
}

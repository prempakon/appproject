import { supabase } from './supabaseClient';
import {
  PORTFOLIO_BUCKET,
  inferPortfolioCategory,
  storagePathFromPortfolioUrl,
  type PortfolioCategory,
} from './portfolio';
import type { AdvisorDirectoryItem } from './academic';
import type { Profile, UserRole, UserStatus } from './database.types';

export interface StudentPortfolioFile {
  id: string;
  title: string;
  file_url: string;
  file_type: string;
  category: string;
  is_public: boolean;
  created_at: string;
}

export interface StudentAnalysisHistoryItem {
  portfolioTitle: string;
  analyzedAt: string;
  analyzedLabel: string;
  skills: string[];
  career: string | null;
  accuracy: number;
  technical: number;
  soft: number;
  management: number;
  recommendations: { title: string; detail: string }[];
  warnings: string[];
  rawInput: string | null;
}

export interface StudentOverviewRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  institution: string | null;
  faculty: string | null;
  major: string | null;
  advisorId: string | null;
  advisorName: string | null;
  userStatus: UserStatus | null;
  role: UserRole;
  latestUpload: string;
  career: string;
  careerTh: string;
  files: number;
  skills: string[];
  status: 'analyzed' | 'pending';
  realFiles: StudentPortfolioFile[];
  latestAnalysis: {
    accuracy: number;
    technical: number;
    soft: number;
    management: number;
    recommendations: { title: string; detail: string }[];
    warnings: string[];
    analyzed_at: string;
    recommended_role: string | null;
  } | null;
  history: StudentAnalysisHistoryItem[];
}

/** Add an external portfolio URL into `public.portfolios` (no duplicate table). */
export async function addExternalPortfolioLink(
  userId: string,
  input: { title: string; url: string; category: PortfolioCategory; isPublic?: boolean },
) {
  const cleanTitle = input.title.trim();
  const cleanUrl = input.url.trim();
  if (!cleanTitle) throw new Error('กรุณากรอกชื่อผลงาน');
  if (!/^https?:\/\/.+/i.test(cleanUrl)) {
    throw new Error('ลิงก์ผลงานต้องขึ้นต้นด้วย http:// หรือ https://');
  }
  const fullPayload = {
    user_id: userId,
    title: cleanTitle,
    file_url: cleanUrl,
    file_type: 'LINK',
    file_size: null,
    category: input.category,
    is_public: input.isPublic ?? true,
  };
  const first = await supabase.from('portfolios').insert(fullPayload).select().single();
  if (!first.error) return first.data;

  const minimal = await supabase
    .from('portfolios')
    .insert({
      user_id: userId,
      title: cleanTitle,
      file_url: cleanUrl,
      file_type: 'LINK',
      file_size: null,
    })
    .select()
    .single();
  if (minimal.error) throw minimal.error;
  return minimal.data;
}

/** Update portfolio item metadata (student owner or admin). */
export async function updatePortfolioMetadata(
  portfolioId: string,
  patch: { title: string; category?: PortfolioCategory; isPublic?: boolean },
): Promise<void> {
  const cleanTitle = patch.title.trim();
  if (!cleanTitle) throw new Error('กรุณากรอกชื่อผลงาน');
  const full: Record<string, unknown> = { title: cleanTitle };
  if (patch.category) full.category = patch.category;
  if (typeof patch.isPublic === 'boolean') full.is_public = patch.isPublic;

  const first = await supabase.from('portfolios').update(full).eq('id', portfolioId);
  if (!first.error) return;

  const fallback = await supabase.from('portfolios').update({ title: cleanTitle }).eq('id', portfolioId);
  if (fallback.error) throw fallback.error;
}

/** Delete any portfolio item (handles both uploaded Storage files and external LINK rows). */
export async function deletePortfolioItemAny(portfolioId: string, fileUrl: string): Promise<void> {
  const storagePath = storagePathFromPortfolioUrl(fileUrl);
  if (storagePath) {
    await supabase.storage.from(PORTFOLIO_BUCKET).remove([storagePath]).catch(() => null);
  }
  const { error } = await supabase.from('portfolios').delete().eq('id', portfolioId);
  if (error) throw error;
}

/** Map raw profiles + portfolios + analyses into unified StudentOverviewRow[] (shared by Admin & Advisor). */
export function buildStudentOverviewRows(params: {
  profiles: Profile[];
  portfolios: {
    id: string;
    user_id: string;
    title: string;
    file_url: string;
    file_type: string;
    category?: string | null;
    is_public?: boolean;
    created_at: string;
  }[];
  analyses: {
    portfolio_id: string;
    user_id: string;
    skills: string[];
    career: string | null;
    career_en?: string | null;
    accuracy: number;
    technical: number;
    soft: number;
    management: number;
    recommendations: { title: string; detail: string }[];
    warnings?: string[];
    raw_input?: string | null;
    analyzed_at: string;
    recommended_role?: string | null;
  }[];
  advisors?: AdvisorDirectoryItem[];
  includeAdvisorsInRows?: boolean;
}): StudentOverviewRow[] {
  const advisorMap = new Map<string, string>();
  for (const adv of params.advisors ?? []) advisorMap.set(adv.id, adv.name);
  for (const p of params.profiles) {
    if (p.role === 'advisor') advisorMap.set(p.id, p.name);
  }

  return params.profiles
    .filter((p) => p.role !== 'admin' && (params.includeAdvisorsInRows ? true : p.role !== 'advisor'))
    .map((p) => {
      const files = params.portfolios.filter((f) => f.user_id === p.id);
      const userAnalyses = params.analyses.filter((a) => a.user_id === p.id);
      const latest = userAnalyses[0] ?? null;
      const titleOf = (pid: string) => params.portfolios.find((f) => f.id === pid)?.title ?? 'ไม่ทราบชื่อไฟล์';

      return {
        id: `DB-${p.id.slice(0, 8).toUpperCase()}`,
        userId: p.id,
        name: p.name,
        email: p.email,
        institution: p.institution ?? null,
        faculty: p.faculty ?? null,
        major: p.major ?? null,
        advisorId: p.advisor_id ?? null,
        advisorName: p.advisor_id ? advisorMap.get(p.advisor_id) ?? null : null,
        userStatus: p.user_status ?? null,
        role: p.role,
        latestUpload: files.length > 0 ? new Date(files[0].created_at).toLocaleDateString('th-TH') : '-',
        career: latest?.career_en ?? '-',
        careerTh: latest?.career ?? '-',
        files: files.length,
        skills: latest?.skills ?? [],
        status: latest ? 'analyzed' : 'pending',
        latestAnalysis: latest
          ? {
              accuracy: latest.accuracy ?? 0,
              technical: latest.technical ?? 0,
              soft: latest.soft ?? 0,
              management: latest.management ?? 0,
              recommendations: latest.recommendations ?? [],
              warnings: latest.warnings ?? [],
              analyzed_at: latest.analyzed_at,
              recommended_role: latest.recommended_role ?? null,
            }
          : null,
        realFiles: files.map((f) => ({
          id: f.id,
          title: f.title,
          file_url: f.file_url,
          file_type: f.file_type,
          category: f.category || inferPortfolioCategory(f.title, f.file_type),
          is_public: f.is_public !== false,
          created_at: f.created_at,
        })),
        history: userAnalyses.map((a) => ({
          portfolioTitle: titleOf(a.portfolio_id),
          analyzedAt: new Date(a.analyzed_at).toLocaleString('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          analyzedLabel: new Date(a.analyzed_at).toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
          skills: a.skills ?? [],
          career: a.career ?? null,
          accuracy: a.accuracy ?? 0,
          technical: a.technical ?? 0,
          soft: a.soft ?? 0,
          management: a.management ?? 0,
          recommendations: a.recommendations ?? [],
          warnings: a.warnings ?? [],
          rawInput: a.raw_input ?? null,
        })),
      };
    });
}

/** Advisor query: fetch students assigned to `advisorId`. */
export async function listAdvisorDashboardData(advisorId: string): Promise<{
  advisees: StudentOverviewRow[];
  analyzedIds: string[];
}> {
  const { data: profiles, error: pErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('advisor_id', advisorId)
    .order('created_at', { ascending: false });
  if (pErr) throw pErr;

  const studentProfiles = (profiles ?? []) as Profile[];
  const ids = studentProfiles.map((p) => p.id);
  if (ids.length === 0) {
    return { advisees: [], analyzedIds: [] };
  }

  const [{ data: portfolios, error: pfErr }, { data: analyses, error: anErr }] = await Promise.all([
    supabase.from('portfolios').select('*').in('user_id', ids).order('created_at', { ascending: false }),
    supabase.from('analysis_results').select('*').in('user_id', ids).order('analyzed_at', { ascending: false }),
  ]);
  if (pfErr) throw pfErr;
  if (anErr) throw anErr;

  const analysisRows = (analyses ?? []) as {
    portfolio_id: string;
    user_id: string;
    skills: string[];
    career: string | null;
    career_en?: string | null;
    accuracy: number;
    technical: number;
    soft: number;
    management: number;
    recommendations: { title: string; detail: string }[];
    warnings?: string[];
    raw_input?: string | null;
    analyzed_at: string;
    recommended_role?: string | null;
  }[];

  return {
    advisees: buildStudentOverviewRows({
      profiles: studentProfiles,
      portfolios: (portfolios ?? []) as {
        id: string;
        user_id: string;
        title: string;
        file_url: string;
        file_type: string;
        category?: string | null;
        is_public?: boolean;
        created_at: string;
      }[],
      analyses: analysisRows,
    }),
    analyzedIds: analysisRows.map((a) => a.portfolio_id),
  };
}

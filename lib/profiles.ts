import { supabase } from './supabaseClient';
import type { Profile, UserRole, UserStatus } from './database.types';
import { SCITECH_MAJORS } from './internshipMatching';

export const PLACEHOLDER_PROFILE_NAMES = new Set([
  '-',
  'ผู้ใช้ใหม่',
  'นักศึกษาคณะวิทยาศาสตร์และเทคโนโลยี',
]);

export function isStudentProfileComplete(
  profile: Pick<Profile, 'name' | 'major'> | null | undefined,
): boolean {
  if (!profile) return false;
  const name = (profile.name ?? '').trim();
  if (!name || PLACEHOLDER_PROFILE_NAMES.has(name)) return false;
  const major = (profile.major ?? '').trim();
  if (!major || !(SCITECH_MAJORS as readonly string[]).includes(major)) return false;
  return true;
}

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return data as Profile;
}

export async function upsertMyProfile(userId: string, patch: Partial<Profile> & { email: string }) {
  const fullPayload = { id: userId, ...patch };
  const first = await supabase
    .from('profiles')
    .upsert(fullPayload, { onConflict: 'id' })
    .select()
    .single();
  if (!first.error) return first.data as Profile;

  // Graceful fallback when `faculty` / `advisor_id` columns have not been migrated yet.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { faculty: _f, advisor_id: _a, ...legacyPayload } = fullPayload;
  const fallback = await supabase
    .from('profiles')
    .upsert(legacyPayload, { onConflict: 'id' })
    .select()
    .single();
  if (fallback.error) throw fallback.error;
  return fallback.data as Profile;
}

// แอดมิน: ดึงโปรไฟล์ทั้งหมดพร้อมไฟล์พอร์ต
export async function listProfilesForAdmin() {
  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  const { data: portfolios, error: pfErr } = await supabase
    .from('portfolios')
    .select('*')
    .order('created_at', { ascending: false });
  if (pfErr) throw pfErr;
  // select('*') — optional columns (career_en, radar_scores, recommended_role…)
  // vary per environment; missing names must never break the query.
  const { data: analyses, error: anErr } = await supabase
    .from('analysis_results')
    .select('*')
    .order('analyzed_at', { ascending: false });
  if (anErr) throw anErr;
  return {
    profiles: (profiles ?? []) as Profile[],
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
    analyses: (analyses ?? []) as unknown as {
      portfolio_id: string;
      user_id: string;
      skills: string[];
      career: string | null;
      career_en: string | null;
      accuracy: number;
      technical: number;
      soft: number;
      management: number;
      recommendations: { title: string; detail: string }[];
      warnings: string[];
      raw_input: string | null;
      analyzed_at: string;
      recommended_role?: string | null;
    }[],
  };
}

export async function deleteProfileForAdmin(userId: string) {
  const { error } = await supabase.from('profiles').delete().eq('id', userId);
  if (error) throw error;
}

export async function adminUpdateProfile(userId: string, patch: {
  name: string;
  institution: string | null;
  faculty?: string | null;
  major: string | null;
  advisor_id?: string | null;
  user_status: UserStatus | null;
  role: UserRole;
}) {
  const first = await supabase.from('profiles').update(patch).eq('id', userId);
  if (!first.error) return;

  // Graceful fallback if optional columns (faculty / advisor_id) have not been migrated yet.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { faculty: _f, advisor_id: _a, ...legacyPatch } = patch;
  const fallback = await supabase.from('profiles').update(legacyPatch).eq('id', userId);
  if (fallback.error) throw fallback.error;
}

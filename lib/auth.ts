import { supabase } from './supabaseClient';
import type { Profile } from './database.types';

// สมัครสมาชิกจริง + สร้างโปรไฟล์คู่กัน (role เริ่มต้นเป็น student เสมอ — การตั้ง admin ทำผ่าน DB/แอดมินเท่านั้น)
export async function signUpReal(email: string, password: string, profile: {
  name: string;
  institution: string | null;
  major: string | null;
  user_status?: string | null;
  avatar_url?: string | null;
}) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  const user = data.user;
  if (user) {
    const { error: pErr } = await supabase.from('profiles').upsert({
      id: user.id,
      email,
      name: profile.name,
      institution: profile.institution,
      major: profile.major,
      user_status: profile.user_status ?? null,
      avatar_url: profile.avatar_url ?? null,
      role: 'student',
    }, { onConflict: 'id' });
    if (pErr) throw pErr;
  }
  return data;
}

export async function signInReal(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOutReal() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSessionUser() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export function signInWithGoogleReal() {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
}

/**
 * Verifies the current Supabase Auth session with the server and checks
 * `profiles.role === 'admin'` in the database (never trusts localStorage).
 */
export async function requireAdminSession(): Promise<{ userId: string; profile: Profile } | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single();
  if (pErr || !profile || profile.role !== 'admin') return null;

  return { userId: data.user.id, profile: profile as Profile };
}

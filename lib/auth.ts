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

export async function requestPasswordReset(email: string) {
  const clean = email.trim().toLowerCase();
  if (!clean) throw new Error('กรุณากรอกอีเมลของคุณ');
  const { error } = await supabase.auth.resetPasswordForEmail(clean, {
    redirectTo: `${window.location.origin}/login?mode=reset`,
  });
  if (error) throw error;
}

/**
 * Finalizes any incoming recovery credentials in the URL (`?code=` PKCE or
 * `?token_hash=&type=recovery` email link, or `#access_token` implicit hash)
 * so `updatePasswordReal` has an authenticated Supabase session against `auth.users`.
 */
export async function verifyRecoveryFromUrl(params: {
  code?: string | null;
  tokenHash?: string | null;
  type?: string | null;
}): Promise<boolean> {
  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) throw error;
    return true;
  }
  if (params.tokenHash && (params.type === 'recovery' || !params.type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: params.tokenHash,
      type: 'recovery',
    });
    if (error) throw error;
    return true;
  }
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session?.user);
}

export async function updatePasswordReal(newPassword: string) {
  if (newPassword.length < 8) {
    throw new Error('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
  }
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    throw new Error('ไม่พบเซสชันสำหรับตั้งรหัสผ่านใหม่ กรุณากดลิงก์จากอีเมลใหม่อีกครั้ง');
  }
  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  if (data.user) {
    await supabase
      .from('profiles')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', data.user.id)
      .then(() => null, () => null);
  }
  return data;
}

export function subscribePasswordRecovery(onRecovery: () => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      onRecovery();
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

/**
 * Client-side helper: asks the server whether an email is in the
 * ADMIN_EMAILS env allowlist. Used for post-login routing decisions only —
 * enforcement still happens in AdminGate / requireAdminSession / RLS.
 */
export async function isEnvAdminEmail(email: string): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json()) as { isAdmin?: boolean };
    return data.isAdmin === true;
  } catch {
    return false;
  }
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
  if (pErr || !profile) return null;
  // DB role wins; ADMIN_EMAILS env allowlist is the fallback so env-listed
  // admins get in without needing profiles.role = 'admin'.
  if (profile.role !== 'admin' && !(await isEnvAdminEmail(data.user.email ?? ''))) {
    return null;
  }

  return { userId: data.user.id, profile: profile as Profile };
}

/**
 * Verifies the current Supabase Auth session with the server and checks
 * `profiles.role === 'advisor'` (or `'admin'`) in the database.
 */
export async function requireAdvisorSession(): Promise<{ userId: string; profile: Profile } | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single();
  if (pErr || !profile) return null;
  if (profile.role !== 'advisor' && profile.role !== 'admin') {
    return null;
  }

  return { userId: data.user.id, profile: profile as Profile };
}

/**
 * Resolves the signed-in user's effective role ('admin' | 'advisor' | 'student' | null).
 */
export async function getCurrentRole(): Promise<'admin' | 'advisor' | 'student' | null> {
  const user = await getSessionUser();
  if (!user) return null;
  if (await isEnvAdminEmail(user.email ?? '')) return 'admin';
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();
  if (profile?.role === 'admin') return 'admin';
  if (profile?.role === 'advisor') return 'advisor';
  return 'student';
}

/**
 * Checks whether the current browser session belongs to an admin
 * (via profiles.role === 'admin' or ADMIN_EMAILS allowlist).
 */
export async function isCurrentAdmin(): Promise<boolean> {
  return (await getCurrentRole()) === 'admin';
}

'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  isEnvAdminEmail,
  requestPasswordReset,
  signInReal,
  signInWithGoogleReal,
  subscribePasswordRecovery,
  updatePasswordReal,
  verifyRecoveryFromUrl,
} from '@/lib/auth';
import { getMyProfile } from '@/lib/profiles';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';

type AuthMode = 'signin' | 'forgot' | 'reset';

const FEATURE_NAMES: Record<string, string> = {
  '/analytics': 'วิเคราะห์อาชีพ',
  '/main': 'วิเคราะห์พอร์ตโฟลิโอ',
  '/resume': 'สร้างเรซูเม่พร้อม QR Code',
  '/gallery': 'คลังผลงาน',
  '/profile': 'โปรไฟล์ของฉัน',
};

const INPUT_CLS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-11 text-sm font-medium text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10';

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';
  const featureName = FEATURE_NAMES[redirectPath] || 'ฟีเจอร์นี้';

  const isUrlReset =
    searchParams.get('mode') === 'reset' || searchParams.get('type') === 'recovery';
  const [manualMode, setManualMode] = useState<AuthMode | null>(null);
  const mode: AuthMode = manualMode ?? (isUrlReset ? 'reset' : 'signin');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isUrlReset && redirectPath === '/') {
      localStorage.removeItem('userRole');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userProfile');
    }
  }, [isUrlReset, redirectPath]);

  useEffect(() => {
    const code = searchParams.get('code');
    const tokenHash = searchParams.get('token_hash');
    const type = searchParams.get('type');
    if (isUrlReset && (code || tokenHash)) {
      verifyRecoveryFromUrl({ code, tokenHash, type }).catch((err: unknown) => {
        setAuthError(err instanceof Error ? err.message : 'ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุ');
      });
    }
    return subscribePasswordRecovery(() => {
      setAuthError('');
      setInfoMessage('ยืนยันลิงก์กู้คืนรหัสผ่านแล้ว กรุณาตั้งรหัสผ่านใหม่ด้านล่าง');
      setManualMode('reset');
    });
  }, [isUrlReset, searchParams]);

  const switchMode = (next: AuthMode) => {
    setAuthError('');
    setInfoMessage('');
    setManualMode(next);
  };

  const routeSignedInUser = async (userId: string, rawEmail: string) => {
    const cleanEmail = rawEmail.toLowerCase();
    try {
      const profile = await getMyProfile(userId);
      const role: 'admin' | 'advisor' | 'student' =
        profile?.role === 'admin' || (await isEnvAdminEmail(cleanEmail))
          ? 'admin'
          : profile?.role === 'advisor'
            ? 'advisor'
            : 'student';

      localStorage.setItem('userRole', role);
      localStorage.setItem('userEmail', cleanEmail);
      localStorage.setItem(
        'userProfile',
        JSON.stringify({
          name: profile?.name || cleanEmail.split('@')[0] || 'ผู้ใช้ใหม่',
          avatar: profile?.avatar_url || '',
          email: cleanEmail,
        }),
      );

      if (role === 'admin') router.push('/admin');
      else if (role === 'advisor') router.push('/advisor');
      else router.push(redirectPath || '/');
    } catch {
      localStorage.setItem('userRole', 'student');
      localStorage.setItem('userEmail', cleanEmail);
      localStorage.removeItem('userProfile');
      router.push(redirectPath || '/');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setInfoMessage('');
    setBusy(true);
    try {
      const { user } = await signInReal(email.trim(), password);
      if (user) await routeSignedInUser(user.id, user.email ?? email);
    } catch (err: unknown) {
      setAuthError(err instanceof Error && err.message ? err.message : 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setInfoMessage('');
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setInfoMessage(
        'ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยังอีเมลของคุณแล้ว กรุณาตรวจสอบกล่องจดหมายและโฟลเดอร์จดหมายขยะ (Spam)',
      );
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'ส่งอีเมลกู้คืนรหัสผ่านไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setInfoMessage('');
    if (newPassword.length < 8) {
      setAuthError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setAuthError('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setBusy(true);
    try {
      const { user } = await updatePasswordReal(newPassword);
      setInfoMessage('ตั้งรหัสผ่านใหม่สำเร็จแล้ว กำลังพาเข้าสู่ระบบ...');
      if (user) await routeSignedInUser(user.id, user.email ?? email);
      else switchMode('signin');
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'เปลี่ยนรหัสผ่านไม่สำเร็จ ลิงก์อาจหมดอายุ กรุณาขอลิงก์ใหม่อีกครั้ง',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleReal = async () => {
    setAuthError('');
    try {
      const { error } = await signInWithGoogleReal();
      if (error) throw error;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ');
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-mesh p-4 sm:p-6">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl shadow-rose-950/10 lg:grid-cols-12">
        {/* Left showcase panel */}
        <div className="relative flex flex-col justify-between gap-6 overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 p-8 text-left text-white lg:col-span-5">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-blue-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl" />

          <div className="relative">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100">
              AI Career &amp; Portfolio
            </div>
            <h1 className="mt-4 text-2xl font-black leading-snug tracking-tight text-balance">
              เปลี่ยนผลงานจริง ให้เป็นโอกาสทางอาชีพ
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-blue-100/85">
              ระบบวิเคราะห์ศักยภาพ 6 มิติด้วย AI พร้อมสร้างเรซูเม่ QR Code และจับคู่ตำแหน่งงานที่ตรงกับทักษะของคุณ
            </p>
          </div>

          <div className="relative space-y-3.5">
            {[
              ['1', 'เข้าสู่ระบบหรือสมัครสมาชิกฟรี', 'เปิดใช้งานพื้นที่เก็บพอร์ตและข้อมูลส่วนตัว'],
              ['2', 'อัปโหลดผลงานหรือลิงก์โปรเจกต์', 'ให้ AI ประเมินทักษะ 6 มิติจากหลักฐานจริง'],
              ['3', 'รับเรซูเม่ QR Code และจับคู่งาน', 'แชร์แฟ้มสะสมผลงานและดูตำแหน่งงานที่เหมาะสม'],
            ].map(([num, title, desc]) => (
              <div key={num} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-extrabold text-white">
                  {num}
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-blue-100/80">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="relative rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs text-blue-100 backdrop-blur-sm">
            รองรับทุกสายอาชีพ • ปลอดภัยตามมาตรฐาน PDPA
          </div>
        </div>

        {/* Right auth card */}
        <div className="flex flex-col justify-center bg-white p-7 sm:p-9 lg:col-span-7 lg:p-12">
          <div className="mb-6">
            <h2 className="text-2xl font-black tracking-tight text-slate-900">
              {mode === 'signin' ? 'ยินดีต้อนรับกลับ' : mode === 'forgot' ? 'ลืมรหัสผ่าน?' : 'ตั้งรหัสผ่านใหม่'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'signin'
                ? 'เข้าสู่ระบบเพื่อดำเนินการต่อกับพอร์ตโฟลิโออาชีพของคุณ'
                : mode === 'forgot'
                  ? 'กรอกอีเมลที่ใช้สมัคร ระบบจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้ทางอีเมล'
                  : 'กำหนดรหัสผ่านใหม่สำหรับบัญชีของคุณ (อย่างน้อย 8 ตัวอักษร)'}
            </p>
          </div>

          {mode === 'signin' && redirectPath && redirectPath !== '/' && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="text-sm font-bold text-amber-800">กรุณาเข้าสู่ระบบก่อนใช้งานฟีเจอร์นี้</p>
                <p className="text-xs text-amber-700">ฟีเจอร์: {featureName}</p>
              </div>
            </div>
          )}

          {infoMessage && (
            <p className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold leading-relaxed text-emerald-800">
              {infoMessage}
            </p>
          )}
          {authError && (
            <p className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
              ⚠ {authError}
            </p>
          )}

          {mode === 'signin' && (
            <>
              <form className="space-y-4" onSubmit={handleLogin}>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-extrabold text-slate-700">อีเมลของคุณ</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input type="email" id="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={INPUT_CLS} required />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="password" className="text-xs font-extrabold text-slate-700">รหัสผ่าน</label>
                    <button type="button" onClick={() => switchMode('forgot')} className="text-xs font-extrabold text-blue-600 hover:underline">
                      ลืมรหัสผ่าน?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className={INPUT_CLS}
                      required
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="สลับแสดงรหัสผ่าน" className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-700">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={busy} className="w-full rounded-full bg-[#141418] py-3.5 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#27272F] active:scale-[0.99] disabled:opacity-60">
                  {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
                </button>
              </form>

              <button type="button" onClick={handleGoogleReal} className="mt-3 flex w-full items-center justify-center gap-3 rounded-full border border-slate-200 bg-white py-3.5 text-sm font-bold text-slate-700 shadow-xs transition-all hover:bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%234285F4' d='M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z'/%3E%3Cpath fill='%2334A853' d='M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z'/%3E%3Cpath fill='%23FBBC05' d='M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z'/%3E%3Cpath fill='%23EA4335' d='M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z'/%3E%3C/svg%3E"
                  alt="Google"
                  width={18}
                  height={18}
                  className="h-[18px] w-[18px] shrink-0"
                />
                เข้าสู่ระบบด้วย Google
              </button>

              <p className="mt-6 text-center text-sm text-slate-500">
                ยังไม่มีบัญชีผู้ใช้นะ?{' '}
                <a href="/setup" className="font-extrabold text-blue-600 hover:underline">สมัครสมาชิกฟรี →</a>
              </p>
            </>
          )}

          {mode === 'forgot' && (
            <form className="space-y-4" onSubmit={handleForgotSubmit}>
              <div>
                <label htmlFor="reset-email" className="mb-1.5 block text-xs font-extrabold text-slate-700">อีเมลที่ใช้สมัครสมาชิก</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input type="email" id="reset-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={INPUT_CLS} required />
                </div>
              </div>
              <button type="submit" disabled={busy} className="w-full rounded-full bg-[#141418] py-3.5 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#27272F] disabled:opacity-60">
                {busy ? 'กำลังส่งลิงก์กู้คืนรหัสผ่าน...' : 'ส่งลิงก์ตั้งรหัสผ่านใหม่ทางอีเมล'}
              </button>
              <button type="button" onClick={() => switchMode('signin')} className="w-full rounded-full border border-slate-200 bg-white py-3 text-xs font-extrabold text-slate-600 hover:bg-slate-50">
                ← กลับไปหน้าเข้าสู่ระบบ
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form className="space-y-4" onSubmit={handleResetSubmit}>
              <div>
                <label htmlFor="new-password" className="mb-1.5 block text-xs font-extrabold text-slate-700">รหัสผ่านใหม่</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input type={showPassword ? 'text' : 'password'} id="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="อย่างน้อย 8 ตัวอักษร" minLength={8} className={INPUT_CLS} required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-700">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirm-new-password" className="mb-1.5 block text-xs font-extrabold text-slate-700">ยืนยันรหัสผ่านใหม่</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input type={showPassword ? 'text' : 'password'} id="confirm-new-password" value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} placeholder="กรอกรหัสผ่านใหม่อีกครั้ง" minLength={8} className={INPUT_CLS} required />
                </div>
              </div>
              <button type="submit" disabled={busy} className="w-full rounded-full bg-[#141418] py-3.5 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#27272F] disabled:opacity-60">
                {busy ? 'กำลังบันทึกรหัสผ่านใหม่...' : 'บันทึกรหัสผ่านใหม่'}
              </button>
              <button type="button" onClick={() => switchMode('signin')} className="w-full rounded-full border border-slate-200 bg-white py-3 text-xs font-extrabold text-slate-600 hover:bg-slate-50">
                ← กลับไปหน้าเข้าสู่ระบบ
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

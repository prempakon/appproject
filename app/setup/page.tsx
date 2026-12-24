'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { PdpaConsentModal } from '@/components/PdpaConsentModal';
import { getSessionUser, signInWithGoogleReal, signOutReal, signUpReal, updatePasswordReal } from '@/lib/auth';
import { getMyProfile, upsertMyProfile } from '@/lib/profiles';
import { MAJOR_SKILL_CATALOG, SCITECH_MAJORS } from '@/lib/internshipMatching';
import { DEFAULT_STUDENT_PROFILE, saveStudentInternshipProfile } from '@/lib/internships';

const INSTITUTION_NAME = 'มหาวิทยาลัยราชภัฏเลย';
const FACULTY_NAME = 'คณะวิทยาศาสตร์และเทคโนโลยี';

const INPUT_CLS =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink)] outline-none transition-all placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:ring-2 focus:ring-[var(--accent-soft)] read-only:opacity-75';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[var(--ink-2)]';

function getPasswordStrength(pw: string): { score: number; message: string } {
  if (!pw) return { score: 0, message: 'อย่างน้อย 8 ตัวอักษร' };
  if (pw.length < 8) return { score: 1, message: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' };
  let score = 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^a-zA-Z\d]/.test(pw)) score++;
  if (pw.length >= 12) score++;
  const labels = ['อ่อนแอเกินไป', 'พอใช้ได้', 'ปานกลาง', 'แข็งแรงดี', 'แข็งแรงมาก'];
  return { score: Math.min(score, 5), message: labels[Math.min(score - 1, 4)] };
}

export default function SetupPage() {
  return (
    <Suspense>
      <SetupForm />
    </Suspense>
  );
}

function SetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthEmail = searchParams.get('email') ?? '';
  const isOAuth = searchParams.get('oauth') === '1' && !!oauthEmail;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [pdpaConsent, setPdpaConsent] = useState(false);
  const [pdpaModalOpen, setPdpaModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    email: oauthEmail.toLowerCase(),
    password: '',
    firstName: '',
    lastName: '',
    major: SCITECH_MAJORS[0] as string,
  });

  useEffect(() => {
    if (!isOAuth) return;
    let cancelled = false;
    (async () => {
      try {
        const user = await getSessionUser();
        if (!user || cancelled) return;
        const profile = await getMyProfile(user.id);
        if (!profile || cancelled) return;
        const parts = (profile.name || '').trim().split(/\s+/);
        setFormData((prev) => ({
          ...prev,
          email: profile.email || prev.email,
          firstName: parts.slice(0, -1).join(' ') || parts[0] || '',
          lastName: parts.length > 1 ? parts[parts.length - 1] : '',
          major:
            profile.major && (SCITECH_MAJORS as readonly string[]).includes(profile.major)
              ? profile.major
              : prev.major,
        }));
      } catch {
        // Keep form editable even if profile preload fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOAuth]);

  const strength = getPasswordStrength(formData.password);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const persistLocalSession = (fullName: string, email: string, avatar?: string | null) => {
    const profilePayload = { name: fullName, avatar: avatar || undefined, institution: INSTITUTION_NAME, faculty: FACULTY_NAME, major: formData.major, user_status: 'นักศึกษา / บัณฑิตจบใหม่', email };
    localStorage.setItem('userProfile', JSON.stringify(profilePayload));
    localStorage.setItem('userRole', 'student');
    localStorage.setItem('userEmail', email);
  };

  const syncInternshipProfile = (fullName: string) => {
    saveStudentInternshipProfile({
      ...DEFAULT_STUDENT_PROFILE,
      name: fullName,
      major: formData.major,
      track: DEFAULT_STUDENT_PROFILE.track,
      trackLocked: false,
      skills: (MAJOR_SKILL_CATALOG[formData.major] ?? []).slice(0, 4),
      provinces: DEFAULT_STUDENT_PROFILE.provinces,
    });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setInfoMessage('');

    const cleanEmail = formData.email.trim().toLowerCase();
    const fullName = `${formData.firstName} ${formData.lastName}`.trim();

    if (!pdpaConsent) {
      setAuthError('กรุณาแสดงความยินยอมตามนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) ก่อนสมัครสมาชิก');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setAuthError('กรุณากรอกอีเมลให้ถูกต้อง เช่น name@lru.ac.th หรือ name@gmail.com');
      return;
    }
    if (formData.password.length < 8) {
      setAuthError('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (confirmPassword !== formData.password) {
      setAuthError('กรุณายืนยันรหัสผ่านให้ตรงกัน');
      return;
    }
    if (!fullName) {
      setAuthError('กรุณากรอกชื่อและนามสกุลให้ครบถ้วน');
      return;
    }

    setBusy(true);
    try {
      const profilePatch = {
        email: cleanEmail,
        name: fullName,
        institution: INSTITUTION_NAME,
        faculty: FACULTY_NAME,
        major: formData.major,
        user_status: 'นักศึกษา / บัณฑิตจบใหม่' as const,
      };
      if (isOAuth) {
        const user = await getSessionUser();
        if (!user) throw new Error('เซสชัน Google หมดอายุ กรุณากดเข้าสู่ระบบด้วย Google ใหม่อีกครั้ง');
        await updatePasswordReal(formData.password);
        const saved = await upsertMyProfile(user.id, profilePatch);
        persistLocalSession(saved.name, saved.email, saved.avatar_url);
        syncInternshipProfile(saved.name);
      } else {
        const { user, session } = await signUpReal(cleanEmail, formData.password, {
          name: fullName,
          institution: INSTITUTION_NAME,
          major: formData.major,
          user_status: 'นักศึกษา / บัณฑิตจบใหม่',
          avatar_url: null,
        });
        if (!user) throw new Error('ไม่สามารถสร้างบัญชีได้ กรุณาลองใหม่อีกครั้ง');
        if (!session) {
          syncInternshipProfile(fullName);
          setInfoMessage('สร้างบัญชีสำเร็จแล้ว กรุณายืนยันอีเมลจากกล่องข้อความของคุณ จากนั้นจึงเข้าสู่ระบบเพื่อเริ่มใช้งาน');
          return;
        }
        await upsertMyProfile(user.id, { ...profilePatch, avatar_url: null });
        persistLocalSession(fullName, cleanEmail, null);
        syncInternshipProfile(fullName);
      }
      router.push('/profile');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('already registered') || msg.toLowerCase().includes('already exists')) {
        setAuthError('อีเมลนี้มีบัญชีอยู่ในระบบแล้ว กรุณาไปหน้าเข้าสู่ระบบ');
      } else {
        setAuthError(msg || 'สมัครสมาชิกไม่สำเร็จ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--bg-canvas)] px-4 py-10 md:py-12">
      <div className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]">
        <div className="bg-[#132640] px-6 py-6 text-white sm:px-8">
          <p className="text-[12.5px] font-semibold text-slate-300">{FACULTY_NAME} · {INSTITUTION_NAME}</p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white">
            {isOAuth ? 'ตั้งค่าข้อมูลนักศึกษาให้ครบถ้วน' : 'สมัครสมาชิกนักศึกษา'}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {isOAuth
              ? `เชื่อมบัญชี Google สำเร็จ (${formData.email || oauthEmail}) กรอกข้อมูลเพื่อเริ่มใช้ระบบฝึกงาน`
              : 'ใช้ข้อมูลนี้สำหรับคัดกรองสถานที่ฝึกงานและดึงไปจัดทำเรซูเม่ A4 ได้ทันที'}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {!isOAuth && (
            <button type="button" onClick={signInWithGoogleReal} className="btn-outline mb-6 !h-11 w-full">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.11z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.36-1.36-.36-2.09s.14-1.43.36-2.09V7.07h2.66v1.82c.31.43.85.7 1.43.7.56 0 1.1-.22 1.49-.63l2.08-2.13h2.78v2.65H10.9c-.58.73-1.34 1.18-2.16 1.36v2.12H5.84z" />
                <path fill="#EA4335" d="M12 5.38c1.32 0 2.53.36 3.56.98l2.65-2.65c-1.18-.58-2.6-.92-4.08-.92-3.63 0-6.69 2.52-7.21 5.84H2.18v1.44c2.35-1.94 5.46-3.18 8.9-3.18z" />
              </svg>
              สมัครด้วยบัญชี Google
            </button>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            {/* Email */}
            <div>
              <label htmlFor="setup-email" className={LABEL_CLS}>อีเมล</label>
              <input id="setup-email" type="email" name="email" value={formData.email} onChange={handleChange} placeholder="name@lru.ac.th" readOnly={isOAuth} className={INPUT_CLS} required />
            </div>

            {/* Password & Confirm */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="setup-password" className={LABEL_CLS}>{isOAuth ? 'ตั้งรหัสผ่านเข้าสู่ระบบ' : 'รหัสผ่าน'}</label>
                <div className="relative">
                  <input id="setup-password" type={showPassword ? 'text' : 'password'} name="password" value={formData.password} onChange={handleChange} placeholder="••••••••" className={`${INPUT_CLS} pr-10`} required minLength={8} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="แสดงหรือซ่อนรหัสผ่าน" className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--ink-3)] hover:text-[var(--ink)]">
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <div className="flex gap-1" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <span key={i} className={`h-1 w-4 rounded-full ${i <= strength.score ? (strength.score <= 2 ? 'bg-[var(--danger-text)]' : strength.score === 3 ? 'bg-[var(--amber-text)]' : 'bg-[var(--verified-text)]') : 'bg-[var(--border-strong)]'}`} />
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-[var(--ink-3)]">{strength.message}</span>
                </div>
              </div>
              <div>
                <label htmlFor="setup-confirm" className={LABEL_CLS}>ยืนยันรหัสผ่าน</label>
                <div className="relative">
                  <input id="setup-confirm" type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="กรอกรหัสผ่านอีกครั้ง" className={`${INPUT_CLS} pr-10`} required minLength={8} />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label="แสดงหรือซ่อนยืนยันรหัสผ่าน" className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--ink-3)] hover:text-[var(--ink)]">
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p className={`mt-1.5 text-[11px] font-semibold ${confirmPassword === formData.password ? 'text-[var(--verified-text)]' : 'text-[var(--danger-text)]'}`}>
                    {confirmPassword === formData.password ? 'รหัสผ่านตรงกัน' : 'รหัสผ่านไม่ตรงกัน'}
                  </p>
                )}
              </div>
            </div>

            {/* Name */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="setup-firstName" className={LABEL_CLS}>ชื่อจริง</label>
                <input id="setup-firstName" type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="ชื่อของคุณ" className={INPUT_CLS} required />
              </div>
              <div>
                <label htmlFor="setup-lastName" className={LABEL_CLS}>นามสกุล</label>
                <input id="setup-lastName" type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="นามสกุลของคุณ" className={INPUT_CLS} required />
              </div>
            </div>

            {/* Major */}
            <div>
              <label htmlFor="setup-major" className={LABEL_CLS}>สาขาวิชา ({FACULTY_NAME})</label>
              <select id="setup-major" name="major" value={formData.major} onChange={handleChange} className={INPUT_CLS} required>
                {SCITECH_MAJORS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            {/* PDPA */}
            <div className="flex items-start gap-2.5 pt-1">
              <input type="checkbox" id="pdpa-consent-checkbox" checked={pdpaConsent} onChange={(e) => setPdpaConsent(e.target.checked)} className="mt-1 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]" required />
              <label htmlFor="pdpa-consent-checkbox" className="cursor-pointer text-xs leading-relaxed text-[var(--ink-2)]">
                ฉันยินยอมให้ระบบจัดเก็บและใช้ข้อมูลตาม{' '}
                <button type="button" onClick={() => setPdpaModalOpen(true)} className="font-bold text-[var(--accent)] hover:underline">
                  นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)
                </button>
              </label>
            </div>

            {authError && <div className="rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger-text)]">{authError}</div>}
            {infoMessage && <div className="rounded-[10px] border border-[var(--verified-border)] bg-[var(--verified-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--verified-text)]">{infoMessage}</div>}

            <button type="submit" disabled={busy || !pdpaConsent} className="btn-brand !h-11 w-full">
              {busy ? (isOAuth ? 'กำลังบันทึกข้อมูล...' : 'กำลังสมัครสมาชิก...') : isOAuth ? 'บันทึกข้อมูลและเข้าใช้งาน' : 'สมัครสมาชิกและไปตั้งค่าทักษะ'}
            </button>

            <div className="pt-1 text-center">
              <button type="button" onClick={async () => { if (isOAuth) { await signOutReal().catch(() => null); localStorage.removeItem('userRole'); localStorage.removeItem('userEmail'); localStorage.removeItem('userProfile'); } router.push('/login'); }} className="text-xs font-semibold text-[var(--ink-3)] transition-colors hover:text-[var(--ink)]">
                {isOAuth ? '← ยกเลิก กลับหน้าเข้าสู่ระบบ' : 'มีบัญชีอยู่แล้ว? เข้าสู่ระบบ'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <PdpaConsentModal open={pdpaModalOpen} onClose={() => setPdpaModalOpen(false)} onAccept={() => { setPdpaConsent(true); setPdpaModalOpen(false); }} />
    </main>
  );
}

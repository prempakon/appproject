'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '../../../lib/supabaseClient';
import { getSessionUser, isEnvAdminEmail } from '../../../lib/auth';
import { getMyProfile, isStudentProfileComplete } from '../../../lib/profiles';
import { clearLockModalSeen } from '../../../lib/internshipWorkflow';

export default function AuthCallbackPage() {
  return (
    <Suspense>
      <CallbackRunner />
    </Suspense>
  );
}

function CallbackRunner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // PKCE: แลก code ตรงนี้ได้เลย (verifier อยู่ใน browser เดียวกัน)
        const code = searchParams.get('code');
        const tokenHash = searchParams.get('token_hash');
        const recoveryType = searchParams.get('type') === 'recovery';
        if (code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr) throw exErr;
        } else if (tokenHash && recoveryType) {
          const { error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          if (otpErr) throw otpErr;
        } else {
          // รอให้ supabase-js อ่าน #access_token จาก hash ลง localStorage ให้เสร็จก่อนเปลี่ยนหน้า
          await supabase.auth.getSession();
        }
        const nextParam = searchParams.get('next');
        if (recoveryType || (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//'))) {
          if (!cancelled) {
            router.replace(nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/login?mode=reset');
          }
          return;
        }
        // implicit: client อ่าน session จาก hash ให้เองตอน init
        const user = await getSessionUser();
        if (!user || cancelled) {
          throw new Error('ไม่พบ session หลังกลับจาก Google');
        }
        const cleanEmail = (user.email ?? '').toLowerCase();
        if (!cleanEmail) throw new Error('ไม่พบอีเมลจาก Google');
        clearLockModalSeen();
        if (await isEnvAdminEmail(cleanEmail)) {
          router.push('/admin');
          return;
        }
        // ยังไม่สร้างแถวโปรไฟล์ตรงนี้ — ไปสร้างตอนกดบันทึกใน setup เท่านั้น
        let toSetup = true;
        let dbRole: 'student' | 'advisor' | 'admin' = 'student';
        try {
          const profile = await getMyProfile(user.id);
          if (profile?.role === 'admin') dbRole = 'admin';
          else if (profile?.role === 'advisor') dbRole = 'advisor';
          if (profile && (dbRole !== 'student' || isStudentProfileComplete(profile))) {
            toSetup = false;
          }
        } catch {
          // อ่านไม่ได้ ให้ไป setup ไว้ก่อน
        }
        if (cancelled) return;
        if (dbRole === 'admin') {
          localStorage.setItem('userRole', 'admin');
          router.push('/admin');
        } else if (dbRole === 'advisor') {
          localStorage.setItem('userRole', 'advisor');
          localStorage.setItem('userEmail', cleanEmail);
          router.push('/advisor');
        } else if (toSetup) {
          router.push(`/setup?email=${encodeURIComponent(cleanEmail)}&oauth=1`);
        } else {
          // แค่ cache ฝั่งเครื่องไว้โชว์ชื่อ (ยังไม่สร้างแถว DB)
          localStorage.setItem('userRole', 'student');
          localStorage.setItem('userEmail', cleanEmail);
          router.push('/internships');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'เชื่อม Google ไม่สำเร็จ');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-8 py-10 text-center shadow-[var(--shadow-md)]">
        {error ? (
          <>
            <p className="text-base font-extrabold text-[var(--ink)]">เชื่อม Google ไม่สำเร็จ</p>
            <p className="mt-2 text-xs font-medium text-[var(--ink-2)]">{error}</p>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="btn-brand mt-6 !h-11 w-full"
            >
              กลับหน้าเข้าสู่ระบบ
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[var(--border)] border-t-[var(--accent)]" />
            <p className="text-sm font-bold text-[var(--ink-2)]">กำลังเชื่อมบัญชี Google...</p>
          </>
        )}
      </div>
    </main>
  );
}

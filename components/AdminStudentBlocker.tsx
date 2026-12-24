'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentRole, getSessionUser } from '../lib/auth';
import { getMyProfile, isStudentProfileComplete } from '../lib/profiles';

const STUDENT_WORKSPACE_EXACT = new Set(['/internships', '/applications', '/tracker', '/resume']);
const STUDENT_WORKSPACE_PREFIXES = ['/main', '/jobs'];

function isStudentWorkspacePath(pathname: string): boolean {
  if (STUDENT_WORKSPACE_EXACT.has(pathname)) return true;
  return STUDENT_WORKSPACE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Auth & role gate:
 * - `/profile` requires a real Supabase Auth session for ANY role (student, advisor, admin).
 * - Student workspace routes (`/internships`, `/applications`, `/tracker`, `/resume`, `/main`, `/jobs`)
 *   require a signed-in student with a complete profile; staff are routed to `/admin` or `/advisor`.
 * - Public routes remain open: `/`, `/login`, `/setup`, `/auth/callback`.
 */
export function AdminStudentBlocker({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [verifiedPath, setVerifiedPath] = useState<string | null>(null);

  const isProfileRoute = pathname === '/profile';
  const isStudentWorkspace = isStudentWorkspacePath(pathname);
  const isProtected = isProfileRoute || isStudentWorkspace;
  const isLanding = pathname === '/';

  useEffect(() => {
    if (!isProtected && !isLanding) return;

    let cancelled = false;
    (async () => {
      try {
        const user = await getSessionUser();
        if (cancelled) return;

        if (!user) {
          if (isProtected) {
            router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
          } else {
            setVerifiedPath(pathname);
          }
          return;
        }

        if (isProfileRoute) {
          setVerifiedPath(pathname);
          return;
        }

        const role = await getCurrentRole();
        if (cancelled) return;

        if (role === 'admin') {
          router.replace('/admin');
        } else if (role === 'advisor') {
          router.replace('/advisor');
        } else if (isStudentWorkspace) {
          const profile = await getMyProfile(user.id).catch(() => null);
          if (cancelled) return;
          if (!isStudentProfileComplete(profile)) {
            if (!profile && user.app_metadata?.provider === 'google') {
              router.replace(`/setup?email=${encodeURIComponent(user.email ?? '')}&oauth=1`);
            } else {
              router.replace('/profile?setup=1');
            }
            return;
          }
          setVerifiedPath(pathname);
        } else {
          setVerifiedPath(pathname);
        }
      } catch {
        if (cancelled) return;
        if (isProtected) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
        } else {
          setVerifiedPath(pathname);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, isProtected, isProfileRoute, isStudentWorkspace, isLanding, router]);

  if (isProtected && verifiedPath !== pathname) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[var(--bg-canvas)]">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-[var(--border)] border-t-[var(--accent)]" />
          <p className="text-xs font-bold text-[var(--ink-2)]">กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

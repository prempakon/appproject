'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentRole } from '../lib/auth';

const STUDENT_ONLY_EXACT = new Set(['/', '/resume', '/resume/demo']);
const STUDENT_ONLY_PREFIXES = ['/main', '/jobs', '/gallery', '/analytics'];

function isStudentOnlyPath(pathname: string): boolean {
  if (STUDENT_ONLY_EXACT.has(pathname)) return true;
  return STUDENT_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

const subscribeNoop = () => () => {};
const getStaffHintSnapshot = () => {
  const r = window.localStorage.getItem('userRole');
  return r === 'admin' || r === 'advisor' ? r : '';
};
const getServerHintSnapshot = () => '';

/**
 * Prevents signed-in admins and advisors from accessing student-only feature pages
 * and redirects them to `/admin` or `/advisor`.
 */
export function AdminStudentBlocker({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [blockedPath, setBlockedPath] = useState<string | null>(null);
  const [verifiedStudentPath, setVerifiedStudentPath] = useState<string | null>(null);
  const localStaffHint = useSyncExternalStore(
    subscribeNoop,
    getStaffHintSnapshot,
    getServerHintSnapshot,
  );

  const restricted = isStudentOnlyPath(pathname);

  useEffect(() => {
    if (!restricted) return;

    let cancelled = false;
    (async () => {
      try {
        const role = await getCurrentRole();
        if (cancelled) return;
        if (role === 'admin') {
          setBlockedPath(pathname);
          router.replace('/admin');
        } else if (role === 'advisor') {
          setBlockedPath(pathname);
          router.replace('/advisor');
        } else {
          setVerifiedStudentPath(pathname);
        }
      } catch {
        if (!cancelled) setVerifiedStudentPath(pathname);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, restricted, router]);

  const shouldBlock =
    restricted &&
    (blockedPath === pathname || (Boolean(localStaffHint) && verifiedStudentPath !== pathname));

  if (shouldBlock) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-mesh">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
          <p className="text-xs font-bold text-slate-600">กำลังนำทางไปยังพื้นที่ทำงานของคุณ...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

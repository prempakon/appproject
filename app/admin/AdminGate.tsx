'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Verifies the real Supabase Auth session against either:
 * 1) `profiles.role === 'admin'` in the database, OR
 * 2) the server-provided `ADMIN_EMAILS` env allowlist.
 */
export default function AdminGate({
  allowedEmails,
  children,
}: {
  allowedEmails: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { getSessionUser, requireAdminSession } = await import('@/lib/auth');
        const user = await getSessionUser();
        if (!user) {
          if (!cancelled) router.replace('/login');
          return;
        }
        const email = user.email?.trim().toLowerCase() ?? '';
        if (allowedEmails.includes(email)) {
          if (!cancelled) setAllowed(true);
          return;
        }
        const dbSession = await requireAdminSession();
        if (dbSession) {
          if (!cancelled) setAllowed(true);
          return;
        }
        if (!cancelled) router.replace('/');
      } catch {
        if (!cancelled) router.replace('/login');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, allowedEmails]);

  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mesh">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
      </div>
    );
  }

  return <>{children}</>;
}

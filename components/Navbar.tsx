'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

type NavRole = 'student' | 'advisor' | 'admin' | null;

const CORE_LINKS = [
  { href: '/', label: 'หน้าแรก' },
  { href: '/main', label: 'วิเคราะห์พอร์ต' },
  { href: '/jobs', label: 'จับคู่งาน' },
  { href: '/resume', label: 'เรซูเม่ & QR' },
] as const;

function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function readLocalDisplayName() {
  try {
    const saved = window.localStorage.getItem('userProfile');
    if (!saved) return '';
    const parsed = JSON.parse(saved) as { name?: unknown };
    return typeof parsed.name === 'string' ? parsed.name.trim() : '';
  } catch {
    return '';
  }
}

function UserIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.333 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751A11.959 11.959 0 0112 2.714z" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [role, setRole] = useState<NavRole>(null);
  const [displayName, setDisplayName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMenuOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { getSessionUser } = await import('../lib/auth');
        const user = await getSessionUser();
        if (cancelled) return;

        if (!user) {
          setAuthenticated(false);
          setRole(null);
          setDisplayName('');
          return;
        }

        setAuthenticated(true);
        let name = readLocalDisplayName();
        let adminFromEnv = false;
        try {
          const { isEnvAdminEmail } = await import('../lib/auth');
          adminFromEnv = await isEnvAdminEmail(user.email ?? '');
        } catch {
          adminFromEnv = false;
        }

        try {
          const { getMyProfile } = await import('../lib/profiles');
          const profile = await getMyProfile(user.id);
          if (profile) {
            if (profile.name?.trim()) name = profile.name.trim();
            if (!cancelled) {
              if (adminFromEnv || profile.role === 'admin') setRole('admin');
              else if (profile.role === 'advisor') setRole('advisor');
              else setRole('student');
            }
          } else if (!cancelled) {
            setRole(adminFromEnv ? 'admin' : 'student');
          }
        } catch {
          if (!cancelled) {
            const fallback = window.localStorage.getItem('userRole');
            if (adminFromEnv || fallback === 'admin') setRole('admin');
            else if (fallback === 'advisor') setRole('advisor');
            else setRole('student');
          }
        }

        if (!cancelled) {
          setDisplayName(name || user.email?.split('@')[0] || '');
        }
      } catch {
        if (!cancelled) {
          setAuthenticated(false);
          setRole(null);
          setDisplayName('');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const isAdmin = role === 'admin';
  const isAdvisor = role === 'advisor';
  const isStaff = isAdmin || isAdvisor;
  const homeHref = isAdmin ? '/admin' : isAdvisor ? '/advisor' : '/';
  const profileActive = isActivePath(pathname, '/profile');
  const adminActive = isActivePath(pathname, '/admin');
  const advisorActive = isActivePath(pathname, '/advisor');
  const profileLabel = displayName || 'โปรไฟล์';

  const handleSignOut = async () => {
    try {
      const { signOutReal } = await import('../lib/auth');
      await signOutReal();
    } catch {
      // Fall back to clearing local session markers below.
    }
    window.localStorage.removeItem('userRole');
    window.localStorage.removeItem('userEmail');
    window.localStorage.removeItem('userProfile');
    setAuthenticated(false);
    setRole(null);
    setDisplayName('');
    setMenuOpen(false);
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#EBC7B2]/70 bg-[#FDF0E6]/90 backdrop-blur-lg transition-colors">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 md:px-8">
        <Link href={homeHref} className="flex items-center gap-2.5" onClick={() => setMenuOpen(false)}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#831843] via-[#E11D48] to-[#F97316] text-white shadow-md shadow-rose-900/15">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <path d="M19.5 21a3 3 0 003-3v-4.5a3 3 0 00-3-3h-15a3 3 0 00-3 3V18a3 3 0 003 3h15zM1.5 10.146V6a3 3 0 013-3h5.379a2.25 2.25 0 011.59.659l2.122 2.121c.14.141.331.22.53.22H19.5a3 3 0 013 3v1.146A4.483 4.483 0 0019.5 9h-15a4.483 4.483 0 00-3 1.146z" />
            </svg>
          </span>
          <span className="text-lg font-black tracking-tight text-zinc-900">
            LRU <span className="text-[#BE185D]">Portfolio</span>
          </span>
        </Link>

        {/* Student navigation links */}
        {!isStaff && (
          <nav className="hidden items-center gap-1 md:flex" aria-label="เมนูหลัก">
            {CORE_LINKS.map((link) => {
              const active = isActivePath(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex shrink-0 items-center rounded-full px-3.5 py-2 text-xs font-extrabold transition-colors ${
                    active
                      ? 'bg-[#141418] text-white shadow-sm'
                      : 'text-zinc-700 hover:bg-white/75 hover:text-zinc-950'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right: auth actions */}
        <div className="flex items-center gap-2">
          {!authenticated ? (
            <>
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-xs font-extrabold text-zinc-700 transition-colors hover:bg-white/75 hover:text-zinc-950"
              >
                เข้าสู่ระบบ
              </Link>
              <Link
                href="/setup"
                className="rounded-full bg-[#141418] px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition-all hover:bg-[#27272F] active:scale-95"
              >
                สมัครใช้งาน
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/profile"
                aria-current={profileActive ? 'page' : undefined}
                title={profileLabel}
                className={`hidden max-w-[12rem] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold transition-colors sm:flex ${
                  profileActive
                    ? 'border-[#141418] bg-[#141418] text-white shadow-sm'
                    : 'border-[#EBC7B2] bg-white/90 text-zinc-800 hover:border-blue-400 hover:text-blue-700'
                }`}
              >
                <UserIcon />
                <span className="truncate">{profileLabel}</span>
              </Link>

              {isAdvisor && (
                <Link
                  href="/advisor"
                  aria-current={advisorActive ? 'page' : undefined}
                  className={`hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold transition-colors sm:flex ${
                    advisorActive
                      ? 'border-[#141418] bg-[#141418] text-white shadow-sm'
                      : 'border-[#EBC7B2] bg-white/90 text-zinc-800 hover:border-blue-400 hover:text-blue-700'
                  }`}
                >
                  <ShieldIcon />
                  อาจารย์ที่ปรึกษา
                </Link>
              )}

              {isAdmin && (
                <Link
                  href="/admin"
                  aria-current={adminActive ? 'page' : undefined}
                  className={`hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold transition-colors sm:flex ${
                    adminActive
                      ? 'border-[#141418] bg-[#141418] text-white shadow-sm'
                      : 'border-[#EBC7B2] bg-white/90 text-zinc-800 hover:border-blue-400 hover:text-blue-700'
                  }`}
                >
                  <ShieldIcon />
                  ผู้ดูแลระบบ
                </Link>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                className="hidden rounded-full border border-red-200 bg-white/90 px-3.5 py-2 text-xs font-extrabold text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 sm:inline-flex"
              >
                ออกจากระบบ
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            className="rounded-full p-2 text-zinc-700 transition-colors hover:bg-white/75 md:hidden"
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="mobile-nav-drawer" className="border-t border-[#EBC7B2]/80 bg-[#FFF8F3] md:hidden">
          <nav className="mx-auto max-w-7xl px-4 py-3" aria-label="เมนูมือถือ">
            <ul className="flex flex-col gap-1">
              {!isStaff &&
                CORE_LINKS.map((link) => {
                  const active = isActivePath(pathname, link.href);
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className={`block rounded-2xl px-4 py-2.5 text-sm font-extrabold transition-colors ${
                          active ? 'bg-[#141418] text-white' : 'text-zinc-800 hover:bg-white'
                        }`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  );
                })}

              {authenticated ? (
                <>
                  <li className="mt-1 border-t border-[#EBC7B2]/70 pt-2">
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold text-zinc-800 hover:bg-white"
                    >
                      <UserIcon />
                      <span className="truncate">{profileLabel}</span>
                    </Link>
                  </li>
                  {isAdvisor && (
                    <li>
                      <Link
                        href="/advisor"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold text-zinc-800 hover:bg-white"
                      >
                        <ShieldIcon />
                        อาจารย์ที่ปรึกษา
                      </Link>
                    </li>
                  )}
                  {isAdmin && (
                    <li>
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold text-zinc-800 hover:bg-white"
                      >
                        <ShieldIcon />
                        ผู้ดูแลระบบ
                      </Link>
                    </li>
                  )}
                  <li className="pt-1">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-left text-sm font-extrabold text-red-600"
                    >
                      ออกจากระบบ
                    </button>
                  </li>
                </>
              ) : (
                <li className="mt-1 flex flex-col gap-2 border-t border-[#EBC7B2]/70 pt-3">
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-extrabold text-zinc-800">
                    เข้าสู่ระบบ
                  </Link>
                  <Link href="/setup" onClick={() => setMenuOpen(false)} className="rounded-2xl bg-[#141418] px-4 py-2.5 text-center text-sm font-extrabold text-white">
                    สมัครใช้งาน
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
}

export default Navbar;

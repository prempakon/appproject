'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ClipboardList,
  FileText,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from 'lucide-react';
import { NotificationBell } from '@/components/NotificationBell';
import { useTheme } from '@/context/ThemeContext';
import { PROFILE_CHANGE_EVENT } from '@/lib/internships';
import { clearLockModalSeen } from '@/lib/internshipWorkflow';

type NavRole = 'student' | 'advisor' | 'admin' | null;

const STUDENT_LINKS = [
  { href: '/profile', label: 'ข้อมูล & ทักษะ', icon: SlidersHorizontal },
  { href: '/internships', label: 'หาที่ฝึกงาน', icon: Search },
  { href: '/applications', label: 'ใบสมัคร & เอกสาร', icon: ClipboardList },
  { href: '/resume', label: 'เรซูเม่ A4', icon: FileText },
] as const;

function isActivePath(pathname: string, href: string) {
  if (href === '/internships') {
    return (
      pathname === '/internships' ||
      pathname.startsWith('/internships/') ||
      pathname.startsWith('/jobs')
    );
  }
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

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const [authenticated, setAuthenticated] = useState(false);
  const [role, setRole] = useState<NavRole>(null);
  const [userEmail, setUserEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMenuOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    const syncName = () => {
      const next = readLocalDisplayName();
      if (next) setDisplayName(next);
    };
    window.addEventListener(PROFILE_CHANGE_EVENT, syncName);
    return () => window.removeEventListener(PROFILE_CHANGE_EVENT, syncName);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { getSessionUser, isEnvAdminEmail } = await import('../lib/auth');
        const user = await getSessionUser();
        if (cancelled) return;
        if (!user) {
          setAuthenticated(false);
          setRole(null);
          setDisplayName('');
          return;
        }

        setAuthenticated(true);
        setUserEmail((user.email ?? '').toLowerCase());
        let name = readLocalDisplayName();
        let adminFromEnv = false;
        try {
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
            setRole(adminFromEnv ? 'admin' : 'student');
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
  const homeHref = isAdmin ? '/admin' : isAdvisor ? '/advisor' : authenticated ? '/internships' : '/';

  const handleSignOut = async () => {
    try {
      const { signOutReal } = await import('../lib/auth');
      await signOutReal();
    } catch {
      // Clear local session hints below even if offline.
    }
    window.localStorage.removeItem('userRole');
    window.localStorage.removeItem('userEmail');
    window.localStorage.removeItem('userProfile');
    clearLockModalSeen();
    setAuthenticated(false);
    setRole(null);
    setDisplayName('');
    setMenuOpen(false);
    router.push('/login');
  };

  return (
    <header
      data-print-hide
      className="sticky top-0 z-50 h-16 border-b border-[var(--border)] bg-[var(--nav-bg)] backdrop-blur-md"
    >
      <div className="mx-auto flex h-full w-full max-w-[1280px] min-w-0 items-center justify-between gap-2 px-3 sm:px-4 lg:gap-3 lg:px-6">
        {/* Brand */}
        <Link
          href={homeHref}
          className="flex shrink-0 items-center gap-2.5"
          onClick={() => setMenuOpen(false)}
        >
          <span
            aria-hidden="true"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[var(--primary-ink)] text-[var(--primary-ink-fg)]"
          >
            <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none">
              <path
                d="M6.5 5.5v13h11"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="13.5" y="5" width="4.5" height="4.5" rx="1.2" fill="#38BDF8" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block whitespace-nowrap text-[15px] font-extrabold tracking-tight text-[var(--ink)]">
              LRU Intern
            </span>
            <span className="hidden whitespace-nowrap text-[11px] font-medium text-[var(--ink-3)] xl:block">
              คณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย
            </span>
          </span>
        </Link>

        {/* Centered Segmented Control (Signed-in Student) */}
        {authenticated && !isStaff && (
          <nav className="seg-control hidden shrink-0 lg:inline-flex" aria-label="เมนูหลัก">
            {STUDENT_LINKS.map((link) => {
              const Icon = link.icon;
              const active = isActivePath(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  data-active={active ? 'true' : 'false'}
                  className="seg-btn !px-2.5 !text-xs xl:!px-3.5 xl:!text-[13px]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 xl:h-4 xl:w-4" aria-hidden="true" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Staff Context Indicator */}
        {isStaff && (
          <div className="hidden min-w-0 items-center gap-2 lg:flex">
            <Link
              href={isAdmin ? '/admin' : '/advisor'}
              className="seg-btn max-w-[16rem] xl:max-w-none"
              data-active="true"
            >
              <Shield className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="truncate">{isAdmin ? 'พื้นที่จัดการแอดมินคณะฯ' : 'พื้นที่อาจารย์ที่ปรึกษา'}</span>
            </Link>
          </div>
        )}

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            title={isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            className="btn-outline !h-9 !w-9 !px-0 !text-xs xl:!w-auto xl:!px-3"
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="hidden xl:inline">โหมดสว่าง</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" />
                <span className="hidden xl:inline">โหมดมืด</span>
              </>
            )}
          </button>

          {!authenticated ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className="btn-outline !h-9 !px-3.5 !text-xs">
                เข้าสู่ระบบ
              </Link>
              <Link href="/setup" className="btn-brand !h-9 !px-4 !text-xs">
                สมัครใช้งาน
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {role && <NotificationBell role={role} email={userEmail} />}
              <div className="hidden items-center gap-1.5 md:flex">
                <Link
                  href="/profile"
                  className="btn-outline !h-9 max-w-[7.5rem] !px-2.5 !text-xs xl:max-w-[10.5rem] xl:!px-3"
                  title={displayName || 'โปรไฟล์'}
                >
                  <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{displayName || 'โปรไฟล์'}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="btn-outline !h-9 !w-9 !px-0 text-[var(--ink-2)]"
                  aria-label="ออกจากระบบ"
                  title="ออกจากระบบ"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            className={`btn-outline !h-9 !w-9 !px-0 ${authenticated ? 'lg:hidden' : 'sm:hidden'}`}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 pb-4 pt-2 shadow-[var(--shadow-md)] lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="เมนูมือถือ">
            {authenticated && !isStaff &&
              STUDENT_LINKS.map((link) => {
                const Icon = link.icon;
                const active = isActivePath(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--ink-2)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {link.label}
                    </span>
                  </Link>
                );
              })}
            {isStaff && (
              <Link
                href={isAdmin ? '/admin' : '/advisor'}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg bg-[var(--accent-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--accent)]"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                {isAdmin ? 'พื้นที่จัดการแอดมินคณะฯ' : 'พื้นที่อาจารย์ที่ปรึกษา'}
              </Link>
            )}
            <div className="mt-2 flex gap-2 border-t border-[var(--border)] pt-3">
              {!authenticated ? (
                <>
                  <Link href="/login" className="btn-outline flex-1 !text-xs" onClick={() => setMenuOpen(false)}>
                    เข้าสู่ระบบ
                  </Link>
                  <Link href="/setup" className="btn-brand flex-1 !text-xs" onClick={() => setMenuOpen(false)}>
                    สมัครใช้งาน
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/profile" className="btn-outline flex-1 !text-xs" onClick={() => setMenuOpen(false)}>
                    โปรไฟล์
                  </Link>
                  <button type="button" onClick={handleSignOut} className="btn-outline flex-1 !text-xs">
                    ออกจากระบบ
                  </button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

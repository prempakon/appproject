'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  ClipboardList,
  GraduationCap,
  MessageSquareCheck,
  Users,
} from 'lucide-react';
import { AdminApplicationsPanel } from '@/components/AdminApplicationsPanel';
import { AdminInternshipPanel } from '@/components/AdminInternshipPanel';
import { AdminUsersPanel } from '@/components/AdminUsersPanel';
import { requireAdminSession } from '@/lib/auth';
import type { Profile } from '@/lib/database.types';
import { DATA_CHANGE_EVENT, loadInternshipPlaces, loadPendingReviews } from '@/lib/internships';
import { WORKFLOW_CHANGE_EVENT, loadDocumentApplications } from '@/lib/internshipWorkflow';
import { listProfilesForAdmin } from '@/lib/profiles';

type AdminTab = 'places' | 'applications' | 'users' | 'reviews';

export default function AdminDashboard() {
  const router = useRouter();
  const [authChecking, setAuthChecking] = useState(true);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('places');

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [placeCount, setPlaceCount] = useState(0);
  const [pendingAppCount, setPendingAppCount] = useState(0);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);

  const refreshCounts = useCallback(() => {
    void loadInternshipPlaces().then((list) => setPlaceCount(list.length));
    setPendingReviewCount(loadPendingReviews().filter((r) => r.status === 'pending').length);
    setPendingAppCount(
      loadDocumentApplications().filter(
        (a) => a.status === 'submitted' || a.status === 'dept_approved' || a.status === 'acceptance_uploaded',
      ).length,
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await requireAdminSession();
        if (cancelled) return;
        if (!session) {
          localStorage.removeItem('userRole');
          router.replace('/login');
          return;
        }
        setAuthChecking(false);

        const adminData = await listProfilesForAdmin();
        if (cancelled) return;
        setProfiles(adminData.profiles);
        refreshCounts();
        setLoadingData(false);
      } catch (err) {
        if (!cancelled) {
          setLoadingData(false);
          setLoadError(
            err instanceof Error
              ? err.message
              : 'ดึงข้อมูลผู้ดูแลระบบไม่สำเร็จ กรุณาตรวจสอบสิทธิ์และ SQL Migration',
          );
        }
      }
    })();

    const onData = () => refreshCounts();
    window.addEventListener(DATA_CHANGE_EVENT, onData);
    window.addEventListener(WORKFLOW_CHANGE_EVENT, onData);
    return () => {
      cancelled = true;
      window.removeEventListener(DATA_CHANGE_EVENT, onData);
      window.removeEventListener(WORKFLOW_CHANGE_EVENT, onData);
    };
  }, [router, refreshCounts]);

  const studentCount = useMemo(() => profiles.filter((p) => p.role === 'student').length, [profiles]);
  const advisorCount = useMemo(() => profiles.filter((p) => p.role === 'advisor').length, [profiles]);

  if (authChecking) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[var(--bg-canvas)]">
        <p className="animate-pulse text-sm font-bold text-[var(--ink-2)]">กำลังตรวจสอบสิทธิ์ผู้ดูแลระบบ...</p>
      </main>
    );
  }

  const kpis = [
    { label: 'นักศึกษา / อาจารย์', value: `${studentCount} / ${advisorCount}`, icon: GraduationCap, tone: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
    { label: 'สถานประกอบการ (13 สาขา)', value: placeCount, icon: Building2, tone: 'text-[var(--verified-text)] bg-[var(--verified-bg)]' },
    { label: 'คำขอรอออกหนังสือ', value: pendingAppCount, icon: ClipboardList, tone: 'text-[var(--amber-text)] bg-[var(--amber-bg)]' },
    { label: 'รีวิวรออนุมัติ', value: pendingReviewCount, icon: MessageSquareCheck, tone: 'text-[var(--ink)] bg-[var(--bg-subtle)]' },
  ];

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--bg-canvas)] text-[var(--ink)]">
      <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-7 md:px-6">
        {loadError && (
          <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-bold text-[var(--danger-text)]">
            {loadError}
          </div>
        )}

        <div>
          <span className="badge-cobalt inline-flex items-center rounded-full px-3 py-1 text-xs font-bold">
            คณะวิทยาศาสตร์และเทคโนโลยี · มหาวิทยาลัยราชภัฏเลย (13 หลักสูตร)
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--ink)] md:text-3xl">
            พื้นที่จัดการเจ้าหน้าที่ศูนย์ฝึกฯ คณะฯ
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-2)]">
            จัดการสถานประกอบการ 13 สาขา คิวใบสมัครและออกหนังสือราชการ ผู้ใช้/ปลดล็อกประเภทฝึก และอนุมัติรีวิว
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
                <div>
                  <p className="text-xs font-semibold text-[var(--ink-2)]">{item.label}</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--ink)]">{item.value}</p>
                </div>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
            );
          })}
        </div>

        {/* 4 Segmented Tabs (Admin v2) */}
        <div className="overflow-x-auto pb-1">
          <div className="seg-control inline-flex">
            <button type="button" data-active={tab === 'places' ? 'true' : 'false'} onClick={() => setTab('places')} className="seg-btn !h-9 !px-4 !text-xs">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              สถานประกอบการ &amp; ประกาศ
            </button>
            <button type="button" data-active={tab === 'applications' ? 'true' : 'false'} onClick={() => setTab('applications')} className="seg-btn !h-9 !px-4 !text-xs">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              คิวใบสมัคร &amp; ออกหนังสือ
              {pendingAppCount > 0 && (
                <span className="inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-full bg-[var(--amber-bg)] px-1.5 text-[11px] font-bold text-[var(--amber-text)]">
                  {pendingAppCount}
                </span>
              )}
            </button>
            <button type="button" data-active={tab === 'users' ? 'true' : 'false'} onClick={() => setTab('users')} className="seg-btn !h-9 !px-4 !text-xs">
              <Users className="h-4 w-4" aria-hidden="true" />
              ผู้ใช้ อาจารย์ &amp; ปลดล็อก
            </button>
            <button type="button" data-active={tab === 'reviews' ? 'true' : 'false'} onClick={() => setTab('reviews')} className="seg-btn !h-9 !px-4 !text-xs">
              <MessageSquareCheck className="h-4 w-4" aria-hidden="true" />
              คิวอนุมัติรีวิว
              {pendingReviewCount > 0 && (
                <span className="inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-full bg-[var(--amber-bg)] px-1.5 text-[11px] font-bold text-[var(--amber-text)]">
                  {pendingReviewCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {tab === 'places' && <AdminInternshipPanel mode="places" onDataChange={refreshCounts} />}
        {tab === 'applications' && <AdminApplicationsPanel onDataChange={refreshCounts} />}
        {tab === 'users' && <AdminUsersPanel profiles={profiles} loading={loadingData} onProfilesChange={setProfiles} />}
        {tab === 'reviews' && <AdminInternshipPanel mode="reviews" onDataChange={refreshCounts} />}
      </div>
    </main>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import {
  DOC_STATUS_META,
  NOTIFICATION_CHANGE_EVENT,
  WORKFLOW_CHANGE_EVENT,
  filterNotificationsForUser,
  loadDocumentApplications,
  loadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type DocumentApplication,
} from '@/lib/internshipWorkflow';
import {
  fetchDocumentApplicationsFromDb,
  fetchNotificationsFromDb,
  markAllNotificationsReadInDb,
  markNotificationReadInDb,
} from '@/lib/internshipWorkflowDb';

interface NotificationBellProps {
  role: 'student' | 'advisor' | 'admin';
  email: string;
}

const LIVE_READ_KEY = 'lru_intern_live_read_v2';

function readLiveReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LIVE_READ_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveLiveReadIds(ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIVE_READ_KEY, JSON.stringify(Array.from(ids).slice(-100)));
  } catch {
    // Ignore storage errors.
  }
}

function stepNumberOf(status: DocumentApplication['status']): number {
  if (status === 'submitted' || status === 'needs_revision') return 1;
  if (status === 'dept_approved') return 2;
  if (status === 'request_letter_ready' || status === 'rejected_by_company') return 3;
  if (status === 'acceptance_uploaded' || status === 'referral_ready') return 4;
  return 5;
}

function deriveLiveNotifications(
  apps: DocumentApplication[],
  role: 'student' | 'advisor' | 'admin',
  email: string,
  readIds: Set<string>,
): AppNotification[] {
  const cleanEmail = email.toLowerCase();
  if (role === 'student') {
    const latest = apps
      .filter((a) => !cleanEmail || a.studentEmail.toLowerCase() === cleanEmail)
      .sort((a, b) => b.roundNumber - a.roundNumber)[0];
    if (!latest) return [];
    const id = `live-app-${latest.id}-${latest.status}`;
    return [
      {
        id,
        targetRole: 'student',
        targetEmail: cleanEmail,
        title: `สถานะใบสมัครรอบที่ ${latest.roundNumber}: ${DOC_STATUS_META[latest.status].label}`,
        message: `${latest.organizationName} · ขั้นตอนที่ ${stepNumberOf(latest.status)}/5 — คลิกเพื่อดูรายละเอียด`,
        link: '/applications',
        isRead: readIds.has(id),
        createdAt: latest.updatedAt,
      },
    ];
  }
  const relevant = apps.filter((a) =>
    role === 'advisor'
      ? a.status === 'submitted'
      : a.status === 'submitted' || a.status === 'dept_approved' || a.status === 'acceptance_uploaded',
  );
  return relevant.slice(0, 6).map((app) => {
    const id = `live-${role}-${app.id}-${app.status}`;
    return {
      id,
      targetRole: role,
      title: `${DOC_STATUS_META[app.status].label} (${app.studentName})`,
      message: `${app.organizationName} · รอบที่ ${app.roundNumber} — คลิกเพื่อดำเนินการ`,
      link: role === 'advisor' ? '/advisor' : '/admin',
      isRead: readIds.has(id),
      createdAt: app.updatedAt,
    };
  });
}

function mergeNotifications(
  stored: AppNotification[],
  live: AppNotification[],
): AppNotification[] {
  const byId = new Map<string, AppNotification>();
  for (const n of stored) byId.set(n.id, n);
  for (const n of live) {
    const hasSameTitle = stored.some((s) => s.title === n.title || s.message.includes(n.message.split(' · ')[0]));
    if (!byId.has(n.id) && !(stored.length > 0 && hasSameTitle && n.id.startsWith('live-'))) {
      byId.set(n.id, n);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function NotificationBell({ role, email }: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const sync = () => {
      const readIds = readLiveReadIds();
      const local = filterNotificationsForUser(loadNotifications(), role, email);
      const localLive = deriveLiveNotifications(loadDocumentApplications(), role, email, readIds);
      setItems(mergeNotifications(local, localLive));

      void Promise.all([
        fetchNotificationsFromDb(role, email),
        fetchDocumentApplicationsFromDb(),
      ]).then(([dbList, dbApps]) => {
        if (!active) return;
        const storedMerged = new Map<string, AppNotification>();
        for (const n of [...(dbList ?? []), ...local]) storedMerged.set(n.id, n);
        const liveMerged = deriveLiveNotifications(
          dbApps ?? loadDocumentApplications(),
          role,
          email,
          readLiveReadIds(),
        );
        setItems(mergeNotifications(Array.from(storedMerged.values()), liveMerged));
      });
    };
    const timer = window.setTimeout(sync, 0);
    window.addEventListener(NOTIFICATION_CHANGE_EVENT, sync);
    window.addEventListener(WORKFLOW_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener(NOTIFICATION_CHANGE_EVENT, sync);
      window.removeEventListener(WORKFLOW_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [role, email]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleMarkAll = () => {
    const readIds = readLiveReadIds();
    for (const n of items) {
      if (n.id.startsWith('live-')) readIds.add(n.id);
    }
    saveLiveReadIds(readIds);
    markAllNotificationsRead(role, email);
    void markAllNotificationsReadInDb();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleItemClick = (n: AppNotification) => {
    if (n.id.startsWith('live-')) {
      const readIds = readLiveReadIds();
      readIds.add(n.id);
      saveLiveReadIds(readIds);
    } else {
      markNotificationRead(n.id);
      void markNotificationReadInDb(n.id);
    }
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    setOpen(false);
    router.push(n.link);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="การแจ้งเตือน"
        title="การแจ้งเตือน"
        className="btn-outline relative !h-9 !w-9 !px-0"
      >
        <Bell className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-3 right-3 top-[4.25rem] z-50 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5">
            <span className="text-xs font-extrabold text-[var(--ink)]">
              การแจ้งเตือน ({unreadCount} ยังไม่อ่าน)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                อ่านทั้งหมด
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-[var(--ink-3)]">
                ยังไม่มีการแจ้งเตือนใหม่
              </p>
            ) : (
              items.slice(0, 12).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleItemClick(n)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)] ${
                    !n.isRead ? 'bg-[var(--accent-soft)]/35' : ''
                  }`}
                >
                  <p className="text-xs font-bold text-[var(--ink)]">{n.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--ink-2)]">{n.message}</p>
                  <p className="mt-1 text-[10.5px] text-[var(--ink-3)]">
                    {new Date(n.createdAt).toLocaleString('th-TH', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

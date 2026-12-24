'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Lock, Pencil, Trash2, Unlock, X } from 'lucide-react';
import type { Profile, UserRole } from '@/lib/database.types';
import { SCITECH_MAJORS } from '@/lib/internshipMatching';
import { isTrackLockedForEmail, setTrackLockForEmail } from '@/lib/internshipWorkflow';
import { fetchTrackLockMapFromDb, setTrackLockInDb } from '@/lib/internshipWorkflowDb';
import { adminUpdateProfile, deleteProfileForAdmin } from '@/lib/profiles';

interface AdminUsersPanelProps {
  profiles: Profile[];
  loading: boolean;
  onProfilesChange: (next: Profile[]) => void;
}

const PAGE_SIZE = 10;
const ROLE_LABELS: Record<UserRole, string> = {
  student: 'นักศึกษา',
  advisor: 'อาจารย์ที่ปรึกษา',
  admin: 'เจ้าหน้าที่คณะฯ',
};

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportUsersCsv(rows: Profile[], advisorNameById: Map<string, string>) {
  const headers = ['รหัส', 'ชื่อ-นามสกุล', 'อีเมล', 'บทบาท', 'สาขาวิชา', 'อาจารย์ที่ปรึกษา'];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((p) =>
      [
        p.id,
        p.name,
        p.email,
        ROLE_LABELS[p.role] ?? p.role,
        p.major ?? '-',
        p.role === 'student' ? advisorNameById.get(p.advisor_id ?? '') ?? 'ยังไม่ได้กำหนด' : '-',
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lru-intern-users-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const INPUT_CLS =
  'h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 text-xs font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none';

export function AdminUsersPanel({ profiles, loading, onProfilesChange }: AdminUsersPanelProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'advisor'>('all');
  const [majorFilter, setMajorFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Profile | null>(null);
  const [editForm, setEditForm] = useState({ name: '', role: 'student' as UserRole, major: '', advisor_id: '', trackLocked: true });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dbLockMap, setDbLockMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    void fetchTrackLockMapFromDb().then((map) => {
      if (active) setDbLockMap(map);
    });
    return () => {
      active = false;
    };
  }, []);

  const isEmailLocked = (email: string) => {
    const key = email.trim().toLowerCase();
    return key in dbLockMap ? dbLockMap[key] : isTrackLockedForEmail(key);
  };

  const advisors = useMemo(() => profiles.filter((p) => p.role === 'advisor'), [profiles]);
  const advisorNameById = useMemo(
    () => new Map(advisors.map((a) => [a.id, a.name])),
    [advisors],
  );

  const visibleProfiles = useMemo(() => profiles.filter((p) => p.role !== 'admin'), [profiles]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return visibleProfiles.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (majorFilter !== 'all' && (p.major ?? '') !== majorFilter) return false;
      if (!kw) return true;
      return (
        p.name.toLowerCase().includes(kw) ||
        p.email.toLowerCase().includes(kw) ||
        (p.major ?? '').toLowerCase().includes(kw)
      );
    });
  }, [visibleProfiles, search, roleFilter, majorFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openEdit = (profile: Profile) => {
    setEditForm({
      name: profile.name,
      role: profile.role,
      major: profile.major && profile.major !== '-' ? profile.major : SCITECH_MAJORS[0],
      advisor_id: profile.advisor_id ?? '',
      trackLocked: isEmailLocked(profile.email),
    });
    setEditError(null);
    setEditing(profile);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    if (!editForm.name.trim()) {
      setEditError('กรุณากรอกชื่อ-นามสกุล');
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      const nextName = editForm.name.trim();
      const nextMajor = editForm.major.trim() || null;
      const nextAdvisorId = editForm.role === 'student' ? editForm.advisor_id || null : null;
      await adminUpdateProfile(editing.id, {
        name: nextName,
        institution: editing.institution ?? 'มหาวิทยาลัยราชภัฏเลย',
        faculty: editing.faculty ?? 'คณะวิทยาศาสตร์และเทคโนโลยี',
        major: nextMajor,
        advisor_id: nextAdvisorId,
        user_status: editing.user_status ?? null,
        role: editForm.role,
      });
      if (editForm.role === 'student') {
        setTrackLockForEmail(editing.email, editForm.trackLocked);
        setDbLockMap((prev) => ({ ...prev, [editing.email.trim().toLowerCase()]: editForm.trackLocked }));
        void setTrackLockInDb(editing.id, editForm.trackLocked, { major: nextMajor ?? undefined });
      }
      onProfilesChange(
        profiles.map((p) =>
          p.id === editing.id
            ? { ...p, name: nextName, role: editForm.role, major: nextMajor, advisor_id: nextAdvisorId }
            : p,
        ),
      );
      setEditing(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    } finally {
      setEditBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setActionError(null);
    try {
      await deleteProfileForAdmin(deleting.id);
      onProfilesChange(profiles.filter((p) => p.id !== deleting.id));
      setDeleting(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ลบผู้ใช้งานไม่สำเร็จ');
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--ink)]">ผู้ใช้งาน &amp; อาจารย์ที่ปรึกษา</h2>
          <p className="mt-0.5 text-xs text-[var(--ink-2)]">
            แสดง {filtered.length} รายการ จากทั้งหมด {visibleProfiles.length} บัญชี · อาจารย์ที่ปรึกษา {advisors.length} ท่าน
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportUsersCsv(filtered, advisorNameById)}
          disabled={loading || filtered.length === 0}
          className="btn-outline !h-9 !px-3.5 !text-xs disabled:opacity-45"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          ส่งออก CSV
        </button>
      </div>

      {actionError && (
        <div className="mt-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger-text)]">
          {actionError}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="ค้นหาชื่อ อีเมล หรือสาขาวิชา..."
          className={`${INPUT_CLS} min-w-[220px] flex-1`}
        />
        <select
          value={majorFilter}
          onChange={(e) => { setMajorFilter(e.target.value); setPage(1); }}
          className={INPUT_CLS}
        >
          <option value="all">ทุกสาขาวิชา</option>
          {SCITECH_MAJORS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <div className="seg-control">
          {([['all', 'ทุกบทบาท'], ['student', 'นักศึกษา'], ['advisor', 'อาจารย์']] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              data-active={roleFilter === key ? 'true' : 'false'}
              onClick={() => { setRoleFilter(key); setPage(1); }}
              className="seg-btn !h-8 !px-3 !text-xs"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] tracking-wide text-[var(--ink-2)]">
            <tr>
              <th className="px-4 py-2.5 font-bold">ชื่อ - นามสกุล</th>
              <th className="px-4 py-2.5 font-bold">บทบาท</th>
              <th className="px-4 py-2.5 font-bold">สาขาวิชา</th>
              <th className="px-4 py-2.5 font-bold">อาจารย์ที่ปรึกษา</th>
              <th className="px-4 py-2.5 text-right font-bold">การจัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-[var(--ink-3)]">กำลังโหลดรายชื่อผู้ใช้...</td></tr>
            ) : pageRows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-[var(--ink-3)]">ไม่พบข้อมูลผู้ใช้ที่ตรงกับเงื่อนไข</td></tr>
            ) : (
              pageRows.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--bg-subtle)]">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--ink)]">{p.name}</p>
                    <p className="text-[var(--ink-3)]">{p.email}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${p.role === 'advisor' ? 'badge-amber' : 'badge-cobalt'}`}>
                        {ROLE_LABELS[p.role] ?? p.role}
                      </span>
                      {p.role === 'student' && isEmailLocked(p.email) && (
                        <span className="badge-amber inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />ล็อกฝึกงาน
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[var(--ink-2)]">{p.major || '-'}</td>
                  <td className="px-4 py-3 text-[var(--ink-2)]">
                    {p.role === 'advisor' ? '-' : advisorNameById.get(p.advisor_id ?? '') || 'ยังไม่ได้กำหนด'}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(p)} className="btn-outline !h-8 !px-2.5 !text-[11px]">
                        <Pencil className="h-3 w-3" />แก้ไข
                      </button>
                      <button type="button" onClick={() => setDeleting(p)} className="inline-flex h-8 items-center gap-1 rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2.5 text-[11px] font-bold text-[var(--danger-text)] hover:opacity-85">
                        <Trash2 className="h-3 w-3" />ลบ
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-[var(--ink-2)]">
          <span>หน้า {currentPage} / {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={currentPage <= 1} onClick={() => setPage((v) => v - 1)} className="btn-outline !h-8 !px-3 !text-xs disabled:opacity-40">ก่อนหน้า</button>
            <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage((v) => v + 1)} className="btn-outline !h-8 !px-3 !text-xs disabled:opacity-40">ถัดไป</button>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div onClick={() => setEditing(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="text-base font-extrabold text-[var(--ink)]">แก้ไขข้อมูลผู้ใช้</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1 text-[var(--ink-3)] hover:bg-[var(--bg-subtle)]"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 space-y-3.5 text-xs">
              <label className="block">
                <span className="mb-1 block font-bold text-[var(--ink-2)]">ชื่อ - นามสกุล</span>
                <input type="text" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className={`${INPUT_CLS} h-10 w-full`} />
              </label>
              <label className="block">
                <span className="mb-1 block font-bold text-[var(--ink-2)]">บทบาท</span>
                <select value={editForm.role} onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value as UserRole }))} className={`${INPUT_CLS} h-10 w-full`}>
                  <option value="student">นักศึกษา</option>
                  <option value="advisor">อาจารย์ที่ปรึกษา</option>
                  <option value="admin">เจ้าหน้าที่คณะฯ (Admin)</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-bold text-[var(--ink-2)]">สาขาวิชา / สังกัด</span>
                {editForm.role === 'student' ? (
                  <select value={editForm.major} onChange={(e) => setEditForm((f) => ({ ...f, major: e.target.value }))} className={`${INPUT_CLS} h-10 w-full`}>
                    {SCITECH_MAJORS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                ) : (
                  <input type="text" value={editForm.major} onChange={(e) => setEditForm((f) => ({ ...f, major: e.target.value }))} className={`${INPUT_CLS} h-10 w-full`} />
                )}
              </label>
              {editForm.role === 'student' && (
                <>
                  <label className="block">
                    <span className="mb-1 block font-bold text-[var(--ink-2)]">อาจารย์ที่ปรึกษา</span>
                    <select value={editForm.advisor_id} onChange={(e) => setEditForm((f) => ({ ...f, advisor_id: e.target.value }))} className={`${INPUT_CLS} h-10 w-full`}>
                      <option value="">ยังไม่ได้กำหนด</option>
                      {advisors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </label>
                  <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5">
                    <div>
                      <p className="font-bold text-[var(--ink)]">ล็อกประเภทการฝึก (ฝึกงาน / สหกิจ)</p>
                      <p className="text-[11px] text-[var(--ink-3)]">ปลดล็อกได้เฉพาะเจ้าหน้าที่กรณี นศ. กดเลือกผิด</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditForm((f) => ({ ...f, trackLocked: !f.trackLocked }))}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold ${editForm.trackLocked ? 'border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-text)]' : 'border-[var(--verified-border)] bg-[var(--verified-bg)] text-[var(--verified-text)]'}`}
                    >
                      {editForm.trackLocked ? <><Lock className="h-3 w-3" />ล็อกอยู่</> : <><Unlock className="h-3 w-3" />ปลดล็อกแล้ว</>}
                    </button>
                  </div>
                </>
              )}
              {editError && <p className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 font-semibold text-[var(--danger-text)]">{editError}</p>}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline !h-9 !px-4 !text-xs">ยกเลิก</button>
              <button type="button" onClick={() => void handleSaveEdit()} disabled={editBusy} className="btn-brand !h-9 !px-5 !text-xs">{editBusy ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {deleting && (
        <div onClick={() => setDeleting(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)]">
            <h3 className="text-base font-extrabold text-[var(--ink)]">ยืนยันการลบผู้ใช้</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-2)]">ต้องการลบบัญชี <strong className="text-[var(--ink)]">{deleting.name}</strong> ({deleting.email}) ออกจากระบบหรือไม่?</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleting(null)} className="btn-outline !h-9 !px-4 !text-xs">ยกเลิก</button>
              <button type="button" onClick={() => void handleConfirmDelete()} className="inline-flex h-9 items-center rounded-[10px] bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700">ลบบัญชี</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

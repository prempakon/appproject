'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResultModal from '../components/ResultModal';
import { AcademicSummaryPanel } from '@/components/AcademicSummaryPanel';
import { PortfolioInspectModal } from '@/components/PortfolioInspectModal';
import { WARM_CARD_SURFACE } from '@/components/WarmRibbonAccent';
import { listJobCategories } from '@/lib/jobs';
import type { AdvisorDirectoryItem } from '@/lib/academic';
import {
  buildStudentOverviewRows,
  type StudentAnalysisHistoryItem,
  type StudentOverviewRow,
  type StudentPortfolioFile,
} from '@/lib/advisorData';
import { USER_STATUS_OPTIONS, type UserRole, type UserStatus } from '@/lib/database.types';

const PAGE_SIZE = 8;

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadStudentsCsv(rows: StudentOverviewRow[]) {
  const headers = [
    'รหัสผู้ใช้',
    'ชื่อ-นามสกุล',
    'อีเมล',
    'บทบาท',
    'กลุ่มผู้ใช้',
    'สถานศึกษา/องค์กร',
    'สาขาวิชา/สายงาน',
    'อาจารย์ที่ปรึกษา',
    'สายอาชีพที่ AI แนะนำ',
    'ทักษะที่พบ',
    'จำนวนผลงาน',
    'สถานะ',
    'อัปโหลดล่าสุด',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.name,
        r.email,
        r.role === 'advisor' ? 'อาจารย์ที่ปรึกษา' : 'นักศึกษา/ผู้ใช้งาน',
        r.userStatus ?? '-',
        r.institution ?? '-',
        r.major ?? '-',
        r.advisorName ?? '-',
        r.careerTh,
        r.skills.join(' | '),
        String(r.files),
        r.status === 'analyzed' ? 'วิเคราะห์แล้ว' : 'รอวิเคราะห์',
        r.latestUpload,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lru-portfolio-users-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminDashboard() {
  const router = useRouter();

  const [rows, setRows] = useState<StudentOverviewRow[]>([]);
  const [analyzedIds, setAnalyzedIds] = useState<string[]>([]);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'advisor'>('all');
  const [majorFilter, setMajorFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [careerFilter, setCareerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'analyzed' | 'pending'>('all');
  const [page, setPage] = useState(1);

  const [viewing, setViewing] = useState<StudentOverviewRow | null>(null);
  const [historyDetail, setHistoryDetail] = useState<StudentAnalysisHistoryItem | null>(null);
  const [deleting, setDeleting] = useState<StudentOverviewRow | null>(null);
  const [editing, setEditing] = useState<StudentOverviewRow | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    institution: string;
    major: string;
    advisor_id: string;
    user_status: UserStatus;
    role: UserRole;
  }>({
    name: '',
    institution: '',
    major: '',
    advisor_id: '',
    user_status: USER_STATUS_OPTIONS[0].value,
    role: 'student',
  });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [jobCategories, setJobCategories] = useState<{ id: string; name: string }[]>([]);
  const [authChecking, setAuthChecking] = useState(true);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { requireAdminSession } = await import('@/lib/auth');
        const session = await requireAdminSession();
        if (cancelled) return;
        if (!session) {
          localStorage.removeItem('userRole');
          router.replace('/login');
          return;
        }
        setAuthChecking(false);

        const [{ listProfilesForAdmin }, categories] = await Promise.all([
          import('@/lib/profiles'),
          listJobCategories().catch(() => []),
        ]);
        const adminData = await listProfilesForAdmin();
        if (cancelled) return;

        setJobCategories(categories.map((c) => ({ id: c.id, name: c.name })));
        setAnalyzedIds(adminData.analyses.map((a) => a.portfolio_id));

        const mapped = buildStudentOverviewRows({
          profiles: adminData.profiles,
          portfolios: adminData.portfolios,
          analyses: adminData.analyses,
          includeAdvisorsInRows: true,
        });
        if (!cancelled) {
          setRows(mapped);
          setLoadingData(false);
        }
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

    return () => {
      cancelled = true;
    };
  }, [router]);

  const advisorsList: AdvisorDirectoryItem[] = useMemo(
    () =>
      rows
        .filter((r) => r.role === 'advisor')
        .map((r) => ({
          id: r.userId,
          name: r.name,
          email: r.email,
          faculty: null,
          major: r.major,
        })),
    [rows],
  );

  const openEdit = (row: StudentOverviewRow) => {
    setViewing(null);
    setEditForm({
      name: row.name,
      institution: row.institution ?? '',
      major: row.major && row.major !== '-' ? row.major : '',
      advisor_id: row.advisorId ?? '',
      user_status: row.userStatus ?? USER_STATUS_OPTIONS[0].value,
      role: row.role,
    });
    setEditError(null);
    setEditing(row);
  };

  const saveEdit = async () => {
    if (!editing) return;
    if (!editForm.name.trim()) {
      setEditError('กรุณากรอกชื่อ-นามสกุล');
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      const { adminUpdateProfile } = await import('@/lib/profiles');
      const nextName = editForm.name.trim();
      const nextInstitution = editForm.institution.trim() || null;
      const nextMajor = editForm.major.trim() || null;
      const nextAdvisorId = editForm.role === 'student' ? editForm.advisor_id || null : null;
      const nextAdvisorName = advisorsList.find((a) => a.id === nextAdvisorId)?.name ?? null;

      await adminUpdateProfile(editing.userId, {
        name: nextName,
        institution: nextInstitution,
        major: nextMajor,
        advisor_id: nextAdvisorId,
        user_status: editForm.user_status,
        role: editForm.role,
      });

      setRows((prev) =>
        editForm.role === 'admin'
          ? prev.filter((r) => r.id !== editing.id)
          : prev.map((r) =>
              r.id === editing.id
                ? {
                    ...r,
                    name: nextName,
                    institution: nextInstitution,
                    major: nextMajor,
                    advisorId: nextAdvisorId,
                    advisorName: nextAdvisorName,
                    userStatus: editForm.user_status,
                    role: editForm.role,
                  }
                : r,
            ),
      );
      setEditing(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setEditBusy(false);
    }
  };

  const handlePortfolioChanged = (
    studentUserId: string,
    updater: (files: StudentPortfolioFile[]) => StudentPortfolioFile[],
  ) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.userId !== studentUserId) return r;
        const nextFiles = updater(r.realFiles);
        return { ...r, realFiles: nextFiles, files: nextFiles.length };
      }),
    );
    setViewing((prev) => {
      if (!prev || prev.userId !== studentUserId) return prev;
      const nextFiles = updater(prev.realFiles);
      return { ...prev, realFiles: nextFiles, files: nextFiles.length };
    });
  };

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (roleFilter !== 'all' && row.role !== roleFilter) return false;
      const rowMajor = row.major && row.major.trim() && row.major !== '-' ? row.major.trim() : 'ยังไม่ระบุสาขา/สายงาน';
      if (majorFilter !== 'all' && rowMajor !== majorFilter) return false;
      if (userStatusFilter !== 'all' && row.userStatus !== userStatusFilter) return false;

      const matchKeyword =
        !keyword ||
        row.name.toLowerCase().includes(keyword) ||
        row.id.toLowerCase().includes(keyword) ||
        row.email.toLowerCase().includes(keyword) ||
        (row.major ?? '').toLowerCase().includes(keyword);
      const rowCategory = row.latestAnalysis?.recommended_role || row.careerTh || '';
      const matchCareer = careerFilter === 'all' || rowCategory === careerFilter;
      const matchStatus = statusFilter === 'all' || row.status === statusFilter;
      return matchKeyword && matchCareer && matchStatus;
    });
  }, [rows, search, roleFilter, majorFilter, userStatusFilter, careerFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setMajorFilter('all');
    setUserStatusFilter('all');
    setCareerFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      const { deleteProfileForAdmin } = await import('@/lib/profiles');
      await deleteProfileForAdmin(deleting.userId);
      setRows((prev) => prev.filter((row) => row.id !== deleting.id));
      setDeleting(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ลบข้อมูลผู้ใช้ไม่สำเร็จ');
    }
  };

  if (authChecking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-mesh">
        <p className="animate-pulse text-sm font-bold text-slate-600">กำลังตรวจสอบสิทธิ์ผู้ดูแลระบบ...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-mesh font-sans text-slate-800">
      <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-8 md:px-8">
        {loadError && (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
            ⚠ {loadError}
          </p>
        )}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-xs font-bold text-blue-700">
              ระบบผู้ดูแลระบบ (Administrator)
            </span>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900">
              จัดการข้อมูลผู้ใช้งาน แฟ้มสะสมผลงาน และรายงานสรุป
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadStudentsCsv(filtered)}
              disabled={loadingData || filtered.length === 0}
              className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-extrabold text-slate-800 shadow-sm transition-colors hover:border-blue-400 hover:text-blue-700 disabled:opacity-40"
            >
              ส่งออกตาราง CSV
            </button>
          </div>
        </div>

        <AcademicSummaryPanel
          title="สรุปข้อมูลผลงาน ทักษะ และสายอาชีพตามสาขาวิชา / สายงาน"
          subtitle="เลือกกรองตามสาขาวิชาหรือสายงานเพื่อดูสถิติเชิงลึก และส่งออกรายงานสรุปเป็นไฟล์ PDF ได้ทันที"
          rows={rows}
          selectedMajor={majorFilter}
          onSelectMajor={(m) => {
            setMajorFilter(m);
            setPage(1);
          }}
          pdfFilenamePrefix="admin-portfolio-summary"
        />

        <section className={`space-y-4 rounded-3xl p-6 ${WARM_CARD_SURFACE}`}>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black text-slate-900">รายชื่อผู้ใช้งานและอาจารย์ที่ปรึกษา</h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                แสดง {filtered.length} รายการ จากทั้งหมด {rows.length} บัญชี · อาจารย์ที่ปรึกษา {advisorsList.length} ท่าน
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'ทุกบทบาท'],
                  ['student', 'นักศึกษา / ผู้ใช้งาน'],
                  ['advisor', 'อาจารย์ที่ปรึกษา'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRoleFilter(key);
                    setPage(1);
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors ${
                    roleFilter === key
                      ? 'bg-[#141418] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ค้นหาชื่อ รหัส อีเมล หรือสาขา/สายงาน..."
              className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold outline-none focus:border-blue-500"
            />
            <select
              value={userStatusFilter}
              onChange={(e) => {
                setUserStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold outline-none focus:border-blue-500"
            >
              <option value="all">ทุกกลุ่มผู้ใช้</option>
              {USER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={careerFilter}
              onChange={(e) => {
                setCareerFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold outline-none focus:border-blue-500"
            >
              <option value="all">ทุกหมวดสายอาชีพ</option>
              {jobCategories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'analyzed' | 'pending');
                setPage(1);
              }}
              className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold outline-none focus:border-blue-500"
            >
              <option value="all">ทุกสถานะผลวิเคราะห์</option>
              <option value="analyzed">วิเคราะห์แล้ว</option>
              <option value="pending">รอวิเคราะห์</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-100 bg-slate-50">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">ชื่อ - นามสกุล</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">บทบาท</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">สาขาวิชา / สายงาน</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">อาจารย์ที่ปรึกษา</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">ผลงาน & สายอาชีพ</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">การจัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingData ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-xs font-bold text-slate-400">
                        กำลังโหลดข้อมูลผู้ใช้...
                      </td>
                    </tr>
                  ) : pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <p className="text-sm font-bold text-slate-500">ไม่พบข้อมูลที่ตรงกับตัวกรอง</p>
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-2 text-xs font-extrabold text-blue-600 hover:underline"
                        >
                          ล้างตัวกรองทั้งหมด
                        </button>
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row) => (
                      <tr key={row.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="text-sm font-extrabold text-slate-900">{row.name}</p>
                          <p className="text-xs text-slate-400">{row.email}</p>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                              row.role === 'advisor'
                                ? 'bg-violet-100 text-violet-800'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {row.role === 'advisor' ? 'อาจารย์ที่ปรึกษา' : row.userStatus || 'ผู้ใช้งาน'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <p className="font-bold text-slate-800">{row.major || '-'}</p>
                          <p className="text-slate-500">{row.institution || '-'}</p>
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold text-slate-700">
                          {row.role === 'advisor' ? '-' : row.advisorName || 'ยังไม่ได้กำหนด'}
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <p className="font-bold text-slate-800">{row.careerTh}</p>
                          <p className="text-slate-400">{row.files} ผลงาน · อัปเดต {row.latestUpload}</p>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setViewing(row)}
                              className="rounded-full bg-[#141418] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#27272F]"
                            >
                              ดูพอร์ต
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(row)}
                              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(row)}
                              className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-extrabold text-red-600 hover:bg-red-50"
                            >
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
              <p className="text-xs font-semibold text-slate-500">
                หน้า {currentPage} จาก {totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40"
                >
                  ก่อนหน้า
                </button>
                <button
                  type="button"
                  onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40"
                >
                  ถัดไป
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <PortfolioInspectModal
        student={viewing}
        analyzedIds={analyzedIds}
        canManagePortfolio
        canEditProfile
        onClose={() => setViewing(null)}
        onEditProfile={openEdit}
        onSelectHistory={(item) => setHistoryDetail(item)}
        onPortfolioChanged={handlePortfolioChanged}
      />

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-[2rem] bg-white shadow-2xl">
            <div className="border-b border-slate-100 px-6 py-5">
              <h3 className="text-lg font-black text-slate-900">แก้ไขข้อมูลผู้ใช้และสิทธิ์</h3>
              <p className="mt-0.5 text-xs font-medium text-slate-400">
                {editing.id} · {editing.email}
              </p>
            </div>

            <div className="space-y-3.5 px-6 py-5">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-slate-700">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">บทบาทในระบบ</label>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value as UserRole }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                  >
                    <option value="student">นักศึกษา / ผู้ใช้งาน</option>
                    <option value="advisor">อาจารย์ที่ปรึกษา</option>
                    <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">กลุ่มสถานะผู้ใช้</label>
                  <select
                    value={editForm.user_status}
                    onChange={(e) => setEditForm((p) => ({ ...p, user_status: e.target.value as UserStatus }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                  >
                    {USER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">สถานศึกษา / องค์กร</label>
                  <input
                    type="text"
                    value={editForm.institution}
                    onChange={(e) => setEditForm((p) => ({ ...p, institution: e.target.value }))}
                    placeholder="เช่น มหาวิทยาลัย หรือ บริษัท"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">สาขาวิชา / สายงาน</label>
                  <input
                    type="text"
                    value={editForm.major}
                    onChange={(e) => setEditForm((p) => ({ ...p, major: e.target.value }))}
                    placeholder="เช่น วิทยาการคอมพิวเตอร์, การตลาด"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              {editForm.role === 'student' && (
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">อาจารย์ที่ปรึกษา (ถ้ามี)</label>
                  <select
                    value={editForm.advisor_id}
                    onChange={(e) => setEditForm((p) => ({ ...p, advisor_id: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                  >
                    <option value="">-- ยังไม่ได้กำหนดอาจารย์ที่ปรึกษา --</option>
                    {advisorsList.map((adv) => (
                      <option key={adv.id} value={adv.id}>
                        {adv.name} ({adv.major || adv.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  ⚠ {editError}
                </p>
              )}
            </div>

            <div className="flex gap-3 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                disabled={editBusy}
                className="flex-1 rounded-full border border-slate-200 py-2.5 text-sm font-extrabold text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void saveEdit()}
                disabled={editBusy}
                className="flex-1 rounded-full bg-[#141418] py-2.5 text-sm font-extrabold text-white hover:bg-[#27272F] disabled:opacity-60"
              >
                {editBusy ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
              </button>
            </div>
          </div>
        </div>
      )}

      {historyDetail && (
        <ResultModal
          isOpen
          onClose={() => setHistoryDetail(null)}
          files={[new File([''], historyDetail.portfolioTitle, { type: 'image/jpeg' })]}
          analyzedAt={historyDetail.analyzedLabel}
          analysis={{
            skills: historyDetail.skills,
            career: historyDetail.career,
            accuracy: historyDetail.accuracy,
            technical: historyDetail.technical,
            soft: historyDetail.soft,
            management: historyDetail.management,
            recommendations: historyDetail.recommendations,
            warnings: historyDetail.warnings,
            rawInput: historyDetail.rawInput,
            textWarning: null,
          }}
        />
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[2rem] bg-white p-6 text-center shadow-2xl">
            <h3 className="text-lg font-black text-slate-900">ยืนยันการลบบัญชีผู้ใช้?</h3>
            <p className="mt-2 text-sm text-slate-500">
              {deleting.name} ({deleting.id}) และข้อมูลแฟ้มสะสมผลงานจะถูกลบออกจากระบบ
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="flex-1 rounded-full border border-slate-200 py-2.5 text-sm font-extrabold text-slate-600"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-extrabold text-white hover:bg-red-700"
              >
                ยืนยันลบ
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

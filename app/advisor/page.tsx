'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Download, Phone, RotateCcw, UserCheck } from 'lucide-react';
import { requireAdvisorSession } from '@/lib/auth';
import { listAdvisorDashboardData, type StudentOverviewRow } from '@/lib/advisorData';
import {
  DOC_STATUS_META,
  WORKFLOW_CHANGE_EVENT,
  loadDocumentApplications,
  pushNotification,
  saveDocumentApplications,
  type DocumentApplication,
} from '@/lib/internshipWorkflow';
import {
  fetchDocumentApplicationsFromDb,
  insertNotificationToDb,
  upsertDocumentApplicationToDb,
} from '@/lib/internshipWorkflowDb';

type AdvisorInternshipFilter = 'all' | 'need_help' | 'accepted';

const PLACED_STATUSES = new Set(['acceptance_uploaded', 'referral_ready', 'in_progress', 'completed']);
const IN_PROGRESS_STATUSES = new Set(['submitted', 'needs_revision', 'dept_approved', 'request_letter_ready']);

function renderRealStatusBadge(app?: DocumentApplication) {
  if (!app) return <span className="badge-danger rounded-md px-2.5 py-0.5 text-xs font-semibold">ยังไม่เริ่มยื่น</span>;
  const meta = DOC_STATUS_META[app.status];
  const cls =
    meta.tone === 'verified' ? 'badge-verified'
      : meta.tone === 'amber' ? 'badge-amber'
        : meta.tone === 'danger' ? 'badge-danger'
          : 'badge-cobalt';
  return <span className={`${cls} rounded-md px-2.5 py-0.5 text-xs font-semibold`}>{meta.label}</span>;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadAdviseesCsv(
  rows: StudentOverviewRow[],
  appByEmail: Map<string, DocumentApplication>,
) {
  const headers = ['ชื่อ-นามสกุล', 'อีเมล', 'สาขาวิชา', 'สถานะใบสมัครจริง', 'สถานประกอบการที่ยื่น'];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => {
      const app = appByEmail.get(r.email.toLowerCase());
      return [r.name, r.email, r.major || '-', app ? DOC_STATUS_META[app.status].label : 'ยังไม่เริ่มยื่น', app ? `${app.organizationName} (รอบที่ ${app.roundNumber})` : '-'].map(escapeCsvCell).join(',');
    }),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `advisor-advisees-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdvisorPage() {
  const router = useRouter();
  const [advisorName, setAdvisorName] = useState('');
  const [advisees, setAdvisees] = useState<StudentOverviewRow[]>([]);
  const [docApps, setDocApps] = useState<DocumentApplication[]>([]);
  const [revisionInputs, setRevisionInputs] = useState<Record<string, string>>({});
  const [supervisionInputs, setSupervisionInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AdvisorInternshipFilter>('all');

  useEffect(() => {
    let active = true;
    const syncApps = () => setDocApps(loadDocumentApplications());
    const t = window.setTimeout(syncApps, 0);
    window.addEventListener(WORKFLOW_CHANGE_EVENT, syncApps);

    async function load() {
      try {
        const session = await requireAdvisorSession();
        if (!active) return;
        if (!session) {
          router.replace('/login');
          return;
        }
        setAdvisorName(session.profile.name || session.profile.email);
        const data = await listAdvisorDashboardData(session.userId);
        if (!active) return;
        setAdvisees(data.advisees);
        const dbApps = await fetchDocumentApplicationsFromDb();
        if (active && dbApps) setDocApps(dbApps);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'โหลดข้อมูลอาจารย์ที่ปรึกษาไม่สำเร็จ');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      window.clearTimeout(t);
      window.removeEventListener(WORKFLOW_CHANGE_EVENT, syncApps);
    };
  }, [router]);

  const handleDeptApprove = (app: DocumentApplication) => {
    const updatedApp: DocumentApplication = { ...app, status: 'dept_approved', revisionNote: undefined, updatedAt: new Date().toISOString() };
    const next = docApps.map((a) => (a.id === app.id ? updatedApp : a));
    saveDocumentApplications(next);
    setDocApps(next);
    void upsertDocumentApplicationToDb(updatedApp);
    const nAdm = { targetRole: 'admin' as const, title: 'สาขาอนุมัติใบสมัครส่งต่อคณะแล้ว', message: `${app.studentName} (${app.organizationName}) รอออกหนังสือขอฝึก`, link: '/admin' };
    const nStu = { targetRole: 'student' as const, targetEmail: app.studentEmail, title: 'สาขาตรวจสอบใบสมัครผ่านแล้ว', message: `ใบสมัคร ${app.organizationName} ถูกส่งต่อให้ศูนย์ฝึกฯ ออกหนังสือขอฝึกแล้ว`, link: '/applications' };
    pushNotification(nAdm);
    pushNotification(nStu);
    void insertNotificationToDb(nAdm);
    void insertNotificationToDb(nStu);
  };

  const handleReturnRevision = (app: DocumentApplication) => {
    const note = (revisionInputs[app.id] || '').trim() || 'กรุณาตรวจสอบเอกสารแนบและเซ็นรับรองสำเนาถูกต้องให้ครบถ้วน';
    const updatedApp: DocumentApplication = { ...app, status: 'needs_revision', revisionNote: note, updatedAt: new Date().toISOString() };
    const next = docApps.map((a) => (a.id === app.id ? updatedApp : a));
    saveDocumentApplications(next);
    setDocApps(next);
    void upsertDocumentApplicationToDb(updatedApp);
    const nStu = { targetRole: 'student' as const, targetEmail: app.studentEmail, title: 'เอกสารถูกส่งกลับแก้ไข', message: `${app.organizationName}: ${note}`, link: '/applications' };
    pushNotification(nStu, { toEmail: app.studentEmail, eventType: 'revision' });
    void insertNotificationToDb(nStu);
  };

  const handleSaveSupervision = (app: DocumentApplication) => {
    const note = (supervisionInputs[app.id] ?? app.supervisionNote ?? '').trim();
    if (!note) return;
    const updatedApp: DocumentApplication = { ...app, supervisionNote: note, updatedAt: new Date().toISOString() };
    const next = docApps.map((a) => (a.id === app.id ? updatedApp : a));
    saveDocumentApplications(next);
    setDocApps(next);
    void upsertDocumentApplicationToDb(updatedApp);
    const nStu = { targetRole: 'student' as const, targetEmail: app.studentEmail, title: 'อาจารย์บันทึกข้อมูลนิเทศก์แล้ว', message: note, link: '/applications' };
    pushNotification(nStu, { toEmail: app.studentEmail, eventType: 'supervision' });
    void insertNotificationToDb(nStu);
  };

  const latestAppByEmail = useMemo(() => {
    const map = new Map<string, DocumentApplication>();
    for (const app of docApps) {
      const key = app.studentEmail.toLowerCase();
      const prev = map.get(key);
      if (!prev || app.roundNumber > prev.roundNumber) map.set(key, app);
    }
    return map;
  }, [docApps]);

  const kpis = useMemo(() => {
    let accepted = 0;
    let inProgress = 0;
    let needFollowUp = 0;
    for (const s of advisees) {
      const st = latestAppByEmail.get(s.email.toLowerCase())?.status;
      if (st && PLACED_STATUSES.has(st)) accepted += 1;
      else if (st && IN_PROGRESS_STATUSES.has(st)) inProgress += 1;
      else needFollowUp += 1;
    }
    return { total: advisees.length, accepted, inProgress, needFollowUp };
  }, [advisees, latestAppByEmail]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return advisees.filter((row) => {
      const st = latestAppByEmail.get(row.email.toLowerCase())?.status;
      const isPlaced = Boolean(st && PLACED_STATUSES.has(st));
      if (filter === 'accepted' && !isPlaced) return false;
      if (filter === 'need_help' && isPlaced) return false;
      if (!kw) return true;
      return row.name.toLowerCase().includes(kw) || row.email.toLowerCase().includes(kw) || (row.major ?? '').toLowerCase().includes(kw);
    });
  }, [advisees, latestAppByEmail, filter, search]);

  if (loading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[var(--bg-canvas)] p-6">
        <p className="animate-pulse text-sm font-bold text-[var(--ink-2)]">กำลังโหลดข้อมูลนักศึกษาในความรับผิดชอบ...</p>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--bg-canvas)] text-[var(--ink)]">
      <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-7 md:px-6">
        <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
          <div>
            <span className="badge-cobalt inline-flex rounded-full px-3 py-1 text-xs font-bold">อาจารย์ที่ปรึกษา / ผู้รับผิดชอบสาขา</span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">ติดตามสถานะฝึกงาน &amp; นิเทศก์ — {advisorName}</h1>
            <p className="mt-1 text-sm text-[var(--ink-2)]">ตรวจสอบใบสมัครของสาขา ติดตามนักศึกษาที่ถูกปฏิเสธ/ยื่นรอบ 2 และดูข้อมูลติดต่อพี่เลี้ยงเพื่อนัดนิเทศก์</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="seg-control">
              {([['all', `ทั้งหมด (${kpis.total})`], ['need_help', `ยังไม่ได้ที่ฝึก (${kpis.total - kpis.accepted})`], ['accepted', `ได้แล้ว (${kpis.accepted})`]] as const).map(([key, label]) => (
                <button key={key} type="button" data-active={filter === key ? 'true' : 'false'} onClick={() => setFilter(key)} className="seg-btn !text-xs">{label}</button>
              ))}
            </div>
            <button type="button" onClick={() => downloadAdviseesCsv(filtered, latestAppByEmail)} disabled={filtered.length === 0} className="btn-outline !h-9 !px-3.5 !text-xs disabled:opacity-45">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />ส่งออก CSV
            </button>
          </div>
        </header>

        {error && <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-bold text-[var(--danger-text)]">{error}</div>}

        <section className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"><p className="text-xs font-semibold text-[var(--ink-2)]">นักศึกษาในที่ปรึกษา</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{kpis.total}</p></div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"><p className="text-xs font-semibold text-[var(--ink-2)]">ได้สถานประกอบการแล้ว</p><p className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--verified-text)]">{kpis.accepted}</p></div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"><p className="text-xs font-semibold text-[var(--ink-2)]">อยู่ระหว่างดำเนินการ</p><p className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--amber-text)]">{kpis.inProgress}</p></div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"><p className="text-xs font-semibold text-[var(--ink-2)]">ยังไม่ยื่น / รอยื่นรอบใหม่</p><p className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--danger-text)]">{kpis.needFollowUp}</p></div>
        </section>

        {/* Department Review & Private Mentor Supervision Queue */}
        {docApps.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
            <h2 className="text-lg font-bold text-[var(--ink)]">คิวตรวจใบสมัครสาขา &amp; ข้อมูลพี่เลี้ยงสำหรับนิเทศก์ ({docApps.length})</h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {docApps.map((app) => (
                <div key={app.id} className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[var(--ink)]">{app.studentName}</p>
                      <p className="text-[var(--ink-2)]">{app.organizationName} · สาขา{app.major}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {app.roundNumber > 1 && <span className="badge-amber rounded-md px-2 py-0.5 text-[11px] font-bold">ยื่นรอบที่ {app.roundNumber}</span>}
                      <span className="badge-cobalt rounded-md px-2 py-0.5 text-[11px] font-bold">{DOC_STATUS_META[app.status].label}</span>
                    </div>
                  </div>
                  {(app.attachments.idCardUrl || app.attachments.transcriptUrl || app.attachments.resumeUrl || app.acceptanceProofUrl || app.postDocUrl) && (
                    <div className="flex flex-wrap gap-2">
                      {app.attachments.idCardUrl && <a href={app.attachments.idCardUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--accent)] hover:underline">สำเนาบัตร ปชช. ↗</a>}
                      {app.attachments.transcriptUrl && <a href={app.attachments.transcriptUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--accent)] hover:underline">ใบเกรด ↗</a>}
                      {app.attachments.resumeUrl && <a href={app.attachments.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--accent)] hover:underline">เรซูเม่ ↗</a>}
                      {app.acceptanceProofUrl && <a href={app.acceptanceProofUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--verified-text)] hover:underline">ใบตอบรับ ↗</a>}
                      {app.postDocUrl && <a href={app.postDocUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--verified-text)] hover:underline">เอกสารหลังฝึก ↗</a>}
                    </div>
                  )}
                  {app.mentor?.name && (
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
                      <p className="flex items-center gap-1.5 font-bold text-[var(--ink)]"><UserCheck className="h-3.5 w-3.5 text-[var(--accent)]" />พี่เลี้ยง (PDPA ภายใน): {app.mentor.name} ({app.mentor.position || '-'})</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[var(--ink-2)]"><Phone className="h-3 w-3" />{app.mentor.phone || '-'} · {app.mentor.email || '-'}{app.mentor.lineId ? ` · LINE: ${app.mentor.lineId}` : ''}</p>
                    </div>
                  )}
                  {app.status === 'submitted' && (
                    <div className="space-y-2 pt-1">
                      <input type="text" value={revisionInputs[app.id] || ''} onChange={(e) => setRevisionInputs((prev) => ({ ...prev, [app.id]: e.target.value }))} placeholder="หมายเหตุกรณีตีกลับแก้ไข (เช่น ลืมเซ็นสำเนาถูกต้อง)..." className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--ink)]" />
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => handleDeptApprove(app)} className="btn-brand !h-8 !px-3 !text-xs"><Check className="h-3.5 w-3.5" />อนุมัติส่งศูนย์ฝึกฯ คณะ</button>
                        <button type="button" onClick={() => handleReturnRevision(app)} className="btn-outline !h-8 !px-3 !text-xs"><RotateCcw className="h-3.5 w-3.5" />ส่งกลับแก้ไข</button>
                      </div>
                    </div>
                  )}
                  {(app.status === 'referral_ready' || app.status === 'in_progress' || app.status === 'completed') && (
                    <div className="flex gap-2 pt-1">
                      <input type="text" value={supervisionInputs[app.id] ?? app.supervisionNote ?? ''} onChange={(e) => setSupervisionInputs((prev) => ({ ...prev, [app.id]: e.target.value }))} placeholder="บันทึกวันนัด/ผลการนิเทศก์..." className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--ink)]" />
                      <button type="button" onClick={() => handleSaveSupervision(app)} className="btn-outline !h-8 !px-3 !text-xs">บันทึกนิเทศก์</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div><h2 className="text-lg font-bold text-[var(--ink)]">รายชื่อนักศึกษาในความรับผิดชอบ</h2><p className="mt-0.5 text-xs text-[var(--ink-2)]">แสดง {filtered.length} คน จากทั้งหมด {advisees.length} คน</p></div>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาชื่อ อีเมล หรือสาขา..." className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none sm:w-72" />
          </div>
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-10 text-center text-sm font-bold text-[var(--ink)]">
              {advisees.length === 0 ? 'ยังไม่มีรายชื่อนักศึกษาที่ผูกกับบัญชีอาจารย์ที่ปรึกษานี้' : 'ไม่พบนักศึกษาที่ตรงกับตัวกรอง'}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)]">
                    <tr>
                      <th className="px-4 py-2.5 text-[11px] font-bold tracking-wide text-[var(--ink-2)]">นักศึกษา</th>
                      <th className="px-4 py-2.5 text-[11px] font-bold tracking-wide text-[var(--ink-2)]">สาขาวิชา</th>
                      <th className="px-4 py-2.5 text-[11px] font-bold tracking-wide text-[var(--ink-2)]">สถานะใบสมัครจริง</th>
                      <th className="px-4 py-2.5 text-[11px] font-bold tracking-wide text-[var(--ink-2)]">สถานประกอบการที่ยื่น</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filtered.map((student) => {
                      const app = latestAppByEmail.get(student.email.toLowerCase());
                      return (
                        <tr key={student.id} className="hover:bg-[var(--bg-subtle)]">
                          <td className="px-4 py-3"><p className="text-sm font-semibold text-[var(--ink)]">{student.name}</p><p className="text-xs text-[var(--ink-3)]">{student.email}</p></td>
                          <td className="px-4 py-3 text-xs font-medium text-[var(--ink-2)]">{student.major || '-'}</td>
                          <td className="px-4 py-3">{renderRealStatusBadge(app)}</td>
                          <td className="px-4 py-3 text-xs font-medium text-[var(--ink-2)]">{app ? `${app.organizationName}${app.roundNumber > 1 ? ` (รอบ ${app.roundNumber})` : ''}` : '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

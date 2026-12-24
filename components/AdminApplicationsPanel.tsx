'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  FileCheck2,
  Phone,
  RotateCcw,
  Send,
  UserCheck,
} from 'lucide-react';
import { Toast } from '@/components/Toast';
import { addCustomTier1Organization } from '@/lib/internshipOverrides';
import {
  DOC_STATUS_META,
  WORKFLOW_CHANGE_EVENT,
  buildTier1FromSelfFound,
  exportFacultySummaryCsv,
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

interface AdminApplicationsPanelProps {
  onDataChange?: () => void;
}

export function AdminApplicationsPanel({ onDataChange }: AdminApplicationsPanelProps) {
  const [apps, setApps] = useState<DocumentApplication[]>([]);
  const [filter, setFilter] = useState<'all' | 'need_request' | 'need_referral' | 'submitted'>('all');
  const [revisionNote, setRevisionNote] = useState<Record<string, string>>({});
  const [mailedMap, setMailedMap] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const sync = () => setApps(loadDocumentApplications());
    const t = window.setTimeout(sync, 0);
    void fetchDocumentApplicationsFromDb().then((dbApps) => {
      if (active && dbApps) setApps(dbApps);
    });
    window.addEventListener(WORKFLOW_CHANGE_EVENT, sync);
    return () => {
      active = false;
      window.clearTimeout(t);
      window.removeEventListener(WORKFLOW_CHANGE_EVENT, sync);
    };
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const updateApp = (id: string, patch: Partial<DocumentApplication>) => {
    const target = apps.find((a) => a.id === id);
    const updatedTarget = target ? { ...target, ...patch, updatedAt: new Date().toISOString() } : null;
    const next = apps.map((a) => (a.id === id && updatedTarget ? updatedTarget : a));
    saveDocumentApplications(next);
    setApps(next);
    if (updatedTarget) void upsertDocumentApplicationToDb(updatedTarget);
    onDataChange?.();
  };

  const handleIssueRequestLetter = (app: DocumentApplication) => {
    const facultyMailed = Boolean(mailedMap[app.id]);
    updateApp(app.id, {
      status: 'request_letter_ready',
      requestLetterLabel: `หนังสือขอฝึก-${app.roundNumber}.pdf`,
      facultyMailed,
    });
    const nStu = {
      targetRole: 'student' as const,
      targetEmail: app.studentEmail,
      title: 'หนังสือขอความอนุเคราะห์ฝึกงานพร้อมดาวน์โหลดแล้ว',
      message: `${app.organizationName} (รอบที่ ${app.roundNumber}) — คลิกเพื่อดาวน์โหลด${facultyMailed ? ' (คณะจัดส่งไปรษณีย์ให้แล้ว)' : 'และนำไปส่งบริษัท'}`,
      link: '/applications',
    };
    pushNotification(nStu, { toEmail: app.studentEmail, eventType: 'request_letter' });
    void insertNotificationToDb(nStu);
    flash(`ออกหนังสือขอฝึกให้ ${app.studentName} เรียบร้อยแล้ว`);
  };

  const handleIssueReferralLetter = (app: DocumentApplication) => {
    updateApp(app.id, {
      status: 'referral_ready',
      referralLetterLabel: `หนังสือส่งตัว-${app.roundNumber}.pdf`,
    });
    const nStu = {
      targetRole: 'student' as const,
      targetEmail: app.studentEmail,
      title: 'หนังสือส่งตัวนักศึกษาพร้อมดาวน์โหลดแล้ว',
      message: `${app.organizationName} — ดาวน์โหลดไปยื่นในวันรายงานตัว และกรอกข้อมูลติดต่อพี่เลี้ยง`,
      link: '/applications',
    };
    pushNotification(nStu, { toEmail: app.studentEmail, eventType: 'referral_letter' });
    void insertNotificationToDb(nStu);
    flash(`ออกหนังสือส่งตัวให้ ${app.studentName} เรียบร้อยแล้ว`);
  };

  const handleReturnRevision = (app: DocumentApplication) => {
    const note = (revisionNote[app.id] || '').trim() || 'เอกสารแนบไม่ครบหรือไม่ชัดเจน กรุณาอัปโหลดใหม่';
    updateApp(app.id, { status: 'needs_revision', revisionNote: note });
    const nStu = {
      targetRole: 'student' as const,
      targetEmail: app.studentEmail,
      title: 'เจ้าหน้าที่ส่งกลับแก้ไขเอกสารใบสมัคร',
      message: `${app.organizationName}: ${note}`,
      link: '/applications',
    };
    pushNotification(nStu, { toEmail: app.studentEmail, eventType: 'revision' });
    void insertNotificationToDb(nStu);
    flash('ส่งกลับให้นักศึกษาแก้ไขเอกสารแล้ว');
  };

  const handlePromoteSelfFound = (app: DocumentApplication) => {
    addCustomTier1Organization(buildTier1FromSelfFound(app));
    updateApp(app.id, { promotedToTier1: true });
    flash(`เพิ่ม "${app.organizationName}" เข้าฐานข้อมูลคณะฯ (Tier 1) แล้ว`);
  };

  const handleAdminCloseRound = (app: DocumentApplication) => {
    updateApp(app.id, {
      status: 'rejected_by_company',
      rejectionReason: 'เจ้าหน้าที่ปิดคำขอตามคำร้องขอเปลี่ยนที่ฝึกของนักศึกษา',
    });
    const nStu = {
      targetRole: 'student' as const,
      targetEmail: app.studentEmail,
      title: `เจ้าหน้าที่ปิดคำขอรอบที่ ${app.roundNumber} แล้ว`,
      message: `ปลดล็อกให้เลือกสถานประกอบการใหม่และยื่นรอบที่ ${app.roundNumber + 1} ได้ทันที`,
      link: '/applications',
    };
    pushNotification(nStu, { toEmail: app.studentEmail, eventType: 'revision' });
    void insertNotificationToDb(nStu);
    flash(`ปิดคำขอรอบที่ ${app.roundNumber} ของ ${app.studentName} แล้ว`);
  };

  const filtered = apps.filter((a) => {
    if (filter === 'need_request') return a.status === 'dept_approved' || a.status === 'submitted';
    if (filter === 'need_referral') return a.status === 'acceptance_uploaded';
    if (filter === 'submitted') return a.status === 'submitted';
    return true;
  });

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--ink)]">คิวใบสมัคร &amp; ออกหนังสือราชการ ({filtered.length})</h2>
          <p className="mt-0.5 text-xs text-[var(--ink-2)]">
            ตรวจเอกสารเซ็นสำเนาถูกต้อง ออกหนังสือขอฝึก–หนังสือส่งตัว รองรับหลายรอบ และส่งออกตารางสรุปรูปแบบ etc.sci.lru@gmail.com
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="seg-control">
            {([['all', 'ทั้งหมด'], ['need_request', 'รอออกหนังสือขอฝึก'], ['need_referral', 'รอออกหนังสือส่งตัว']] as const).map(([key, label]) => (
              <button key={key} type="button" data-active={filter === key ? 'true' : 'false'} onClick={() => setFilter(key)} className="seg-btn !h-8 !px-3 !text-xs">{label}</button>
            ))}
          </div>
          <button
            type="button"
            disabled={apps.length === 0}
            onClick={() => exportFacultySummaryCsv(filtered)}
            className="btn-outline !h-9 !px-3.5 !text-xs disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            ส่งออกตารางส่งคณะ (CSV)
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] py-12 text-center text-xs font-semibold text-[var(--ink-3)]">
          ยังไม่มีคำขอใบสมัครในสถานะนี้ (เมื่อนักศึกษายื่นจากหน้า /applications รายการจะแสดงที่นี่ทันที)
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => (
            <div key={app.id} className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-[var(--ink)]">{app.studentName}</strong>
                    <span className="text-[var(--ink-3)]">({app.studentEmail})</span>
                    <span className="badge-neutral rounded-md px-2 py-0.5 text-[11px] font-bold">รอบที่ {app.roundNumber}</span>
                    {app.isSelfFound && <span className="badge-amber rounded-md px-2 py-0.5 text-[11px] font-bold">หน่วยงานหาเอง</span>}
                  </div>
                  <p className="mt-1 font-semibold text-[var(--ink)]">
                    {app.organizationName} · สาขา{app.major} · {app.track}
                  </p>
                  <p className="mt-0.5 text-[var(--ink-2)]">
                    เอกสารแนบ: {[app.attachments.idCardName, app.attachments.transcriptName, app.attachments.resumeName].filter(Boolean).join(' · ')}
                    {app.attachments.certifiedConfirmed ? ' (ยืนยันเซ็นสำเนาถูกต้อง)' : ''}
                  </p>
                  {(app.attachments.idCardUrl || app.attachments.transcriptUrl || app.attachments.resumeUrl || app.acceptanceProofUrl) && (
                    <div className="mt-1 flex flex-wrap gap-2.5">
                      {app.attachments.idCardUrl && <a href={app.attachments.idCardUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--accent)] hover:underline">สำเนาบัตร ปชช. ↗</a>}
                      {app.attachments.transcriptUrl && <a href={app.attachments.transcriptUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--accent)] hover:underline">ใบแสดงผลการเรียน ↗</a>}
                      {app.attachments.resumeUrl && <a href={app.attachments.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--accent)] hover:underline">เรซูเม่ A4 ↗</a>}
                      {app.acceptanceProofUrl && <a href={app.acceptanceProofUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[var(--verified-text)] hover:underline">เปิดดูใบตอบรับ ↗</a>}
                    </div>
                  )}
                  {app.acceptanceProofLabel && !app.acceptanceProofUrl && (
                    <p className="mt-0.5 font-semibold text-[var(--verified-text)]">
                      หลักฐานตอบรับจากบริษัท: {app.acceptanceProofLabel}
                    </p>
                  )}
                </div>
                <span className="badge-cobalt shrink-0 rounded-md px-2.5 py-1 text-[11px] font-bold">
                  {DOC_STATUS_META[app.status].label}
                </span>
              </div>

              {app.mentor?.name && (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
                  <p className="flex items-center gap-1.5 font-bold text-[var(--ink)]">
                    <UserCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                    พี่เลี้ยง: {app.mentor.name} ({app.mentor.position || '-'})
                  </p>
                  <p className="flex items-center gap-1.5 text-[var(--ink-2)]">
                    <Phone className="h-3 w-3" />
                    {app.mentor.phone || '-'} · {app.mentor.email || '-'}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                {app.isSelfFound && !app.promotedToTier1 && (
                  <button type="button" onClick={() => handlePromoteSelfFound(app)} className="btn-outline !h-8 !px-3 !text-xs">
                    <Building2 className="h-3.5 w-3.5" />
                    1 คลิกเพิ่มเข้าฐานคณะ (Tier 1)
                  </button>
                )}

                {(app.status === 'submitted' || app.status === 'dept_approved') && (
                  <>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-2)]">
                      <input type="checkbox" checked={Boolean(mailedMap[app.id])} onChange={(e) => setMailedMap((m) => ({ ...m, [app.id]: e.target.checked }))} className="accent-[var(--accent)]" />
                      คณะจัดส่งไปรษณีย์ให้แล้ว
                    </label>
                    <button type="button" onClick={() => handleIssueRequestLetter(app)} className="btn-brand !h-8 !px-3.5 !text-xs">
                      <Send className="h-3.5 w-3.5" />
                      ออกหนังสือขอความอนุเคราะห์
                    </button>
                    <input
                      type="text"
                      value={revisionNote[app.id] || ''}
                      onChange={(e) => setRevisionNote((r) => ({ ...r, [app.id]: e.target.value }))}
                      placeholder="เหตุผลตีกลับแก้ไข..."
                      className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--ink)]"
                    />
                    <button type="button" onClick={() => handleReturnRevision(app)} className="btn-outline !h-8 !px-3 !text-xs">
                      <RotateCcw className="h-3.5 w-3.5" />
                      ตีกลับแก้ไข
                    </button>
                  </>
                )}

                {app.status === 'acceptance_uploaded' && (
                  <button type="button" onClick={() => handleIssueReferralLetter(app)} className="btn-brand !h-8 !px-3.5 !text-xs">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    ตรวจใบตอบรับ &amp; ออกหนังสือส่งตัว
                  </button>
                )}

                {app.status === 'referral_ready' && (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--verified-text)]">
                    <CheckCircle2 className="h-4 w-4" /> ออกหนังสือส่งตัวแล้ว
                  </span>
                )}

                {app.status !== 'rejected_by_company' && app.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleAdminCloseRound(app)}
                    className="btn-outline ml-auto !h-8 !px-3 !text-xs text-[var(--danger-text)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    ปิดรอบนี้ (ให้ นศ. ยื่นใหม่)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Toast message={toast} />
    </section>
  );
}

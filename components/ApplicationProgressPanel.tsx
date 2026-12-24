'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { ApplicationChangeControl } from '@/components/ApplicationChangeControl';
import { MentorLogSection } from '@/components/MentorLogSection';
import {
  DOC_STATUS_META,
  downloadOfficialLetterHtml,
  type DocumentApplication,
  type MentorContactInfo,
} from '@/lib/internshipWorkflow';
import { uploadApplicationDocument } from '@/lib/internshipWorkflowDb';

interface ApplicationProgressPanelProps {
  app: DocumentApplication;
  pastRounds: DocumentApplication[];
  userId?: string | null;
  onUploadAcceptance: (appId: string, fileLabel: string, fileUrl?: string) => void;
  onMarkRejected: (appId: string, reason: string) => void;
  onCancelBeforeLetter: (appId: string, reason: string) => void;
  onRequestChangeOrg: (appId: string, reason: string) => void;
  onStartNextRound: () => void;
  onSaveMentorAndLogs: (
    appId: string,
    mentor: MentorContactInfo,
    duringLogNote: string,
    postDocLabel: string,
    postDocUrl?: string,
  ) => void;
}

const INPUT_CLS =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none';

export function ApplicationProgressPanel({
  app,
  pastRounds,
  userId,
  onUploadAcceptance,
  onMarkRejected,
  onCancelBeforeLetter,
  onRequestChangeOrg,
  onStartNextRound,
  onSaveMentorAndLogs,
}: ApplicationProgressPanelProps) {
  const [acceptFile, setAcceptFile] = useState(app.acceptanceProofLabel || '');
  const [acceptUrl, setAcceptUrl] = useState(app.acceptanceProofUrl || '');
  const [uploadingAccept, setUploadingAccept] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const handleAcceptFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAccept(true);
    try {
      const res = await uploadApplicationDocument(userId, file, 'acceptance');
      setAcceptFile(res.name);
      setAcceptUrl(res.url ?? '');
    } finally {
      setUploadingAccept(false);
    }
  };

  const meta = DOC_STATUS_META[app.status];
  const badgeClass =
    meta.tone === 'verified'
      ? 'badge-verified'
      : meta.tone === 'amber'
        ? 'badge-amber'
        : meta.tone === 'danger'
          ? 'badge-danger'
          : 'badge-cobalt';

  const canFillMentor =
    app.status === 'referral_ready' ||
    app.status === 'in_progress' ||
    app.status === 'completed';

  const STEPS = ['ยื่นใบสมัคร', 'สาขาอนุมัติ', 'หนังสือขอฝึก', 'ใบตอบรับ & ส่งตัว', 'ออกฝึก & เสร็จสิ้น'] as const;
  const activeIdx =
    app.status === 'submitted' || app.status === 'needs_revision' ? 0
      : app.status === 'dept_approved' ? 1
        : app.status === 'request_letter_ready' || app.status === 'rejected_by_company' ? 2
          : app.status === 'acceptance_uploaded' || app.status === 'referral_ready' ? 3
            : 4;
  const waitHint =
    app.status === 'submitted'
      ? 'ส่งใบสมัครให้สาขาตรวจสอบแล้ว รออาจารย์ประจำสาขาอนุมัติส่งต่อคณะฯ'
      : app.status === 'dept_approved'
        ? 'สาขาอนุมัติแล้ว กำลังรอเจ้าหน้าที่ศูนย์ฝึกฯ ออกหนังสือขอความอนุเคราะห์'
        : app.status === 'acceptance_uploaded'
          ? 'ส่งใบตอบรับจากสถานประกอบการแล้ว กำลังรอเจ้าหน้าที่ตรวจสอบและออกหนังสือส่งตัว'
          : null;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-neutral rounded-md px-2 py-0.5 text-[11px] font-bold">
                คำขอรอบที่ {app.roundNumber}
              </span>
              {app.isSelfFound && (
                <span className="badge-amber rounded-md px-2 py-0.5 text-[11px] font-bold">
                  หน่วยงานหาเอง {app.promotedToTier1 ? '· เพิ่มเข้า Tier 1 แล้ว' : '· รอตรวจสอบ'}
                </span>
              )}
              <span className={`${badgeClass} rounded-md px-2.5 py-0.5 text-[11px] font-bold`}>
                {meta.label}
              </span>
              <span className="badge-cobalt rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums">
                ขั้นตอนที่ {activeIdx + 1}/5
              </span>
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-[var(--ink)]">{app.organizationName}</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-2)]">
              สาขา{app.major} · {app.track}
              {app.selfFoundDetails?.positionTitle ? ` · ตำแหน่ง ${app.selfFoundDetails.positionTitle}` : ''}
            </p>
          </div>
        </div>

        {/* 5-Step Visual Status Stepper */}
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="ความคืบหน้าคำขอฝึกงาน">
          {STEPS.map((label, idx) => {
            const done = idx < activeIdx || app.status === 'completed';
            const current = idx === activeIdx && app.status !== 'completed';
            const isDanger = current && app.status === 'rejected_by_company';
            const isAmber = current && app.status === 'needs_revision';
            const circleCls = done
              ? 'border-[var(--verified-border)] bg-[var(--verified-bg)] text-[var(--verified-text)]'
              : isDanger
                ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)]'
                : isAmber
                  ? 'border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-text)]'
                  : current
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-3)]';
            return (
              <li key={label} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-bold ${current ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink)]' : done ? 'border-[var(--border)] text-[var(--ink)]' : 'border-transparent text-[var(--ink-3)]'}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-extrabold tabular-nums ${circleCls}`}>
                  {done ? '✓' : isDanger ? '!' : idx + 1}
                </span>
                <span className="truncate">{label}</span>
              </li>
            );
          })}
        </ol>

        {waitHint && (
          <p className="mt-4 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/55 px-4 py-3 text-xs font-semibold text-[var(--accent)]">
            {waitHint}
          </p>
        )}

        {/* Step 1: Request Letter Ready -> Student downloads & sends to company */}
        {app.status === 'request_letter_ready' && (
          <div className="mt-4 space-y-4 rounded-xl border border-[var(--verified-border)] bg-[var(--verified-bg)]/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[var(--ink)]">
                  หนังสือขอความอนุเคราะห์ฝึกงานพร้อมดาวน์โหลดแล้ว
                </p>
                <p className="mt-0.5 text-xs text-[var(--ink-2)]">
                  {app.facultyMailed
                    ? 'เจ้าหน้าที่แจ้งว่าคณะฯ จัดส่งไปรษณีย์ให้แล้ว (คุณสามารถดาวน์โหลดสำเนาเก็บไว้ได้)'
                    : 'กดดาวน์โหลดหนังสือขอฝึกงานพร้อมชุดเอกสารแนบ เพื่อนำไปส่งต่อให้สถานประกอบการ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadOfficialLetterHtml(app, 'request')}
                className="btn-brand !h-10 !px-4 !text-xs"
              >
                <Download className="h-4 w-4" />
                ดาวน์โหลดหนังสือขอฝึกงาน
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3.5 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3.5">
                <p className="text-xs font-bold text-[var(--ink)]">1. หากบริษัทตอบรับเข้าฝึกงานแล้ว</p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-2)]">
                  อัปโหลดรูป/PDF ใบตอบรับหรืออีเมลยืนยัน เพื่อให้เจ้าหน้าที่ออกหนังสือส่งตัว
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <label className="btn-outline !h-8 cursor-pointer !px-3 !text-xs">
                    <FileUp className="h-3.5 w-3.5" />
                    {uploadingAccept ? 'กำลังอัปโหลด...' : acceptFile ? acceptFile.slice(0, 22) : 'เลือกไฟล์ใบตอบรับ'}
                    <input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => void handleAcceptFile(e.target.files?.[0])} />
                  </label>
                  <button
                    type="button"
                    disabled={!acceptFile || uploadingAccept}
                    onClick={() => onUploadAcceptance(app.id, acceptFile, acceptUrl || undefined)}
                    className="btn-brand !h-8 !px-3 !text-xs disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ส่งใบตอบรับให้คณะฯ
                  </button>
                  {acceptUrl && (
                    <a href={acceptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center text-[11px] font-bold text-[var(--accent)] hover:underline">
                      เปิดดูไฟล์ ↗
                    </a>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)]/50 p-3.5">
                <p className="text-xs font-bold text-[var(--danger-text)]">2. หากบริษัทปฏิเสธไม่รับเข้าฝึก</p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-2)]">
                  ปิดคำขอรอบที่ {app.roundNumber} เป็นประวัติ แล้วปลดล็อกยื่นคำขอรอบใหม่ (ใช้เอกสารเดิมซ้ำได้)
                </p>
                {!showRejectBox ? (
                  <button
                    type="button"
                    onClick={() => setShowRejectBox(true)}
                    className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--danger-border)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--danger-text)]"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    แจ้งถูกปฏิเสธ / ขอเปลี่ยนที่ฝึก
                  </button>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="ระบุเหตุผลสั้นๆ เช่น ตำแหน่งเต็ม / ไม่รับช่วงเวลานี้"
                      className={INPUT_CLS}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onMarkRejected(app.id, rejectReason.trim() || 'สถานประกอบการไม่รับเข้าฝึก')}
                        className="inline-flex h-8 items-center rounded-lg bg-red-600 px-3 text-xs font-bold text-white"
                      >
                        ยืนยันปิดรอบนี้
                      </button>
                      <button type="button" onClick={() => setShowRejectBox(false)} className="btn-outline !h-8 !px-2.5 !text-xs">
                        ยกเลิก
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Rejected -> Unlock Round 2 */}
        {app.status === 'rejected_by_company' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4">
            <div className="text-xs">
              <p className="font-bold text-[var(--danger-text)]">คำขอรอบที่ {app.roundNumber} ถูกปิดเนื่องจากสถานประกอบการไม่รับเข้าฝึก</p>
              {app.rejectionReason && <p className="mt-0.5 text-[var(--ink-2)]">เหตุผล: {app.rejectionReason}</p>}
            </div>
            <button type="button" onClick={onStartNextRound} className="btn-brand !h-9 !px-4 !text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              เลือกที่ฝึกใหม่และยื่นคำขอรอบที่ {app.roundNumber + 1}
            </button>
          </div>
        )}

        {/* Referral Letter Ready -> Student downloads Referral Letter */}
        {canFillMentor && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--verified-border)] bg-[var(--verified-bg)]/60 p-4">
            <div>
              <p className="text-sm font-extrabold text-[var(--ink)]">หนังสือส่งตัวนักศึกษาพร้อมดาวน์โหลด</p>
              <p className="text-xs text-[var(--ink-2)]">พิมพ์หนังสือส่งตัวไปยื่นในวันรายงานตัว และกรอกข้อมูลพี่เลี้ยงด้านล่างเพื่อนัดนิเทศก์</p>
            </div>
            <button type="button" onClick={() => downloadOfficialLetterHtml(app, 'referral')} className="btn-brand !h-10 !px-4 !text-xs">
              <Download className="h-4 w-4" />
              ดาวน์โหลดหนังสือส่งตัว
            </button>
          </div>
        )}

        <ApplicationChangeControl
          status={app.status}
          roundNumber={app.roundNumber}
          organizationName={app.organizationName}
          onCancelBeforeLetter={(reason) => onCancelBeforeLetter(app.id, reason)}
          onRequestChangeOrg={(reason) => onRequestChangeOrg(app.id, reason)}
        />
      </section>

      {/* Private Mentor Contact Info & During/Post-Internship Form */}
      {canFillMentor && (
        <MentorLogSection app={app} userId={userId} onSave={onSaveMentorAndLogs} />
      )}

      {/* Past Rounds Archive */}
      {pastRounds.length > 0 && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
          <h3 className="text-sm font-extrabold text-[var(--ink)]">ประวัติคำขอรอบก่อนหน้า ({pastRounds.length})</h3>
          <div className="mt-3 space-y-2">
            {pastRounds.map((old) => (
              <div key={old.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
                <div>
                  <strong className="text-[var(--ink)]">รอบที่ {old.roundNumber}: {old.organizationName}</strong>
                  {old.rejectionReason && <p className="text-[var(--ink-3)]">เหตุผล: {old.rejectionReason}</p>}
                </div>
                <span className="badge-danger rounded-md px-2 py-0.5 text-[11px] font-bold">
                  {DOC_STATUS_META[old.status].label}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Lock, X } from 'lucide-react';
import { DOC_STATUS_META, type DocumentApplication } from '@/lib/internshipWorkflow';

interface ActiveApplicationModalProps {
  open: boolean;
  app: DocumentApplication;
  onClose: () => void;
}

function getStepNumber(status: DocumentApplication['status']): number {
  if (status === 'submitted' || status === 'needs_revision') return 1;
  if (status === 'dept_approved') return 2;
  if (status === 'request_letter_ready' || status === 'rejected_by_company') return 3;
  if (status === 'acceptance_uploaded' || status === 'referral_ready') return 4;
  return 5;
}

export function ActiveApplicationModal({ open, app, onClose }: ActiveApplicationModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const step = getStepNumber(app.status);
  const statusLabel = DOC_STATUS_META[app.status].label;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="active-app-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-amber inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-bold">
              <Lock className="h-3 w-3" aria-hidden="true" />
              คำขอรอบที่ {app.roundNumber}
            </span>
            <span className="badge-cobalt rounded-md px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
              ขั้นตอนที่ {step}/5 · {statusLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างแจ้งเตือน"
            className="rounded-lg p-1 text-[var(--ink-3)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="active-app-modal-title"
          className="mt-3 text-lg font-extrabold tracking-tight text-[var(--ink)]"
        >
          คุณยื่นใบสมัครไว้แล้ว (จำกัดครั้งละ 1 แห่ง)
        </h2>

        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-xs">
          <p className="font-medium text-[var(--ink-2)]">สถานประกอบการที่ยื่นปัจจุบัน</p>
          <p className="mt-0.5 text-sm font-bold text-[var(--ink)]">{app.organizationName}</p>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--ink-2)]">
          ระหว่างรอผล คุณสามารถค้นหาและอ่านรายละเอียดสถานประกอบการอื่นสำรองไว้ได้
          หากสถานประกอบการไม่รับเข้าฝึก ระบบจะปลดล็อกให้เลือกยื่นรอบถัดไปได้ทันที
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-outline !h-10 !px-4 !text-xs">
            ปิด เพื่อค้นดูที่อื่นต่อ
          </button>
          <Link href="/applications" className="btn-brand !h-10 !px-4 !text-xs">
            ไปดูใบสมัครของฉัน
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

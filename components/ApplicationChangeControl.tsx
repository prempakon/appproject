'use client';

import React, { useState } from 'react';
import { Mail, RotateCcw, Send } from 'lucide-react';
import type { DocumentAppStatus } from '@/lib/internshipWorkflow';

interface ApplicationChangeControlProps {
  status: DocumentAppStatus;
  roundNumber: number;
  organizationName: string;
  onCancelBeforeLetter: (reason: string) => void;
  onRequestChangeOrg: (reason: string) => void;
}

const PRE_LETTER = new Set<DocumentAppStatus>(['submitted', 'dept_approved']);
const POST_LETTER = new Set<DocumentAppStatus>(['request_letter_ready', 'acceptance_uploaded', 'referral_ready']);

export function ApplicationChangeControl({
  status,
  roundNumber,
  organizationName,
  onCancelBeforeLetter,
  onRequestChangeOrg,
}: ApplicationChangeControlProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(false);

  if (!PRE_LETTER.has(status) && !POST_LETTER.has(status)) return null;

  const isPreLetter = PRE_LETTER.has(status);

  return (
    <div className="mt-4 border-t border-[var(--border)] pt-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[var(--ink-2)]">
          {isPreLetter
            ? 'ยังไม่ได้ออกหนังสือราชการ — สามารถยกเลิกคำขอนี้เพื่อเปลี่ยนที่ฝึกได้'
            : 'ออกหนังสือราชการแล้ว หากต้องการเปลี่ยนที่ฝึกกรุณาแจ้งเจ้าหน้าที่ศูนย์ฝึกฯ:'}
          {!isPreLetter && (
            <>
              {' '}
              <a href="mailto:etc.sci.lru@gmail.com" className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline">
                <Mail className="h-3 w-3" aria-hidden="true" />etc.sci.lru@gmail.com
              </a>
            </>
          )}
        </p>
        {!sent && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="btn-outline !h-8 !px-3 !text-xs"
          >
            {isPreLetter ? <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
            {open ? 'ปิด' : isPreLetter ? 'ยกเลิกคำขอเพื่อเลือกที่ใหม่' : 'ส่งคำขอเปลี่ยนที่ฝึกถึงเจ้าหน้าที่'}
          </button>
        )}
      </div>

      {sent && (
        <p className="mt-2 font-bold text-[var(--verified-text)]">
          ✓ ส่งคำขอเปลี่ยนสถานประกอบการ (รอบที่ {roundNumber} · {organizationName}) ให้เจ้าหน้าที่เรียบร้อยแล้ว
        </p>
      )}

      {open && (
        <div className="mt-2.5 flex flex-wrap gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={isPreLetter ? 'ระบุเหตุผลสั้นๆ เช่น ยื่นผิดหน่วยงาน / เปลี่ยนใจ' : 'ระบุเหตุผลที่ต้องการขอเปลี่ยนสถานประกอบการ'}
            className="min-w-[220px] flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
          />
          <button
            type="button"
            onClick={() => {
              const clean = reason.trim() || (isPreLetter ? 'เปลี่ยนใจเลือกสถานประกอบการอื่น' : 'ขอเปลี่ยนสถานประกอบการ');
              if (isPreLetter) onCancelBeforeLetter(clean);
              else {
                onRequestChangeOrg(clean);
                setSent(true);
              }
              setOpen(false);
              setReason('');
            }}
            className="btn-brand !h-8 !px-3.5 !text-xs"
          >
            {isPreLetter ? 'ยืนยันยกเลิกคำขอรอบนี้' : 'ส่งคำขอถึงเจ้าหน้าที่'}
          </button>
        </div>
      )}
    </div>
  );
}

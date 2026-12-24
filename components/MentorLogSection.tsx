'use client';

import React, { useState } from 'react';
import { FileUp, Lock, Save, UserCheck } from 'lucide-react';
import type { DocumentApplication, MentorContactInfo } from '@/lib/internshipWorkflow';
import { uploadApplicationDocument } from '@/lib/internshipWorkflowDb';

interface MentorLogSectionProps {
  app: DocumentApplication;
  userId?: string | null;
  onSave: (
    appId: string,
    mentor: MentorContactInfo,
    duringLogNote: string,
    postDocLabel: string,
    postDocUrl?: string,
  ) => void;
}

const INPUT_CLS =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none';
const LABEL_CLS = 'mb-1 block text-xs font-bold text-[var(--ink-2)]';

export function MentorLogSection({ app, userId, onSave }: MentorLogSectionProps) {
  const [mentor, setMentor] = useState<MentorContactInfo>(
    app.mentor ?? { name: '', position: '', phone: '', email: '', lineId: '' },
  );
  const [duringLog, setDuringLog] = useState(app.duringLogNote || '');
  const [postDoc, setPostDoc] = useState(app.postDocLabel || '');
  const [postDocUrl, setPostDocUrl] = useState(app.postDocUrl || '');
  const [uploadingPost, setUploadingPost] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const handlePostDocFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPost(true);
    setSavedMsg('');
    try {
      const res = await uploadApplicationDocument(userId, file, 'postdoc');
      setPostDoc(res.name);
      setPostDocUrl(res.url ?? '');
    } finally {
      setUploadingPost(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
            <UserCheck className="h-4 w-4 text-[var(--accent)]" />
            ข้อมูลติดต่อพี่เลี้ยง (Mentor) &amp; บันทึกระหว่าง–หลังฝึกงาน
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--ink-2)]">
            <Lock className="h-3 w-3 text-[var(--verified-text)]" />
            ข้อมูลส่วนตัว PDPA: แสดงเฉพาะคุณ อาจารย์นิเทศก์ และเจ้าหน้าที่คณะฯ เท่านั้น (ไม่แสดงสาธารณะ)
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL_CLS}>ชื่อ-นามสกุลพี่เลี้ยงหน้างาน</span>
          <input
            type="text"
            value={mentor.name}
            onChange={(e) => { setSavedMsg(''); setMentor((m) => ({ ...m, name: e.target.value })); }}
            placeholder="เช่น นายสมชาย ใจดี"
            className={INPUT_CLS}
          />
        </label>
        <label className="block">
          <span className={LABEL_CLS}>ตำแหน่ง / แผนกพี่เลี้ยง</span>
          <input
            type="text"
            value={mentor.position}
            onChange={(e) => { setSavedMsg(''); setMentor((m) => ({ ...m, position: e.target.value })); }}
            placeholder="เช่น หัวหน้างานไอที"
            className={INPUT_CLS}
          />
        </label>
        <label className="block">
          <span className={LABEL_CLS}>เบอร์โทรศัพท์ติดต่อพี่เลี้ยง</span>
          <input
            type="text"
            value={mentor.phone}
            onChange={(e) => { setSavedMsg(''); setMentor((m) => ({ ...m, phone: e.target.value })); }}
            placeholder="เช่น 08x-xxx-xxxx"
            className={INPUT_CLS}
          />
        </label>
        <label className="block">
          <span className={LABEL_CLS}>อีเมลพี่เลี้ยง (สำหรับนัดนิเทศก์/ประเมินผล)</span>
          <input
            type="email"
            value={mentor.email}
            onChange={(e) => { setSavedMsg(''); setMentor((m) => ({ ...m, email: e.target.value })); }}
            placeholder="mentor@company.com"
            className={INPUT_CLS}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className={LABEL_CLS}>LINE ID พี่เลี้ยง (ไม่บังคับ)</span>
          <input
            type="text"
            value={mentor.lineId || ''}
            onChange={(e) => { setSavedMsg(''); setMentor((m) => ({ ...m, lineId: e.target.value })); }}
            placeholder="ระบุ LINE ID สำหรับติดต่อประสานงาน"
            className={INPUT_CLS}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className={LABEL_CLS}>บันทึกระหว่างฝึกงาน (สรุปงานและชั่วโมงสะสม)</span>
          <textarea
            rows={3}
            value={duringLog}
            onChange={(e) => { setSavedMsg(''); setDuringLog(e.target.value); }}
            placeholder="Form บันทึกระหว่างฝึก: สรุปงานที่ได้รับมอบหมายและชั่วโมงฝึกสะสม..."
            className={INPUT_CLS}
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs sm:col-span-2">
          <span className="truncate font-semibold text-[var(--ink)]">
            {uploadingPost
              ? 'กำลังอัปโหลดเอกสาร...'
              : postDoc || 'อัปโหลดเอกสารหลังฝึกเสร็จ (รายงาน/ใบรับรองผ่านการฝึก)'}
          </span>
          <span className="btn-outline !h-7 shrink-0 !px-2.5 !text-[11px]">
            <FileUp className="h-3.5 w-3.5" />
            เลือกไฟล์
          </span>
          <input
            type="file"
            accept=".pdf,image/*"
            className="sr-only"
            onChange={(e) => void handlePostDocFile(e.target.files?.[0])}
          />
        </label>
        {postDocUrl && (
          <a
            href={postDocUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-[var(--accent)] hover:underline sm:col-span-2"
          >
            เปิดดูเอกสารหลังฝึกเสร็จ ↗
          </a>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={uploadingPost}
          onClick={() => {
            onSave(app.id, mentor, duringLog, postDoc, postDocUrl || undefined);
            setSavedMsg('บันทึกข้อมูลพี่เลี้ยงและบันทึกระหว่างฝึกเรียบร้อยแล้ว');
          }}
          className="btn-brand !h-9 !px-4 !text-xs disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          บันทึกข้อมูลพี่เลี้ยงและเอกสารฝึกงาน
        </button>
        {savedMsg && <span className="text-xs font-semibold text-[var(--verified-text)]">{savedMsg}</span>}
      </div>
      {app.supervisionNote && (
        <p className="mt-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent)]">
          บันทึกนิเทศก์จากอาจารย์: {app.supervisionNote}
        </p>
      )}
    </section>
  );
}

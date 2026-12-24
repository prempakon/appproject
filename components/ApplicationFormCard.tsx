'use client';

import React, { useState } from 'react';
import { AlertTriangle, Building2, Check, FileUp, Lock, Send } from 'lucide-react';
import {
  INTERNSHIP_PROVINCES,
  INTERNSHIP_TRACKS,
  formatProvinceLabel,
  type InternshipPlace,
  type StudentInternshipProfile,
} from '@/lib/internshipMatching';
import type {
  ApplicationAttachments,
  DocumentApplication,
  SelfFoundOrgDetails,
} from '@/lib/internshipWorkflow';
import { uploadApplicationDocument } from '@/lib/internshipWorkflowDb';

interface ApplicationFormCardProps {
  profile: StudentInternshipProfile;
  places: InternshipPlace[];
  roundNumber: number;
  trackLocked: boolean;
  userId?: string | null;
  initialOrgId?: string;
  revisingApp?: DocumentApplication | null;
  reusedAttachments?: ApplicationAttachments | null;
  onSubmit: (payload: {
    organizationId?: string;
    organizationName: string;
    isSelfFound: boolean;
    selfFoundDetails?: SelfFoundOrgDetails;
    attachments: ApplicationAttachments;
    track: string;
  }) => void;
}

const INPUT_CLS =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none';
const LABEL_CLS = 'mb-1 block text-xs font-bold text-[var(--ink-2)]';

export function ApplicationFormCard({
  profile,
  places,
  roundNumber,
  trackLocked,
  userId,
  initialOrgId,
  revisingApp,
  reusedAttachments,
  onSubmit,
}: ApplicationFormCardProps) {
  const defaultPlace = places.find((p) => p.id === initialOrgId) ?? places[0];
  const [selectedTrack, setSelectedTrack] = useState(profile.track);
  const [isSelfFound, setIsSelfFound] = useState(Boolean(revisingApp?.isSelfFound));
  const isTrackFixed = trackLocked || roundNumber > 1 || Boolean(revisingApp);
  const effectiveTrack = isTrackFixed ? (revisingApp?.track || profile.track) : selectedTrack;
  const [selectedOrgId, setSelectedOrgId] = useState(
    revisingApp?.organizationId || defaultPlace?.id || '',
  );
  const [userPickedOrg, setUserPickedOrg] = useState(false);
  const resolvedOrgId =
    !userPickedOrg &&
    !revisingApp &&
    initialOrgId &&
    places.some((p) => p.id === initialOrgId)
      ? initialOrgId
      : selectedOrgId;
  const [orgName, setOrgName] = useState(revisingApp?.organizationName || '');
  const [selfDetails, setSelfDetails] = useState<SelfFoundOrgDetails>(
    revisingApp?.selfFoundDetails ?? {
      department: '',
      address: '',
      province: 'เลย',
      positionTitle: '',
      workMode: 'Onsite',
      contactName: '',
      contactPosition: '',
      contactPhone: '',
      contactEmail: '',
    },
  );

  const seedAtt = revisingApp?.attachments ?? reusedAttachments;
  const [idCardName, setIdCardName] = useState(seedAtt?.idCardName || '');
  const [idCardUrl, setIdCardUrl] = useState(seedAtt?.idCardUrl || '');
  const [transcriptName, setTranscriptName] = useState(seedAtt?.transcriptName || '');
  const [transcriptUrl, setTranscriptUrl] = useState(seedAtt?.transcriptUrl || '');
  const [resumeName, setResumeName] = useState(seedAtt?.resumeName || 'เรซูเม่ A4 จากระบบ LRU Intern');
  const [resumeUrl, setResumeUrl] = useState(seedAtt?.resumeUrl || '');
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [certified, setCertified] = useState(Boolean(seedAtt?.certifiedConfirmed));
  const [error, setError] = useState('');

  const handleFileUpload = async (
    kind: 'idcard' | 'transcript' | 'resume',
    file: File | undefined,
  ) => {
    if (!file) return;
    setUploadingField(kind);
    try {
      const res = await uploadApplicationDocument(userId, file, kind);
      if (kind === 'idcard') {
        setIdCardName(res.name);
        setIdCardUrl(res.url ?? '');
      } else if (kind === 'transcript') {
        setTranscriptName(res.name);
        setTranscriptUrl(res.url ?? '');
      } else {
        setResumeName(res.name);
        setResumeUrl(res.url ?? '');
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!certified) {
      setError('กรุณายืนยันว่าได้เซ็นรับรองสำเนาถูกต้องในเอกสารแนบเรียบร้อยแล้ว');
      return;
    }
    if (!idCardName.trim()) {
      setError('กรุณาแนบไฟล์สำเนาบัตรประชาชน (เซ็นสำเนาถูกต้อง)');
      return;
    }
    if (isSelfFound) {
      if (!orgName.trim() || !selfDetails.address.trim() || !selfDetails.positionTitle.trim()) {
        setError('กรุณากรอกชื่อสถานประกอบการ ที่อยู่เต็ม และตำแหน่งงานที่ฝึกให้ครบ');
        return;
      }
      onSubmit({
        organizationName: orgName.trim(),
        isSelfFound: true,
        selfFoundDetails: selfDetails,
        attachments: {
          idCardName,
          idCardUrl: idCardUrl || undefined,
          transcriptName,
          transcriptUrl: transcriptUrl || undefined,
          resumeName,
          resumeUrl: resumeUrl || undefined,
          certifiedConfirmed: true,
        },
        track: effectiveTrack,
      });
      return;
    }

    const picked = places.find((p) => p.id === resolvedOrgId);
    if (!picked) {
      setError('กรุณาเลือกสถานประกอบการที่ต้องการยื่นสมัคร');
      return;
    }
    onSubmit({
      organizationId: picked.id,
      organizationName: picked.name,
      isSelfFound: false,
      selfFoundDetails: {
        department: picked.department ?? '',
        address: picked.address ?? formatProvinceLabel(picked.province),
        province: picked.province,
        positionTitle: picked.role ?? profile.major,
        workMode: picked.mode,
        contactName: picked.contactName ?? '',
        contactPosition: picked.contactPosition ?? '',
        contactPhone: picked.contactPhone ?? '',
        contactEmail: picked.contactEmail ?? '',
      },
      attachments: {
        idCardName,
        idCardUrl: idCardUrl || undefined,
        transcriptName,
        transcriptUrl: transcriptUrl || undefined,
        resumeName,
        resumeUrl: resumeUrl || undefined,
        certifiedConfirmed: true,
      },
      track: effectiveTrack,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <span className="badge-cobalt rounded-md px-2.5 py-0.5 text-[11px] font-bold">
            คำขอฝึกงานรอบที่ {roundNumber}
          </span>
          <h2 className="mt-1.5 text-lg font-extrabold text-[var(--ink)]">
            {revisingApp
              ? 'แก้ไขเอกสารแนบและส่งตรวจสอบอีกครั้ง'
              : roundNumber > 1
                ? 'ยื่นใบสมัครสถานประกอบการใหม่ (รอบที่ ' + roundNumber + ')'
                : 'แบบฟอร์มยื่นใบสมัครฝึกงาน & แนบเอกสารประกอบ'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-2)]">
            สาขาวิชา: <strong className="text-[var(--ink)]">{profile.major}</strong>
            {isTrackFixed && (
              <>
                {' '}·{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--amber-text)]">
                  <Lock className="h-3 w-3" /> {effectiveTrack} (ล็อกประเภทฝึกแล้ว)
                </span>
              </>
            )}
          </p>
        </div>

        {!revisingApp && (
          <button
            type="button"
            onClick={() => setIsSelfFound((v) => !v)}
            className={`btn-outline !h-9 !px-3.5 !text-xs ${isSelfFound ? '!border-[var(--accent)] !bg-[var(--accent-soft)] !text-[var(--accent)]' : ''}`}
          >
            <Building2 className="h-3.5 w-3.5" />
            {isSelfFound ? 'เลือกจากฐานข้อมูลคณะฯ' : '+ เสนอสถานประกอบการใหม่ (หาเอง)'}
          </button>
        )}
      </div>

      {revisingApp?.revisionNote && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3.5 text-xs font-semibold text-[var(--amber-text)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">หมายเหตุการตีกลับจากสาขา / เจ้าหน้าที่:</p>
            <p className="mt-0.5">{revisingApp.revisionNote}</p>
            <p className="mt-1 text-[11px] opacity-85">อัปโหลดแก้ไขเฉพาะไฟล์ที่แจ้งได้เลย ไม่ต้องกรอกข้อมูลใหม่ทั้งหมด</p>
          </div>
        </div>
      )}

      {roundNumber > 1 && reusedAttachments && !revisingApp && (
        <div className="rounded-xl border border-[var(--verified-border)] bg-[var(--verified-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--verified-text)]">
          ดึงเอกสารชุดเดิมที่ตรวจผ่านแล้วจากรอบก่อนมาให้ใช้ซ้ำอัตโนมัติ (เปลี่ยนไฟล์ใหม่ได้หากต้องการ)
        </div>
      )}

      {!isTrackFixed && (
        <div className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)]/60 p-4">
          <label className={LABEL_CLS}>ประเภทการฝึกงาน (เลือกแล้วห้ามเปลี่ยนหลังยื่น)</label>
          <select
            value={selectedTrack}
            onChange={(e) => setSelectedTrack(e.target.value)}
            className={`${INPUT_CLS} h-10 bg-[var(--bg-surface)]`}
            required
          >
            {INTERNSHIP_TRACKS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] font-semibold text-[var(--amber-text)]">
            เมื่อกดส่งใบสมัครรอบแรก ระบบจะล็อกประเภทการฝึกนี้ทันที หากจำเป็นต้องเปลี่ยนต้องติดต่อเจ้าหน้าที่คณะฯ
          </p>
        </div>
      )}

      {/* Organization Selection or Self-Found Form */}
      {!isSelfFound ? (
        <div>
          <label className={LABEL_CLS}>เลือกสถานประกอบการ (จากฐานข้อมูล 13 สาขา / ประกาศรับสมัคร)</label>
          <select
            value={resolvedOrgId}
            disabled={Boolean(revisingApp)}
            onChange={(e) => {
              setUserPickedOrg(true);
              setSelectedOrgId(e.target.value);
            }}
            className={`${INPUT_CLS} h-10 disabled:opacity-70`}
          >
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.tier === 1 ? 'Tier 1' : 'Tier 2'}] {p.name} — {formatProvinceLabel(p.province, true)} ({p.role || p.mode})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/35 p-4">
          <p className="text-xs font-extrabold text-[var(--accent)]">
            เสนอสถานประกอบการใหม่ (หาเอง) — เจ้าหน้าที่จะตรวจสอบและเพิ่มเข้าฐานข้อมูลคณะฯ ให้
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className={LABEL_CLS}>ชื่อสถานประกอบการ / หน่วยงาน *</span>
              <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="เช่น บริษัท เอ บี ซี เทค จำกัด" className={INPUT_CLS} required />
            </label>
            <label className="block">
              <span className={LABEL_CLS}>แผนก / กลุ่มงาน</span>
              <input type="text" value={selfDetails.department} onChange={(e) => setSelfDetails((d) => ({ ...d, department: e.target.value }))} placeholder="เช่น กลุ่มงานเทคโนโลยีสารสนเทศ" className={INPUT_CLS} />
            </label>
            <label className="block">
              <span className={LABEL_CLS}>ตำแหน่งงานที่ฝึก *</span>
              <input type="text" value={selfDetails.positionTitle} onChange={(e) => setSelfDetails((d) => ({ ...d, positionTitle: e.target.value }))} placeholder="เช่น Software Developer / เจ้าหน้าที่คอมพิวเตอร์" className={INPUT_CLS} required />
            </label>
            <label className="block sm:col-span-2">
              <span className={LABEL_CLS}>ที่อยู่เต็มพร้อมรหัสไปรษณีย์ (สำหรับออกหนังสือขอฝึก) *</span>
              <input type="text" value={selfDetails.address} onChange={(e) => setSelfDetails((d) => ({ ...d, address: e.target.value }))} placeholder="เลขที่ หมู่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์" className={INPUT_CLS} required />
            </label>
            <label className="block">
              <span className={LABEL_CLS}>จังหวัด</span>
              <select value={selfDetails.province} onChange={(e) => setSelfDetails((d) => ({ ...d, province: e.target.value }))} className={INPUT_CLS}>
                {INTERNSHIP_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                <option value="จังหวัดอื่น">จังหวัดอื่น</option>
              </select>
            </label>
            <label className="block">
              <span className={LABEL_CLS}>รูปแบบการฝึก</span>
              <select value={selfDetails.workMode} onChange={(e) => setSelfDetails((d) => ({ ...d, workMode: e.target.value }))} className={INPUT_CLS}>
                <option value="Onsite">Onsite (เข้าสถานที่จริง)</option>
                <option value="Hybrid">Hybrid (กึ่งออนไลน์)</option>
                <option value="Online">Online (ฝึกงานออนไลน์ 100%)</option>
              </select>
            </label>
            <label className="block">
              <span className={LABEL_CLS}>ชื่อผู้รับหนังสือ / HR (ถ้าทราบ)</span>
              <input type="text" value={selfDetails.contactName} onChange={(e) => setSelfDetails((d) => ({ ...d, contactName: e.target.value }))} placeholder="ชื่อผู้รับเอกสาร หรือ ฝ่ายบุคคล" className={INPUT_CLS} />
            </label>
            <label className="block">
              <span className={LABEL_CLS}>เบอร์โทร / อีเมลผู้รับหนังสือ</span>
              <input type="text" value={selfDetails.contactPhone} onChange={(e) => setSelfDetails((d) => ({ ...d, contactPhone: e.target.value }))} placeholder="042-xxx-xxx หรือ hr@company.com" className={INPUT_CLS} />
            </label>
          </div>
        </div>
      )}

      {/* Certified True Copy Attachments */}
      <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
        <p className="text-xs font-extrabold text-[var(--ink)]">เอกสารแนบประกอบใบสมัคร (ต้องเซ็นรับรองสำเนาถูกต้อง)</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 hover:border-[var(--accent)]">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]"><FileUp className="h-3.5 w-3.5 text-[var(--accent)]" />สำเนาบัตร ปชช. *</span>
            <span className="truncate text-[11px] text-[var(--ink-2)]">{uploadingField === 'idcard' ? 'กำลังอัปโหลด...' : idCardName || 'คลิกเลือกไฟล์ PDF/รูปภาพ'}</span>
            <input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => void handleFileUpload('idcard', e.target.files?.[0])} />
          </label>
          <label className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 hover:border-[var(--accent)]">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]"><FileUp className="h-3.5 w-3.5 text-[var(--accent)]" />ใบแสดงผลการเรียน</span>
            <span className="truncate text-[11px] text-[var(--ink-2)]">{uploadingField === 'transcript' ? 'กำลังอัปโหลด...' : transcriptName || 'คลิกเลือก Transcript (ถ้ามี)'}</span>
            <input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => void handleFileUpload('transcript', e.target.files?.[0])} />
          </label>
          <label className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 hover:border-[var(--accent)]">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]"><Check className="h-3.5 w-3.5 text-[var(--verified-text)]" />เรซูเม่ A4</span>
            <span className="truncate text-[11px] text-[var(--verified-text)]">{uploadingField === 'resume' ? 'กำลังอัปโหลด...' : resumeName}</span>
            <input type="file" accept=".pdf" className="sr-only" onChange={(e) => void handleFileUpload('resume', e.target.files?.[0])} />
          </label>
        </div>
        <label className="flex cursor-pointer items-start gap-2 pt-1 text-xs text-[var(--ink-2)]">
          <input type="checkbox" checked={certified} onChange={(e) => setCertified(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
          <span>ข้าพเจ้ายืนยันว่าได้ <strong>เซ็นรับรองสำเนาถูกต้อง</strong> ในเอกสารแนบทั้งหมดเรียบร้อยแล้ว และยินยอมให้จัดเก็บในพื้นที่ส่วนตัวเฉพาะสาขา/คณะฯ</span>
        </label>
      </div>

      {error && <p className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger-text)]">{error}</p>}

      <button type="submit" disabled={Boolean(uploadingField)} className="btn-brand !h-11 w-full sm:w-auto sm:!px-6 disabled:opacity-60">
        <Send className="h-4 w-4" aria-hidden="true" />
        {revisingApp ? 'ส่งเอกสารที่แก้ไขให้ตรวจสอบอีกครั้ง' : `ส่งใบสมัครรอบที่ ${roundNumber} ให้สาขาตรวจสอบ`}
      </button>
    </form>
  );
}

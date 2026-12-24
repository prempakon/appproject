'use client';

import React, { useState } from 'react';
import { Check, Lock, Plus } from 'lucide-react';
import {
  INTERNSHIP_TRACKS,
  MAJOR_SKILL_CATALOG,
  SCITECH_MAJORS,
  type StudentInternshipProfile,
} from '@/lib/internshipMatching';
import { RESUME_ACCENT_OPTIONS } from '@/lib/resume';
import type { ResumeData } from '@/lib/platform.types';

export type StudioTab = 'info' | 'skills' | 'a4';

const inputCls =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none';
const labelCls = 'mb-1.5 block text-xs font-bold text-[var(--ink-2)]';

interface ResumeStudioPanelProps {
  tab: StudioTab;
  setTab: (tab: StudioTab) => void;
  internProfile: StudentInternshipProfile;
  resume: ResumeData;
  gpax: string;
  showGpax: boolean;
  showPhotoOnSheet?: boolean;
  hasAvatar?: boolean;
  trackLocked?: boolean;
  onSyncProfile: (next: StudentInternshipProfile) => void;
  onMajorChange: (major: string) => void;
  onToggleSkill: (skill: string) => void;
  onAddSkill: (skill: string) => void;
  onEducationYearChange: (year: string) => void;
  onProjectTitleChange: (title: string) => void;
  onUpdateResume: <K extends keyof ResumeData>(key: K, value: ResumeData[K]) => void;
  onGpaxChange: (value: string, visible: boolean) => void;
  onTogglePhotoOnSheet?: (next: boolean) => void;
}

export function ResumeStudioPanel({
  tab,
  setTab,
  internProfile,
  resume,
  gpax,
  showGpax,
  showPhotoOnSheet = true,
  hasAvatar = false,
  trackLocked = false,
  onSyncProfile,
  onMajorChange,
  onToggleSkill,
  onAddSkill,
  onEducationYearChange,
  onProjectTitleChange,
  onUpdateResume,
  onGpaxChange,
  onTogglePhotoOnSheet,
}: ResumeStudioPanelProps) {
  const [customSkill, setCustomSkill] = useState('');
  const certsKey = resume.certifications.join('\n');
  const [certsText, setCertsText] = useState(certsKey);
  const [syncedCertsKey, setSyncedCertsKey] = useState(certsKey);
  if (certsKey !== syncedCertsKey) {
    setSyncedCertsKey(certsKey);
    const localNormalized = certsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n');
    if (certsKey !== localNormalized) {
      setCertsText(certsKey);
    }
  }
  const majorSkills = MAJOR_SKILL_CATALOG[internProfile.major] ?? [];
  const allSkills = Array.from(new Set([...majorSkills, ...internProfile.skills]));
  const educationYear = resume.education[0]?.year ?? 'พ.ศ. 2566 – ปัจจุบัน';
  const projectTitle = resume.projects[0]?.name ?? 'โครงงานเด่นประจำสาขาวิชา';

  const handleAddCustomSkill = () => {
    const clean = customSkill.trim();
    if (!clean) return;
    onAddSkill(clean);
    setCustomSkill('');
  };

  return (
    <aside
      data-print-hide
      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] lg:sticky lg:top-20"
    >
      <div className="seg-control mb-5 w-full">
        {(
          [
            ['info', 'ข้อมูลผู้สมัคร'],
            ['skills', 'ทักษะ & โครงงาน'],
            ['a4', 'จัดหน้า A4'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            data-active={tab === key ? 'true' : 'false'}
            onClick={() => setTab(key)}
            className="seg-btn flex-1 justify-center !px-2 !text-xs"
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'info' && (
        <div className="space-y-3.5">
          <label className="block">
            <span className={labelCls}>ชื่อ - นามสกุล</span>
            <input
              className={inputCls}
              value={internProfile.name}
              onChange={(e) => onSyncProfile({ ...internProfile, name: e.target.value })}
              placeholder="เช่น นายเปรมปกรณ์ วิลาทา"
            />
          </label>
          <label className="block">
            <span className={labelCls}>สาขาวิชา (คณะวิทยาศาสตร์และเทคโนโลยี)</span>
            <select
              className={inputCls}
              value={internProfile.major}
              onChange={(e) => onMajorChange(e.target.value)}
            >
              {SCITECH_MAJORS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={`${labelCls} flex items-center gap-1.5`}>
              ประเภทการออกฝึก
              {trackLocked && (
                <span className="badge-amber inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  <Lock className="h-3 w-3" aria-hidden="true" />ล็อกแล้วหลังยื่นใบสมัคร
                </span>
              )}
            </span>
            <select
              className={`${inputCls} disabled:cursor-not-allowed disabled:opacity-70`}
              disabled={trackLocked}
              value={internProfile.track}
              onChange={(e) => onSyncProfile({ ...internProfile, track: e.target.value })}
            >
              {INTERNSHIP_TRACKS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>ปีที่ศึกษา</span>
            <input
              className={inputCls}
              value={educationYear}
              onChange={(e) => onEducationYearChange(e.target.value)}
              placeholder="เช่น พ.ศ. 2566 – ปัจจุบัน"
            />
          </label>
          <label className="block">
            <span className={labelCls}>อีเมลติดต่อ</span>
            <input
              type="email"
              className={inputCls}
              value={resume.email}
              onChange={(e) => onUpdateResume('email', e.target.value)}
              placeholder="name@lru.ac.th"
            />
          </label>
          <label className="block">
            <span className={labelCls}>เบอร์โทรศัพท์</span>
            <input
              className={inputCls}
              value={resume.phone}
              onChange={(e) => onUpdateResume('phone', e.target.value)}
              placeholder="08x-xxx-xxxx"
            />
          </label>
          <label className="block">
            <span className={labelCls}>GitHub หรือลิงก์ผลงาน (ไม่บังคับ)</span>
            <input
              className={inputCls}
              value={resume.github}
              onChange={(e) => onUpdateResume('github', e.target.value)}
              placeholder="https://github.com/username"
            />
          </label>
        </div>
      )}

      {tab === 'skills' && (
        <div className="space-y-4">
          <div>
            <span className={labelCls}>ทักษะประจำสาขา{internProfile.major}</span>
            <div className="flex flex-wrap gap-1.5">
              {allSkills.map((sk) => {
                const selected = internProfile.skills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => onToggleSkill(sk)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {selected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                    {sk}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomSkill();
                  }
                }}
                placeholder="พิมพ์เพิ่มทักษะเอง เช่น PCR, Python, Canva..."
                className={`${inputCls} !py-1.5 !text-xs`}
              />
              <button
                type="button"
                onClick={handleAddCustomSkill}
                className="btn-outline !h-9 shrink-0 !px-3 !text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                เพิ่ม
              </button>
            </div>
          </div>
          <label className="block">
            <span className={labelCls}>ชื่อโครงงานเด่น</span>
            <input
              className={inputCls}
              value={projectTitle}
              onChange={(e) => onProjectTitleChange(e.target.value)}
              placeholder="เช่น ระบบจัดหาสถานที่ฝึกงาน คณะวิทย์ฯ"
            />
          </label>
          <label className="block">
            <span className={labelCls}>รายละเอียดโครงงานหรือผลงานเด่น</span>
            <textarea
              rows={3}
              className={inputCls}
              value={internProfile.projectSummary}
              onChange={(e) => onSyncProfile({ ...internProfile, projectSummary: e.target.value })}
            />
          </label>
          <label className="block">
            <span className={labelCls}>เป้าหมายการฝึกงาน (เกี่ยวกับฉัน)</span>
            <textarea
              rows={3}
              className={inputCls}
              value={resume.summary}
              onChange={(e) => onUpdateResume('summary', e.target.value)}
            />
          </label>
          <label className="block">
            <span className={labelCls}>การอบรม / ใบรับรอง (1 รายการต่อบรรทัด)</span>
            <textarea
              rows={3}
              className={inputCls}
              value={certsText}
              onChange={(e) => {
                const raw = e.target.value;
                setCertsText(raw);
                onUpdateResume(
                  'certifications',
                  raw.split('\n').map((s) => s.trim()).filter(Boolean),
                );
              }}
              placeholder="อบรมเตรียมความพร้อมฝึกประสบการณ์ คณะวิทย์ฯ (44 ชม.)"
            />
          </label>
        </div>
      )}

      {tab === 'a4' && (
        <div className="space-y-4">
          <label className="block">
            <span className={labelCls}>เกรดเฉลี่ยสะสม (GPAX)</span>
            <input
              className={inputCls}
              value={gpax}
              onChange={(e) => onGpaxChange(e.target.value, showGpax)}
            />
          </label>

          <div className="divide-y divide-[var(--border)] text-xs">
            <label className="flex cursor-pointer items-center justify-between py-2.5 font-semibold text-[var(--ink)]">
              <span>แสดง GPAX บนกระดาษ A4</span>
              <input
                type="checkbox"
                checked={showGpax}
                onChange={(e) => onGpaxChange(gpax, e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
            {hasAvatar && onTogglePhotoOnSheet && (
              <label className="flex cursor-pointer items-center justify-between py-2.5 font-semibold text-[var(--ink)]">
                <span>แสดงรูปโปรไฟล์บนกระดาษ A4</span>
                <input
                  type="checkbox"
                  checked={showPhotoOnSheet}
                  onChange={(e) => onTogglePhotoOnSheet(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>
            )}
          </div>

          <p className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/60 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-[var(--accent)]">
            ส่งออกเป็นไฟล์ PDF (A4) เพื่อนำไปแนบคู่กับสำเนาบัตรประชาชนในหน้า <strong>ใบสมัคร &amp; เอกสาร</strong>
          </p>

          <div>
            <span className={labelCls}>โทนสีหัวข้อบนกระดาษ A4</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateResume('accent', undefined)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  resume.accent == null
                    ? 'border-[var(--primary-ink)] bg-[var(--primary-ink)] text-[var(--primary-ink-fg)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-2)]'
                }`}
              >
                คลาสสิก (ขาว-ดำ)
              </button>
              {RESUME_ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateResume('accent', opt.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    resume.accent === opt.id
                      ? 'border-[var(--primary-ink)] bg-[var(--primary-ink)] text-[var(--primary-ink-fg)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-2)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

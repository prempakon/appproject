'use client';

import React, { useState } from 'react';
import {
  INTERNSHIP_PROVINCES,
  SCITECH_MAJORS,
  formatProvinceLabel,
  type InternshipPlace,
} from '@/lib/internshipMatching';

interface AdminManualPostingFormProps {
  onSubmitPosting: (posting: InternshipPlace) => Promise<void>;
}

export function AdminManualPostingForm({ onSubmitPosting }: AdminManualPostingFormProps) {
  const [title, setTitle] = useState('');
  const [org, setOrg] = useState('');
  const [province, setProvince] = useState<string>('เลย');
  const [major, setMajor] = useState<string>('วิทยาการคอมพิวเตอร์');
  const [skills, setSkills] = useState('React, TypeScript, SQL');
  const [allowance, setAllowance] = useState('เบี้ยเลี้ยง 300 บ./วัน');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !org.trim()) return;
    await onSubmitPosting({
      id: `manual-t2-${Date.now()}`,
      tier: 2,
      mono: org.trim().slice(0, 2).toUpperCase(),
      avatarBg: '#ECFDF5',
      avatarFg: '#047857',
      name: title.trim(),
      org: org.trim(),
      province,
      mode: 'เข้าสำนักงาน (Onsite)',
      allowance: allowance.trim() || 'สอบถามหน่วยงาน',
      majors: [major],
      skills: skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      source: 'ประกาศตรงถึงคณะฯ (แอดมินลงข้อมูล)',
      deadline: 'เปิดรับสมัคร',
      description: `ประกาศรับนักศึกษาฝึกงานโดยตรงถึงคณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย สำหรับสาขา${major}`,
    });
    setTitle('');
    setOrg('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-2"
    >
      <input
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="ชื่อตำแหน่งฝึกงาน เช่น นักศึกษาฝึกงานพัฒนาเว็บ"
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)]"
      />
      <input
        required
        value={org}
        onChange={(e) => setOrg(e.target.value)}
        placeholder="ชื่อหน่วยงาน / บริษัท"
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)]"
      />
      <select
        value={province}
        onChange={(e) => setProvince(e.target.value)}
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)]"
      >
        {INTERNSHIP_PROVINCES.map((p) => (
          <option key={p} value={p}>
            {formatProvinceLabel(p)}
          </option>
        ))}
      </select>
      <select
        value={major}
        onChange={(e) => setMajor(e.target.value)}
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)]"
      >
        {SCITECH_MAJORS.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <input
        value={skills}
        onChange={(e) => setSkills(e.target.value)}
        placeholder="ทักษะที่ต้องการ (คั่นด้วยจุลภาค)"
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)]"
      />
      <input
        value={allowance}
        onChange={(e) => setAllowance(e.target.value)}
        placeholder="เบี้ยเลี้ยง เช่น เบี้ยเลี้ยง 300 บ./วัน"
        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink)]"
      />
      <div className="flex justify-end sm:col-span-2">
        <button type="submit" className="btn-brand !h-8 !px-4 !text-xs">
          บันทึกประกาศขึ้นหน้าสำรวจ
        </button>
      </div>
    </form>
  );
}

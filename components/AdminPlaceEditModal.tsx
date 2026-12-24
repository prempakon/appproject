'use client';

import React, { useState } from 'react';
import { Lock, Save, X } from 'lucide-react';
import {
  INTERNSHIP_PROVINCES,
  SCITECH_MAJORS,
  type InternshipPlace,
} from '@/lib/internshipMatching';

interface AdminPlaceEditModalProps {
  place: InternshipPlace;
  onClose: () => void;
  onSave: (updated: InternshipPlace) => void;
}

const INPUT_CLS =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none';
const LABEL_CLS = 'mb-1 block text-[11px] font-bold text-[var(--ink-2)]';

export function AdminPlaceEditModal({ place, onClose, onSave }: AdminPlaceEditModalProps) {
  const [name, setName] = useState(place.name);
  const [role, setRole] = useState(place.role ?? '');
  const [department, setDepartment] = useState(place.department ?? '');
  const [address, setAddress] = useState(place.address ?? '');
  const [province, setProvince] = useState(place.province);
  const [mode, setMode] = useState(place.mode);
  const [allowance, setAllowance] = useState(place.allowance);
  const [majors, setMajors] = useState<string[]>(place.majors);
  const [contactName, setContactName] = useState(place.contactName ?? '');
  const [contactPosition, setContactPosition] = useState(place.contactPosition ?? '');
  const [contactPhone, setContactPhone] = useState(place.contactPhone ?? '');
  const [contactEmail, setContactEmail] = useState(place.contactEmail ?? '');

  const toggleMajor = (m: string) => {
    setMajors((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      ...place,
      name: name.trim(),
      role: role.trim() || undefined,
      department: department.trim() || undefined,
      address: address.trim() || undefined,
      province,
      mode,
      allowance: allowance.trim() || 'สอบถามหน่วยงาน',
      majors: majors.length > 0 ? majors : place.majors,
      contactName: contactName.trim() || undefined,
      contactPosition: contactPosition.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
    });
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h3 className="text-base font-extrabold text-[var(--ink)]">แก้ไขข้อมูลสถานประกอบการ</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[var(--ink-3)] hover:bg-[var(--bg-subtle)]"><X className="h-4 w-4" /></button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={LABEL_CLS}>ชื่อสถานประกอบการ / หน่วยงาน *</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} required />
          </label>
          <label className="block">
            <span className={LABEL_CLS}>ตำแหน่งงานที่รับฝึก</span>
            <input type="text" value={role} onChange={(e) => setRole(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="block">
            <span className={LABEL_CLS}>แผนก / กลุ่มงาน</span>
            <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="block sm:col-span-2">
            <span className={LABEL_CLS}>ที่อยู่เต็มพร้อมรหัสไปรษณีย์</span>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="block">
            <span className={LABEL_CLS}>จังหวัด</span>
            <select value={province} onChange={(e) => setProvince(e.target.value)} className={INPUT_CLS}>
              {INTERNSHIP_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={LABEL_CLS}>รูปแบบการฝึก</span>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className={INPUT_CLS}>
              <option value="Onsite">Onsite</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Online">Online</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className={LABEL_CLS}>เบี้ยเลี้ยง / สวัสดิการ</span>
            <input type="text" value={allowance} onChange={(e) => setAllowance(e.target.value)} className={INPUT_CLS} />
          </label>

          <div className="sm:col-span-2">
            <span className={LABEL_CLS}>สาขาวิชาที่รับ (เลือกได้หลายสาขาจาก 13 หลักสูตร)</span>
            <div className="flex flex-wrap gap-1.5">
              {SCITECH_MAJORS.map((m) => {
                const active = majors.includes(m);
                return (
                  <button key={m} type="button" onClick={() => toggleMajor(m)} className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${active ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-2)]'}`}>
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-1 space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--ink)]">
              <Lock className="h-3.5 w-3.5 text-[var(--amber-text)]" />
              ข้อมูลผู้รับหนังสือราชการ (PDPA: เก็บเฉพาะฝั่งเจ้าหน้าที่ ไม่แสดงสาธารณะ)
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="ชื่อผู้รับเอกสาร / หัวหน้าหน่วยงาน" className={INPUT_CLS} />
              <input type="text" value={contactPosition} onChange={(e) => setContactPosition(e.target.value)} placeholder="ตำแหน่งผู้รับเอกสาร" className={INPUT_CLS} />
              <input type="text" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="เบอร์โทรศัพท์ติดต่อหน่วยงาน" className={INPUT_CLS} />
              <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="อีเมลติดต่อหน่วยงาน" className={INPUT_CLS} />
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-outline !h-9 !px-4 !text-xs">ยกเลิก</button>
          <button type="submit" className="btn-brand !h-9 !px-5 !text-xs"><Save className="h-3.5 w-3.5" />บันทึกการแก้ไข</button>
        </div>
      </form>
    </div>
  );
}

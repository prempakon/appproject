'use client';

import React from 'react';
import { X } from 'lucide-react';

interface PdpaConsentModalProps {
  open: boolean;
  onClose: () => void;
  onAccept: () => void;
}

const PDPA_ITEMS = [
  {
    title: '1. การเก็บรวบรวมข้อมูล:',
    body: 'ระบบจัดเก็บชื่อ-นามสกุล อีเมล สาขาวิชา ทักษะ โครงงาน และสถานะการสมัครฝึกงาน เพื่อใช้คัดกรองสถานที่ฝึกงานและจัดทำเรซูเม่ A4',
  },
  {
    title: '2. การจับคู่สถานที่ฝึกงาน:',
    body: 'ประมวลผลตามเงื่อนไขสาขา ทักษะ และโครงงานที่นักศึกษาระบุเทียบกับฐานข้อมูลฝึกงานจริงของคณะฯ และประกาศรับฝึกงาน โดยไม่มีการส่งข้อมูลไปประมวลผลด้วยระบบอัตโนมัติภายนอก',
  },
  {
    title: '3. การควบคุมสิทธิ์เปิดเผยข้อมูล:',
    body: 'ข้อมูลโปรไฟล์ เรซูเม่ และเอกสารแนบใบสมัครถูกจัดเก็บแยกสิทธิ์ตามบัญชีผู้ใช้ แสดงเฉพาะเจ้าของบัญชี อาจารย์ที่ปรึกษา และเจ้าหน้าที่คณะฯ ตามบทบาทเท่านั้น',
  },
  {
    title: '4. สิทธิ์ของเจ้าของข้อมูล:',
    body: 'สามารถแก้ไขข้อมูลส่วนตัว ทักษะ หรือขอลบบัญชีและข้อมูลออกจากระบบได้ทุกเมื่อ',
  },
] as const;

export function PdpaConsentModal({ open, onClose, onAccept }: PdpaConsentModalProps) {
  if (!open) return null;

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="pdpa-modal-title">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-3.5">
          <div>
            <h3 id="pdpa-modal-title" className="text-lg font-extrabold text-[var(--ink)]">นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)</h3>
            <p className="mt-0.5 text-xs text-[var(--ink-3)]">LRU Intern · คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย</p>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดหน้าต่างนโยบายคุ้มครองข้อมูลส่วนบุคคล" className="rounded-lg p-1.5 text-[var(--ink-3)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 max-h-[58vh] space-y-3 overflow-y-auto pr-1 text-[13.5px] leading-relaxed text-[var(--ink-2)]">
          {PDPA_ITEMS.map((item) => (
            <p key={item.title}>
              <strong className="font-bold text-[var(--ink)]">{item.title}</strong> {item.body}
            </p>
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-[var(--border)] pt-4">
          <button type="button" onClick={onClose} className="btn-outline !h-10 !px-4">
            ปิด
          </button>
          <button type="button" onClick={onAccept} className="btn-brand !h-10 !px-5">
            รับทราบและยินยอม
          </button>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import { Check, Pencil, Plus, X } from 'lucide-react';
import {
  MAJOR_SKILL_CATALOG,
  type StudentInternshipProfile,
} from '@/lib/internshipMatching';

interface InternshipQuickBarProps {
  profile: StudentInternshipProfile;
  trayOpen: boolean;
  onToggleTray: () => void;
  onToggleSkill: (skill: string) => void;
}

export function InternshipQuickBar({
  profile,
  trayOpen,
  onToggleTray,
  onToggleSkill,
}: InternshipQuickBarProps) {
  const majorSkills = MAJOR_SKILL_CATALOG[profile.major] ?? [];

  return (
    <section className="mb-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-bold text-[var(--ink)]">
            สาขา{profile.major}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {profile.skills.length > 0 ? (
              profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-border)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => onToggleSkill(skill)}
                    aria-label={`ลบทักษะ ${skill}`}
                    className="opacity-65 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            ) : (
              <span className="text-xs text-[var(--ink-2)]">ยังไม่ได้เลือกทักษะ</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTray}
            className="btn-outline !h-7 !px-2.5 !text-xs"
          >
            {trayOpen ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
            {trayOpen ? 'ปิด' : 'ทักษะ'}
          </button>
          <Link
            href="/profile"
            className="btn-outline !h-7 !px-2.5 !text-xs"
            title="แก้ไขข้อมูลและทักษะทั้งหมด"
          >
            <Pencil className="h-3 w-3" />
            แก้ไขข้อมูลทั้งหมด
          </Link>
        </div>
      </div>

      {trayOpen && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[var(--accent-border)] pt-2.5">
          {majorSkills.map((skill) => {
            const selected = profile.skills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => onToggleSkill(skill)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {selected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {skill}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

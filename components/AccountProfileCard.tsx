'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Camera, Loader2, Save } from 'lucide-react';
import type { UserRole } from '@/lib/database.types';

export interface ProfileFeedback {
  type: 'success' | 'error';
  message: string;
}

interface AccountProfileCardProps {
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  major: string;
  uploadingAvatar: boolean;
  saving: boolean;
  feedback: ProfileFeedback | null;
  onAvatarFile: (file: File) => void;
  onSaveProfile: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  student: 'นักศึกษา',
  advisor: 'อาจารย์ที่ปรึกษา',
  admin: 'เจ้าหน้าที่คณะฯ',
};

function getInitials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const prefix = (email.split('@')[0] ?? '').replace(/[^\p{L}\p{N}]/gu, '');
  return prefix ? prefix.slice(0, 2).toUpperCase() : '?';
}

export function AccountProfileCard({
  name,
  email,
  role,
  avatarUrl,
  major,
  uploadingAvatar,
  saving,
  feedback,
  onAvatarFile,
  onSaveProfile,
}: AccountProfileCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const displayName = name.trim() || email.split('@')[0] || 'ผู้ใช้งาน';
  const backHref = role === 'admin' ? '/admin' : role === 'advisor' ? '/advisor' : null;

  return (
    <section className="mb-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadingAvatar}
              aria-label="เปลี่ยนรูปโปรไฟล์"
              title="คลิกเพื่อเปลี่ยนรูปโปรไฟล์ (JPG/PNG/WebP สูงสุด 5 MB)"
              className="group relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--border-strong)] bg-[var(--accent-soft)] text-lg font-extrabold text-[var(--accent)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <span>{getInitials(name, email)}</span>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                {uploadingAvatar ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Camera className="h-5 w-5" aria-hidden="true" />}
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onAvatarFile(file); }} />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-extrabold text-[var(--ink)]">{displayName}</h2>
              <span className="badge-cobalt rounded-md px-2 py-0.5 text-[11px] font-bold">
                {ROLE_LABELS[role]}
              </span>
            </div>
            <p className="truncate text-xs font-medium text-[var(--ink-2)]">
              {email || 'ยังไม่ได้ระบุอีเมล'}
              {major ? ` · ${major}` : ''}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[var(--ink-3)]">
              คณะวิทยาศาสตร์และเทคโนโลยี · มหาวิทยาลัยราชภัฏเลย · คลิกที่รูปเพื่อเปลี่ยนรูปโปรไฟล์
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {backHref && (
            <Link href={backHref} className="btn-outline !h-10 !px-4 !text-xs">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {role === 'admin' ? 'กลับหน้าแอดมิน' : 'กลับหน้าอาจารย์'}
            </Link>
          )}
          <button
            type="button"
            onClick={onSaveProfile}
            disabled={saving || uploadingAvatar}
            className="btn-brand !h-10 !px-5 !text-xs"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${feedback.type === 'success' ? 'border-[var(--verified-border)] bg-[var(--verified-bg)] text-[var(--verified-text)]' : 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)]'}`}>
          {feedback.message}
        </div>
      )}
    </section>
  );
}

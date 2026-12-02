'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentRole } from '@/lib/auth';
import { getMyProfile, upsertMyProfile } from '@/lib/profiles';
import { uploadAvatarReal } from '@/lib/storage';
import { listAdvisorsDirectory } from '@/lib/academic';
import { supabase } from '@/lib/supabaseClient';
import { USER_STATUS_OPTIONS, type Profile, type UserStatus } from '@/lib/database.types';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LEGACY_BIO = 'ยังไม่ได้กรอก';

type Feedback = { type: 'success' | 'error'; message: string } | null;

function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function initialsFrom(firstName: string, lastName: string, email: string) {
  const first = firstName.trim();
  const last = lastName.trim();
  if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
  const single = first || last;
  if (single) return single.slice(0, 2).toUpperCase();
  const prefix = (email.split('@')[0] ?? '').replace(/[^\p{L}\p{N}]/gu, '');
  return prefix ? prefix.slice(0, 2).toUpperCase() : '?';
}

function readLocalProfile(): Partial<Profile> | null {
  try {
    const saved = window.localStorage.getItem('userProfile');
    if (!saved) return null;
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Partial<Profile>;
  } catch {
    return null;
  }
}

export default function ProfilePage() {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [backHref, setBackHref] = useState('/main');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const [advisorLabel, setAdvisorLabel] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [userStatus, setUserStatus] = useState<UserStatus | ''>('');
  const [institution, setInstitution] = useState('');
  const [major, setMajor] = useState('');
  const [bio, setBio] = useState('');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (cancelled) return;

      const user = authData.user;
      if (authError || !user) {
        router.replace('/login?redirect=/profile');
        return;
      }

      setUserId(user.id);
      setEmail(user.email ?? '');

      const [db, role, advisors] = await Promise.all([
        getMyProfile(user.id).catch(() => null),
        getCurrentRole().catch(() => 'student' as const),
        listAdvisorsDirectory().catch(() => []),
      ]);
      if (cancelled) return;

      if (role === 'admin') setBackHref('/admin');
      else if (role === 'advisor') setBackHref('/advisor');
      else setBackHref('/main');

      const local = readLocalProfile();

      const nameSource = db?.name || (typeof local?.name === 'string' ? local.name : '');
      const { firstName: first, lastName: last } = splitName(nameSource);

      setFirstName(first);
      setLastName(last);
      setUserStatus(db?.user_status ?? '');
      setInstitution(db?.institution ?? (typeof local?.institution === 'string' ? local.institution : ''));
      setMajor(
        db?.major && db.major !== '-'
          ? db.major
          : typeof local?.major === 'string' && local.major !== '-'
            ? local.major
            : '',
      );
      const bioSource = db?.bio ?? (typeof local?.bio === 'string' ? local.bio : '');
      setBio(bioSource === LEGACY_BIO ? '' : bioSource ?? '');
      setAvatarUrl(db?.avatar_url ?? null);

      if (db?.advisor_id) {
        const adv = advisors.find((a) => a.id === db.advisor_id);
        if (adv) setAdvisorLabel(`${adv.name} (${adv.email})`);
      }
      setLoading(false);
    })().catch((error: unknown) => {
      if (cancelled) return;
      setFeedback({
        type: 'error',
        message: `โหลดข้อมูลโปรไฟล์ไม่สำเร็จ: ${error instanceof Error ? error.message : 'ไม่ทราบสาเหตุ'}`,
      });
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const displayName = fullName || 'ผู้ใช้';
  const initials = initialsFrom(firstName, lastName, email);

  const persistLocalProfile = (patch: {
    name: string;
    avatarUrl: string | null;
    institution: string;
    major: string;
    bio: string;
    userStatus: UserStatus | '';
  }) => {
    try {
      window.localStorage.setItem(
        'userProfile',
        JSON.stringify({
          name: patch.name,
          avatar: patch.avatarUrl ?? '',
          institution: patch.institution,
          major: patch.major,
          bio: patch.bio || LEGACY_BIO,
          userStatus: patch.userStatus,
        }),
      );
      if (email) window.localStorage.setItem('userEmail', email);
    } catch {
      // Non-critical local mirror.
    }
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !userId) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setFeedback({ type: 'error', message: 'รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP' });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setFeedback({ type: 'error', message: 'ขนาดรูปโปรไฟล์ต้องไม่เกิน 5 MB' });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const publicUrl = `${await uploadAvatarReal(userId, file)}?t=${Date.now()}`;
      await upsertMyProfile(userId, { email, avatar_url: publicUrl });
      setAvatarUrl(publicUrl);
      persistLocalProfile({
        name: displayName,
        avatarUrl: publicUrl,
        institution: institution.trim(),
        major: major.trim(),
        bio: bio.trim(),
        userStatus,
      });
      setFeedback({ type: 'success', message: 'อัปเดตรูปโปรไฟล์เรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: `อัปโหลดรูปโปรไฟล์ไม่สำเร็จ: ${err instanceof Error ? err.message : 'ไม่ทราบสาเหตุ'}`,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId) return;
    if (!fullName) {
      setFeedback({ type: 'error', message: 'กรุณากรอกชื่อ-นามสกุล' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const saved = await upsertMyProfile(userId, {
        email,
        name: fullName,
        institution: institution.trim() || null,
        major: major.trim() || null,
        user_status: userStatus || null,
        bio: bio.trim() || LEGACY_BIO,
      });
      persistLocalProfile({
        name: saved.name,
        avatarUrl,
        institution: saved.institution ?? '',
        major: saved.major ?? '',
        bio: bio.trim(),
        userStatus,
      });
      setFeedback({ type: 'success', message: 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: `บันทึกข้อมูลไม่สำเร็จ: ${err instanceof Error ? err.message : 'ไม่ทราบสาเหตุ'}`,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-mesh p-6">
        <p className="animate-pulse text-sm font-bold text-slate-600">กำลังโหลดข้อมูลโปรไฟล์...</p>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-mesh px-4 py-8">
      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-xl backdrop-blur-md sm:p-8">
        <div className="flex flex-col items-center border-b border-slate-100 pb-6 text-center">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={`รูปโปรไฟล์ของ ${displayName}`}
              className="mx-auto h-24 w-24 rounded-full border-2 border-slate-200 object-cover shadow-sm"
            />
          ) : (
            <div
              aria-label={`อักษรย่อของ ${displayName}`}
              className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#831843] via-[#E11D48] to-[#F97316] text-2xl font-black text-white"
            >
              {initials}
            </div>
          )}

          <h1 className="mt-4 text-2xl font-black text-slate-900">{displayName}</h1>
          {email && <p className="mt-1 text-xs font-medium text-slate-400">{email}</p>}

          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            disabled={uploading}
            className="mt-4 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 disabled:opacity-60"
          >
            {uploading ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูปโปรไฟล์'}
          </button>
          <p className="mt-2 text-[11px] font-medium text-slate-400">JPG, PNG หรือ WEBP — ไม่เกิน 5MB</p>
        </div>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-5 rounded-xl border px-4 py-3 text-xs font-bold ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {feedback.type === 'success' ? '✓ ' : '⚠ '}
            {feedback.message}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-extrabold text-slate-700">ชื่อจริง</span>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="เช่น สมชาย"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-extrabold text-slate-700">นามสกุล</span>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="เช่น ใจดี"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-extrabold text-slate-700">สถานะปัจจุบัน</span>
              <select
                value={userStatus}
                onChange={(e) => setUserStatus(e.target.value as UserStatus | '')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="">ยังไม่ระบุ</option>
                {USER_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-extrabold text-slate-700">สถานศึกษา / องค์กรปัจจุบัน (ไม่บังคับ)</span>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="เช่น มหาวิทยาลัย, บริษัท หรือองค์กร"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-extrabold text-slate-700">สาขาวิชา / สายงานที่เชี่ยวชาญ</span>
            <input
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="เช่น วิทยาการคอมพิวเตอร์, การตลาด, นักพัฒนาเว็บ"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>

          {advisorLabel && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600">
              อาจารย์ที่ปรึกษาประจำตัว: <span className="text-slate-900">{advisorLabel}</span>
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-extrabold text-slate-700">คำอธิบายตัวตน (BIO)</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              placeholder="เล่าสั้น ๆ ว่าคุณทำอะไร ถนัดอะไร และกำลังมองหาโอกาสแบบไหน"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => router.push(backHref)}
              className="flex-1 rounded-full border border-slate-200 py-3.5 text-sm font-extrabold text-slate-600 transition-colors hover:bg-slate-50"
            >
              ← กลับหน้าหลัก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-full bg-[#141418] py-3.5 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#27272F] active:scale-[0.99] disabled:opacity-60"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลโปรไฟล์'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

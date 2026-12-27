'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Lock, Plus } from 'lucide-react';
import { AccountProfileCard, type ProfileFeedback } from '@/components/AccountProfileCard';
import { fetchStudentPreferencesFromDb } from '@/lib/internshipAdmin';
import { isTrackLockedForEmail, pushNotification, setTrackLockForEmail } from '@/lib/internshipWorkflow';
import { insertNotificationToDb } from '@/lib/internshipWorkflowDb';
import { getCurrentRole, getSessionUser } from '@/lib/auth';
import type { UserRole } from '@/lib/database.types';
import { getMyProfile, PLACEHOLDER_PROFILE_NAMES, upsertMyProfile } from '@/lib/profiles';
import { uploadAvatarReal } from '@/lib/storage';
import {
  INTERNSHIP_TRACKS,
  MAJOR_SKILL_CATALOG,
  SCITECH_MAJORS,
  type StudentInternshipProfile,
} from '@/lib/internshipMatching';
import {
  DEFAULT_STUDENT_PROFILE,
  PROFILE_CHANGE_EVENT,
  loadStudentInternshipProfile,
  markOnboardingCompleted,
  saveStudentInternshipProfile,
} from '@/lib/internships';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const INSTITUTION = 'มหาวิทยาลัยราชภัฏเลย';
const FACULTY = 'คณะวิทยาศาสตร์และเทคโนโลยี';

const inputCls =
  'w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none';
const labelCls = 'mb-1.5 block text-xs font-bold text-[var(--ink-2)]';

function writeLocalProfileCache(patch: { name: string; email: string; major: string; avatar?: string | null }) {
  try {
    const raw = window.localStorage.getItem('userProfile');
    const prev = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    window.localStorage.setItem('userProfile', JSON.stringify({ ...prev, ...patch, avatar: patch.avatar ?? prev.avatar ?? undefined }));
    window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
  } catch { /* ignore storage errors */ }
}

export default function ProfileSkillsPage() {
  return <Suspense><ProfileSkillsContent /></Suspense>;
}

function ProfileSkillsContent() {
  const searchParams = useSearchParams();
  const isFirstSetup = searchParams.get('setup') === '1';

  const [role, setRole] = useState<UserRole>('student');
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<ProfileFeedback | null>(null);
  const [customSkill, setCustomSkill] = useState('');
  const [showUnlockBox, setShowUnlockBox] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [unlockSent, setUnlockSent] = useState(false);
  const [staffMajor, setStaffMajor] = useState('');
  const [staffBio, setStaffBio] = useState('');
  const [profile, setProfile] = useState<StudentInternshipProfile>(DEFAULT_STUDENT_PROFILE);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const loaded = loadStudentInternshipProfile();
      setProfile(
        isFirstSetup && (!loaded.name.trim() || PLACEHOLDER_PROFILE_NAMES.has(loaded.name.trim()))
          ? { ...loaded, name: '' }
          : loaded,
      );
    }, 0);

    (async () => {
      try {
        const user = await getSessionUser();
        if (!user || !active) return;
        setUserId(user.id);
        setUserEmail(user.email ?? '');

        const currentRole = (await getCurrentRole()) ?? 'student';
        if (!active) return;
        setRole(currentRole);

        const [db, dbPrefs] = await Promise.all([
          getMyProfile(user.id).catch(() => null),
          fetchStudentPreferencesFromDb(user.id),
        ]);
        if (!active) return;
        if (db) {
          setAvatarUrl(db.avatar_url || null);
          setStaffMajor(db.major ?? '');
          setStaffBio(db.bio ?? '');
        }
        const dbLocked = dbPrefs?.trackLocked ?? null;
        if (dbLocked !== null && user.email) {
          setTrackLockForEmail(user.email.toLowerCase(), dbLocked);
        }
        if (dbPrefs) markOnboardingCompleted(true);

        const dbName = db?.name?.trim() ?? '';
        const isPlaceholder = !dbName || PLACEHOLDER_PROFILE_NAMES.has(dbName);
        setProfile((prev) => ({
          ...prev,
          name: isFirstSetup && isPlaceholder && currentRole === 'student' ? '' : dbName || prev.name,
          major:
            dbPrefs?.major && (SCITECH_MAJORS as readonly string[]).includes(dbPrefs.major)
              ? dbPrefs.major
              : db?.major && (SCITECH_MAJORS as readonly string[]).includes(db.major)
                ? db.major
                : prev.major,
          track: dbPrefs?.track ?? prev.track,
          trackLocked: dbLocked !== null ? dbLocked : prev.trackLocked,
          skills: dbPrefs?.skills && dbPrefs.skills.length > 0 ? dbPrefs.skills : prev.skills,
          projectSummary: dbPrefs?.projectSummary?.trim() || db?.bio?.trim() || prev.projectSummary,
        }));
      } catch {
        // Keep editable form state even if preload fails.
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isFirstSetup]);

  const isStaff = role === 'admin' || role === 'advisor';
  const trackLocked = userEmail
    ? isTrackLockedForEmail(userEmail)
    : Boolean(profile.trackLocked);
  const majorSkills = MAJOR_SKILL_CATALOG[profile.major] ?? [];
  const allSkillChoices = Array.from(new Set([...majorSkills, ...profile.skills]));

  const toggleSkill = (skill: string) => {
    setProfile((prev) => ({
      ...prev,
      skills: prev.skills.includes(skill) ? prev.skills.filter((s) => s !== skill) : [...prev.skills, skill],
    }));
  };

  const handleAddCustomSkill = () => {
    const clean = customSkill.trim();
    if (!clean) return;
    if (!profile.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setProfile((prev) => ({ ...prev, skills: [...prev.skills, clean] }));
    }
    setCustomSkill('');
  };

  const handleSendUnlockRequest = () => {
    const reason = unlockReason.trim() || 'ต้องการเปลี่ยนประเภทการออกฝึกเนื่องจากกดเลือกผิด';
    const studentName = profile.name.trim() || userEmail || 'นักศึกษา';
    const adminPayload = {
      targetRole: 'admin' as const,
      title: 'คำขอปลดล็อกประเภทการฝึก',
      message: `${studentName} (${userEmail}): ${reason}`,
      link: '/admin',
    };
    pushNotification(adminPayload, { toEmail: 'etc.sci.lru@gmail.com', eventType: 'unlock_request' });
    void insertNotificationToDb(adminPayload);
    const stuPayload = {
      targetRole: 'student' as const,
      targetEmail: userEmail,
      title: 'ส่งคำขอปลดล็อกประเภทการฝึกแล้ว',
      message: 'แจ้งเจ้าหน้าที่ศูนย์ฝึกฯ เรียบร้อย รอเจ้าหน้าที่ปลดล็อกให้ในระบบ',
      link: '/profile',
    };
    pushNotification(stuPayload);
    void insertNotificationToDb(stuPayload);
    setUnlockSent(true);
    setShowUnlockBox(false);
    setUnlockReason('');
    setFeedback({ type: 'success', message: 'ส่งคำขอปลดล็อกไปยังเจ้าหน้าที่ศูนย์ฝึกฯ เรียบร้อยแล้ว' });
  };

  const handleAvatarFile = async (file: File) => {
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setFeedback({ type: 'error', message: 'รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น' });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setFeedback({ type: 'error', message: 'รูปโปรไฟล์ต้องมีขนาดไม่เกิน 5 MB' });
      return;
    }
    if (!userId || !userEmail) {
      setFeedback({ type: 'error', message: 'ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
      return;
    }
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const publicUrl = await uploadAvatarReal(userId, file);
      const cacheBusted = `${publicUrl}?t=${Date.now()}`;
      await upsertMyProfile(userId, { email: userEmail, avatar_url: publicUrl });
      setAvatarUrl(cacheBusted);
      writeLocalProfileCache({ name: profile.name.trim() || userEmail.split('@')[0] || 'ผู้ใช้งาน', email: userEmail, major: isStaff ? staffMajor : profile.major, avatar: cacheBusted });
      setFeedback({ type: 'success', message: 'อัปโหลดรูปโปรไฟล์เรียบร้อยแล้ว' });
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error && err.message ? `อัปโหลดรูปไม่สำเร็จ: ${err.message}` : 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ' });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const saveProfile = async () => {
    const cleanName = profile.name.trim();
    if (!cleanName || (!isStaff && PLACEHOLDER_PROFILE_NAMES.has(cleanName))) {
      setFeedback({ type: 'error', message: 'กรุณากรอกชื่อ - นามสกุลจริงของคุณก่อนบันทึก' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const nextMajor = isStaff ? staffMajor.trim() || null : profile.major;
      const nextBio = isStaff ? staffBio.trim() : profile.projectSummary.trim();
      const nextProfile: StudentInternshipProfile = {
        ...profile,
        name: cleanName,
        trackLocked,
      };

      if (!isStaff) {
        setProfile(nextProfile);
        saveStudentInternshipProfile(nextProfile);
        markOnboardingCompleted(true);
      }

      if (userId && userEmail) {
        await upsertMyProfile(userId, { email: userEmail, name: cleanName, institution: INSTITUTION, faculty: FACULTY, major: nextMajor, bio: nextBio || undefined });
      }
      writeLocalProfileCache({ name: cleanName, email: userEmail, major: nextMajor ?? '', avatar: avatarUrl });
      setFeedback({ type: 'success', message: 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว' });
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: err instanceof Error && err.message ? `บันทึกโปรไฟล์ไม่สำเร็จ: ${err.message}` : 'บันทึกโปรไฟล์ลงระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[860px] px-4 py-6 md:px-6 md:py-7">
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
          {isStaff ? 'โปรไฟล์บัญชีผู้ใช้' : 'โปรไฟล์และทักษะของฉัน'}
        </h1>
        <p className="mt-0.5 text-sm text-[var(--ink-2)]">
          {isStaff
            ? 'ดูและแก้ไขข้อมูลบัญชีส่วนตัวของคุณ รวมถึงรูปโปรไฟล์ที่ใช้แสดงในระบบ'
            : 'ดูและแก้ไขข้อมูลส่วนตัว รูปโปรไฟล์ และทักษะที่มีได้ตลอดเวลา แล้วกดบันทึกเพื่อนำไปใช้จับคู่ที่ฝึกงานและเรซูเม่ A4'}
        </p>
      </div>

      {isFirstSetup && !isStaff && (
        <div className="mb-5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-semibold text-[var(--accent)]">
          กรุณากรอกชื่อ-นามสกุล สาขาวิชา และทักษะของคุณ แล้วกดบันทึกก่อนเริ่มใช้งานระบบหาที่ฝึกงาน
        </div>
      )}

      <AccountProfileCard name={profile.name} email={userEmail} role={role} avatarUrl={avatarUrl} major={isStaff ? staffMajor : profile.major} uploadingAvatar={uploadingAvatar} saving={saving} feedback={feedback} onAvatarFile={(file) => void handleAvatarFile(file)} onSaveProfile={() => void saveProfile()} />

      {isStaff ? (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
          <h2 className="text-base font-bold text-[var(--ink)]">ข้อมูลบัญชีและสังกัด</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className={labelCls}>ชื่อ - นามสกุล</span>
              <input type="text" value={profile.name} onChange={(e) => { setFeedback(null); setProfile((p) => ({ ...p, name: e.target.value })); }} placeholder="กรอกชื่อ-นามสกุล" className={inputCls} />
            </label>
            <label className="block sm:col-span-2">
              <span className={labelCls}>สาขาวิชา / สังกัด</span>
              <input type="text" value={staffMajor} onChange={(e) => setStaffMajor(e.target.value)} placeholder="เช่น สาขาวิทยาการคอมพิวเตอร์ หรือ สำนักงานคณบดี" className={inputCls} />
            </label>
            <label className="block sm:col-span-2">
              <span className={labelCls}>เกี่ยวกับฉัน / ช่องทางติดต่อ</span>
              <textarea rows={3} value={staffBio} onChange={(e) => setStaffBio(e.target.value)} placeholder="ระบุห้องทำงาน เวลาให้คำปรึกษา หรือเบอร์ติดต่อภายใน" className={inputCls} />
            </label>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
              <h2 className="text-base font-bold text-[var(--ink)]">1. ข้อมูลพื้นฐานและสาขาวิชา</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-2)]">ใช้คัดกรองสถานที่ฝึกงานที่รับสาขาของคุณเป็นหลัก</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className={labelCls}>ชื่อ - นามสกุล</span>
                  <input type="text" value={profile.name} onChange={(e) => { setFeedback(null); setProfile((p) => ({ ...p, name: e.target.value })); }} placeholder="เช่น นายเปรมปกรณ์ วิลาทา" className={inputCls} />
                </label>
                <label className="block">
                  <span className={labelCls}>สาขาวิชา ({FACULTY})</span>
                  <select value={profile.major} onChange={(e) => { const m = e.target.value; setProfile((p) => ({ ...p, major: m, skills: (MAJOR_SKILL_CATALOG[m] ?? []).slice(0, 4) })); }} className={inputCls}>
                    {SCITECH_MAJORS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className={`${labelCls} flex items-center gap-1.5`}>
                    ประเภทการออกฝึก
                    {trackLocked && (
                      <span className="badge-amber inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold">
                        <Lock className="h-3 w-3" aria-hidden="true" />ล็อกแล้ว
                      </span>
                    )}
                  </span>
                  <select
                    value={profile.track}
                    disabled={trackLocked}
                    onChange={(e) => setProfile((p) => ({ ...p, track: e.target.value }))}
                    className={`${inputCls} disabled:cursor-not-allowed disabled:opacity-70`}
                  >
                    {INTERNSHIP_TRACKS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <p className="mt-1 text-[11px] text-[var(--ink-3)]">
                    {trackLocked
                      ? 'ล็อกแล้วหลังยื่นใบสมัครฝึกงาน หากจำเป็นต้องเปลี่ยนกรุณาติดต่อเจ้าหน้าที่คณะฯ'
                      : 'เลือกไว้ล่วงหน้าได้ และระบบจะล็อกทันทีเมื่อกดยื่นใบสมัครฝึกงานจริง'}
                  </p>
                  {trackLocked && (
                    <div className="mt-2 space-y-2 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)]/60 p-3 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--amber-text)]">
                          ติดต่อศูนย์ฝึกฯ: <a href="mailto:etc.sci.lru@gmail.com" className="underline">etc.sci.lru@gmail.com</a>
                        </span>
                        {!unlockSent && (
                          <button type="button" onClick={() => setShowUnlockBox((v) => !v)} className="font-bold text-[var(--accent)] hover:underline">
                            {showUnlockBox ? 'ปิด' : 'ส่งคำขอปลดล็อกถึงเจ้าหน้าที่'}
                          </button>
                        )}
                      </div>
                      {unlockSent && (
                        <p className="font-bold text-[var(--verified-text)]">✓ ส่งคำขอปลดล็อกเข้ากระดิ่งเจ้าหน้าที่แล้ว</p>
                      )}
                      {showUnlockBox && (
                        <div className="flex gap-2">
                          <input type="text" value={unlockReason} onChange={(e) => setUnlockReason(e.target.value)} placeholder="ระบุเหตุผล เช่น กดเลือกประเภทผิด" className={`${inputCls} !py-1.5 !text-xs`} />
                          <button type="button" onClick={handleSendUnlockRequest} className="btn-brand !h-8 shrink-0 !px-3 !text-xs">ส่งคำขอ</button>
                        </div>
                      )}
                    </div>
                  )}
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
              <h2 className="text-base font-bold text-[var(--ink)]">2. ทักษะที่มีและโครงงานเด่น</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-2)]">คลิกเลือกทักษะประจำสาขา หรือพิมพ์เพิ่มทักษะอื่นๆ ที่คุณทำได้เอง</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {allSkillChoices.map((skill) => {
                  const selected = profile.skills.includes(skill);
                  return (
                    <button key={skill} type="button" onClick={() => toggleSkill(skill)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${selected ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'}`}>
                      {selected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {skill}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3.5 flex gap-2">
                <input type="text" value={customSkill} onChange={(e) => setCustomSkill(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomSkill(); } }} placeholder="พิมพ์เพิ่มทักษะเอง เช่น Flutter, Figma, Arduino..." className={inputCls} />
                <button type="button" onClick={handleAddCustomSkill} className="btn-outline shrink-0 !text-xs"><Plus className="h-4 w-4" />เพิ่มทักษะ</button>
              </div>
            <label className="mt-4 block">
              <span className={labelCls}>สรุปโครงงานหรือผลงานเด่น (ส่งไปแสดงในเรซูเม่ A4)</span>
              <textarea rows={3} value={profile.projectSummary} onChange={(e) => setProfile((p) => ({ ...p, projectSummary: e.target.value }))} className={inputCls} />
            </label>
          </section>
        </div>
      )}
    </main>
  );
}

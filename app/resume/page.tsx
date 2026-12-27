'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, Printer, Save } from 'lucide-react';
import ResumePreview from '@/components/ResumePreview';
import { ResumeStudioPanel, type StudioTab } from '@/components/ResumeStudioPanel';
import { Toast } from '@/components/Toast';
import { fetchStudentPreferencesFromDb } from '@/lib/internshipAdmin';
import { MAJOR_SKILL_CATALOG, type StudentInternshipProfile } from '@/lib/internshipMatching';
import {
  DEFAULT_STUDENT_PROFILE,
  loadStudentInternshipProfile,
  saveStudentInternshipProfile,
} from '@/lib/internships';
import { isTrackLockedForEmail } from '@/lib/internshipWorkflow';
import { downloadElementAsPdf } from '@/lib/pdf';
import {
  emptyResume,
  loadMySavedResume,
  loadResumeDraft,
  makeResumeSlug,
  newId,
  savePublicResume,
  saveResumeDraft,
} from '@/lib/resume';
import type { ResumeData } from '@/lib/platform.types';

export default function ResumeStudioPage() {
  const previewRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<StudioTab>('info');
  const [internProfile, setInternProfile] = useState<StudentInternshipProfile>(DEFAULT_STUDENT_PROFILE);
  const [resume, setResume] = useState<ResumeData>(() => emptyResume());
  const [ready, setReady] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [showPhotoOnSheet, setShowPhotoOnSheet] = useState(true);
  const [slug, setSlug] = useState<string | null>(null);
  const [gpax, setGpax] = useState('3.45');
  const [showGpax, setShowGpax] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ip = loadStudentInternshipProfile();
      const draft = loadResumeDraft();

      let nextResume: ResumeData =
        draft ??
        emptyResume({
          fullName: ip.name,
          headline: `นักศึกษาสาขาวิชา${ip.major} • คณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย`,
          location: '',
          summary: `ประสงค์สมัครเข้า${ip.track}ในสายงานที่เกี่ยวข้องกับสาขาวิชา${ip.major} เพื่อนำความรู้และทักษะไปประยุกต์ใช้ในการปฏิบัติงานจริง`,
          skills: ip.skills,
          education: [
            {
              id: newId(),
              degree: `วิทยาศาสตรบัณฑิต สาขาวิชา${ip.major}`,
              institution: 'มหาวิทยาลัยราชภัฏเลย — คณะวิทยาศาสตร์และเทคโนโลยี',
              year: 'พ.ศ. 2566 – ปัจจุบัน',
              gpa: '3.45',
            },
          ],
          projects: [
            {
              id: newId(),
              name: 'โครงงานเด่นประจำสาขาวิชา',
              detail: ip.projectSummary,
              link: '',
            },
          ],
        });

      if (nextResume.location) {
        nextResume = { ...nextResume, location: '' };
      }

      if (nextResume.skills.length === 0 && ip.skills.length > 0) {
        nextResume = { ...nextResume, skills: ip.skills };
      }

      try {
        const { getSessionUser } = await import('@/lib/auth');
        const { getMyProfile } = await import('@/lib/profiles');
        const user = await getSessionUser();
        if (user && !cancelled) {
          setUserId(user.id);
          setUserEmail((user.email ?? '').toLowerCase());
          const [dbProfile, saved, dbPrefs] = await Promise.all([
            getMyProfile(user.id),
            loadMySavedResume(user.id),
            fetchStudentPreferencesFromDb(user.id),
          ]);
          if (saved && !cancelled) setSlug(saved.slug);
          if (dbPrefs && !cancelled) {
            ip.major = dbPrefs.major ?? ip.major;
            ip.track = dbPrefs.track ?? ip.track;
            ip.trackLocked = dbPrefs.trackLocked ?? ip.trackLocked;
            if (dbPrefs.skills && dbPrefs.skills.length > 0) ip.skills = dbPrefs.skills;
            if (dbPrefs.projectSummary?.trim()) ip.projectSummary = dbPrefs.projectSummary;
            if (!draft) {
              nextResume = {
                ...nextResume,
                headline: `นักศึกษาสาขาวิชา${ip.major} • คณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย`,
                skills: ip.skills,
                education: nextResume.education.map((e, i) =>
                  i === 0 ? { ...e, degree: `วิทยาศาสตรบัณฑิต สาขาวิชา${ip.major}` } : e,
                ),
                projects: nextResume.projects.map((p, i) =>
                  i === 0 ? { ...p, detail: ip.projectSummary } : p,
                ),
              };
            } else if (nextResume.skills.length === 0 && ip.skills.length > 0) {
              nextResume = { ...nextResume, skills: ip.skills };
            }
          }
          if (dbProfile && !cancelled) {
            if (dbProfile.avatar_url) setAvatarUrl(dbProfile.avatar_url);
            nextResume = {
              ...nextResume,
              fullName: nextResume.fullName || dbProfile.name,
              email: nextResume.email || dbProfile.email,
              github: nextResume.github || dbProfile.github_link || '',
            };
          }
        }
      } catch {
        // Offline mode continues cleanly with local draft.
      }

      if (!cancelled) {
        setInternProfile(ip);
        setResume(nextResume);
        if (nextResume.education[0]?.gpa) setGpax(nextResume.education[0].gpa);
        setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ready) saveResumeDraft(resume);
  }, [ready, resume]);

  const updateResumeField = <K extends keyof ResumeData>(key: K, value: ResumeData[K]) => {
    setResume((prev) => ({ ...prev, [key]: value }));
  };

  const syncProfileAndResume = (nextProfile: StudentInternshipProfile) => {
    setInternProfile(nextProfile);
    saveStudentInternshipProfile(nextProfile);
    setResume((prev) => ({
      ...prev,
      fullName: nextProfile.name,
      headline: `นักศึกษาสาขาวิชา${nextProfile.major} • คณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย`,
      location: '',
      skills: nextProfile.skills,
      education:
        prev.education.length > 0
          ? prev.education.map((e, i) =>
              i === 0 ? { ...e, degree: `วิทยาศาสตรบัณฑิต สาขาวิชา${nextProfile.major}` } : e,
            )
          : [
              {
                id: newId(),
                degree: `วิทยาศาสตรบัณฑิต สาขาวิชา${nextProfile.major}`,
                institution: 'มหาวิทยาลัยราชภัฏเลย — คณะวิทยาศาสตร์และเทคโนโลยี',
                year: 'พ.ศ. 2566 – ปัจจุบัน',
                gpa: showGpax ? gpax : '',
              },
            ],
      projects:
        prev.projects.length > 0
          ? prev.projects.map((p, i) =>
              i === 0 ? { ...p, detail: nextProfile.projectSummary } : p,
            )
          : [{ id: newId(), name: 'โครงงานเด่นประจำสาขาวิชา', detail: nextProfile.projectSummary, link: '' }],
    }));
  };

  const handleMajorChange = (major: string) => {
    syncProfileAndResume({
      ...internProfile,
      major,
      skills: (MAJOR_SKILL_CATALOG[major] ?? []).slice(0, 4),
    });
  };

  const toggleSkill = (skill: string) => {
    const nextSkills = internProfile.skills.includes(skill)
      ? internProfile.skills.filter((s) => s !== skill)
      : [...internProfile.skills, skill];
    syncProfileAndResume({ ...internProfile, skills: nextSkills });
  };

  const addSkill = (skill: string) => {
    if (internProfile.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return;
    syncProfileAndResume({ ...internProfile, skills: [...internProfile.skills, skill] });
  };

  const handleEducationYearChange = (year: string) => {
    setResume((prev) => ({
      ...prev,
      education:
        prev.education.length > 0
          ? prev.education.map((e, i) => (i === 0 ? { ...e, year } : e))
          : [{ id: newId(), degree: `วิทยาศาสตรบัณฑิต สาขาวิชา${internProfile.major}`, institution: 'มหาวิทยาลัยราชภัฏเลย — คณะวิทยาศาสตร์และเทคโนโลยี', year, gpa: showGpax ? gpax : '' }],
    }));
  };

  const handleProjectTitleChange = (name: string) => {
    setResume((prev) => ({
      ...prev,
      projects:
        prev.projects.length > 0
          ? prev.projects.map((p, i) => (i === 0 ? { ...p, name } : p))
          : [{ id: newId(), name, detail: internProfile.projectSummary, link: '' }],
    }));
  };

  const handleGpaxChange = (val: string, visible: boolean) => {
    setGpax(val);
    setShowGpax(visible);
    setResume((prev) => ({
      ...prev,
      education: prev.education.map((e, i) => (i === 0 ? { ...e, gpa: visible ? val : '' } : e)),
    }));
  };

  const trackLocked = userEmail
    ? isTrackLockedForEmail(userEmail)
    : Boolean(internProfile.trackLocked);

  const handleSaveResume = async () => {
    setBusy(true);
    try {
      saveResumeDraft(resume);
      if (userId) {
        const nextSlug = slug ?? makeResumeSlug();
        await savePublicResume(userId, resume, nextSlug, false);
        setSlug(nextSlug);
        flashToast('บันทึกเรซูเม่ลงบัญชีของคุณเรียบร้อยแล้ว');
      } else {
        flashToast('บันทึกร่างเรซูเม่ไว้ในเครื่องเรียบร้อยแล้ว');
      }
    } catch {
      flashToast('บันทึกร่างในเครื่องแล้ว (ซิงก์คลาวด์ไม่สำเร็จชั่วคราว)');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadElementAsPdf(
        previewRef.current,
        `resume-${(resume.fullName || 'lru-intern').replace(/\s+/g, '-')}.pdf`,
      );
      flashToast('ดาวน์โหลดไฟล์ PDF เรซูเม่ A4 เรียบร้อยแล้ว');
    } catch {
      flashToast('สร้างไฟล์ PDF ไม่สำเร็จ กรุณาลองกดปุ่มพิมพ์ A4 แทน');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
      <main className="mx-auto max-w-[1280px] px-4 py-6 md:px-6 md:py-7">
        <div data-print-hide className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
              เรซูเม่ A4 สำหรับสมัครฝึกงาน
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-2)]">
              ดึงสาขา ทักษะ และโครงงานจากโปรไฟล์อัตโนมัติ ส่งออกเป็นไฟล์ PDF เพื่อแนบในหน้าใบสมัครได้ทันที
            </p>
          </div>
          <Link href="/applications" className="btn-outline !h-9 !px-3.5 !text-xs">
            ไปหน้ายื่นใบสมัคร
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[380px_1fr]">
          <ResumeStudioPanel
            tab={tab}
            setTab={setTab}
            internProfile={internProfile}
            resume={resume}
            gpax={gpax}
            showGpax={showGpax}
            showPhotoOnSheet={showPhotoOnSheet}
            hasAvatar={Boolean(avatarUrl)}
            trackLocked={trackLocked}
            onSyncProfile={syncProfileAndResume}
            onMajorChange={handleMajorChange}
            onToggleSkill={toggleSkill}
            onAddSkill={addSkill}
            onEducationYearChange={handleEducationYearChange}
            onProjectTitleChange={handleProjectTitleChange}
            onUpdateResume={updateResumeField}
            onGpaxChange={handleGpaxChange}
            onTogglePhotoOnSheet={setShowPhotoOnSheet}
          />

          <div>
            <div
              data-print-hide
              className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 shadow-[var(--shadow-xs)]"
            >
              <div className="flex items-center gap-2 text-xs text-[var(--ink-2)]">
                <span className="badge-neutral rounded-md px-2 py-0.5 font-semibold">ขนาด A4 พื้นขาว</span>
                <span className="hidden sm:inline">พร้อมแนบยื่นใบสมัครและเซ็นรับรองสำเนา</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void handleSaveResume()} disabled={busy} className="btn-outline !h-9 !px-3 !text-xs">
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {busy ? 'กำลังบันทึก...' : 'บันทึกเรซูเม่'}
                </button>
                <button type="button" onClick={() => window.print()} className="btn-outline !h-9 !px-3 !text-xs">
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  พิมพ์ A4
                </button>
                <button type="button" onClick={() => void handleDownloadPdf()} disabled={pdfBusy} className="btn-brand !h-9 !px-3.5 !text-xs disabled:opacity-60">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {pdfBusy ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF (A4)'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 sm:p-6">
              <div ref={previewRef}>
                <ResumePreview
                  data={resume}
                  photoUrl={showPhotoOnSheet ? avatarUrl : null}
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      <Toast message={toast} />
    </div>
  );
}

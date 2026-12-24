'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ApplicationFormCard } from '@/components/ApplicationFormCard';
import { ApplicationProgressPanel } from '@/components/ApplicationProgressPanel';
import { PostInternshipReviewCard } from '@/components/PostInternshipReviewCard';
import { Toast } from '@/components/Toast';
import { getSessionUser } from '@/lib/auth';
import type { InternshipPlace, StudentInternshipProfile } from '@/lib/internshipMatching';
import { DEFAULT_STUDENT_PROFILE, DEFAULT_TIER1_ORGS, DEFAULT_TIER2_POSTINGS, loadInternshipPlaces, loadStudentInternshipProfile, saveApplicationStatus, saveStudentInternshipProfile } from '@/lib/internships';
import { WORKFLOW_CHANGE_EVENT, isTrackLockedForEmail, loadDocumentApplications, pushNotification, saveDocumentApplications, setTrackLockForEmail, type ApplicationAttachments, type DocumentApplication, type MentorContactInfo, type SelfFoundOrgDetails } from '@/lib/internshipWorkflow';
import { fetchDocumentApplicationsFromDb, fetchMyTrackLockFromDb, insertNotificationToDb, setTrackLockInDb, upsertDocumentApplicationToDb } from '@/lib/internshipWorkflowDb';

export default function ApplicationsPage() {
  return (
    <Suspense>
      <ApplicationsContent />
    </Suspense>
  );
}

function ApplicationsContent() {
  const searchParams = useSearchParams();
  const initialOrgId = searchParams.get('org') ?? undefined;

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [profile, setProfile] = useState<StudentInternshipProfile>(DEFAULT_STUDENT_PROFILE);
  const [places, setPlaces] = useState<InternshipPlace[]>([
    ...DEFAULT_TIER1_ORGS,
    ...DEFAULT_TIER2_POSTINGS,
  ]);
  const [allApps, setAllApps] = useState<DocumentApplication[]>([]);
  const [startingNextRound, setStartingNextRound] = useState(false);
  const [submittedThisSession, setSubmittedThisSession] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4000);
  };

  useEffect(() => {
    let active = true;
    const hydrate = () => {
      setProfile(loadStudentInternshipProfile());
      setAllApps(loadDocumentApplications());
    };
    const timer = window.setTimeout(hydrate, 0);
    window.addEventListener(WORKFLOW_CHANGE_EVENT, hydrate);

    void loadInternshipPlaces().then((loaded) => {
      if (active) setPlaces(loaded);
    });
    void getSessionUser().then((user) => {
      if (!active || !user) return;
      setUserId(user.id);
      const email = (user.email ?? '').toLowerCase();
      if (email) setUserEmail(email);
      void fetchDocumentApplicationsFromDb().then((dbApps) => {
        if (active && dbApps) setAllApps(dbApps);
      });
      void fetchMyTrackLockFromDb(user.id).then((dbLocked) => {
        if (!active || dbLocked === null || !email) return;
        setTrackLockForEmail(email, dbLocked);
        setProfile((prev) => ({ ...prev, trackLocked: dbLocked }));
      });
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener(WORKFLOW_CHANGE_EVENT, hydrate);
    };
  }, []);

  const myApps = useMemo(
    () =>
      allApps
        .filter((a) => !userEmail || a.studentEmail.toLowerCase() === userEmail)
        .sort((a, b) => b.roundNumber - a.roundNumber),
    [allApps, userEmail],
  );

  const latestApp = myApps[0] ?? null;
  const pastRounds = myApps.slice(1);
  const isRevising = latestApp?.status === 'needs_revision';
  const autoNextRound = Boolean(
    initialOrgId && latestApp?.status === 'rejected_by_company' && !submittedThisSession,
  );
  const showNewForm = !latestApp || isRevising || startingNextRound || autoNextRound;
  const blockedOtherOrg = Boolean(
    initialOrgId &&
      latestApp &&
      latestApp.status !== 'rejected_by_company' &&
      latestApp.organizationId !== initialOrgId,
  );
  const trackLocked = userEmail
    ? isTrackLockedForEmail(userEmail)
    : Boolean(profile.trackLocked);
  const nextRoundNumber = isRevising
    ? latestApp.roundNumber
    : latestApp
      ? latestApp.roundNumber + 1
      : 1;

  const notifyBoth = (role: 'advisor' | 'admin', title: string, message: string) => {
    const payload = { targetRole: role, title, message, link: role === 'advisor' ? '/advisor' : '/admin' };
    pushNotification(payload);
    void insertNotificationToDb(payload);
  };

  const notifyStudent = (email: string, title: string, message: string) => {
    const payload = { targetRole: 'student' as const, targetEmail: email, title, message, link: '/applications' };
    pushNotification(payload);
    void insertNotificationToDb(payload);
    flashToast(title);
  };

  const syncTrackerStatus = (orgId: string | undefined, status: 'applied' | 'accepted' | 'rejected') => {
    if (!orgId) return;
    const matchedPlace = places.find((p) => p.id === orgId);
    saveApplicationStatus(orgId, matchedPlace?.tier ?? 1, status);
  };

  const handleSubmitForm = (payload: {
    organizationId?: string;
    organizationName: string;
    isSelfFound: boolean;
    selfFoundDetails?: SelfFoundOrgDetails;
    attachments: ApplicationAttachments;
    track: string;
  }) => {
    const email = userEmail || 'student@lru.ac.th';
    const now = new Date().toISOString();

    if (isRevising && latestApp) {
      const updatedApp: DocumentApplication = { ...latestApp, userId: userId ?? latestApp.userId, attachments: payload.attachments, status: 'submitted', revisionNote: undefined, updatedAt: now };
      const updated = allApps.map((a) => (a.id === latestApp.id ? updatedApp : a));
      saveDocumentApplications(updated);
      setAllApps(updated);
      void upsertDocumentApplicationToDb(updatedApp, userId);
      notifyBoth('advisor', 'นักศึกษาส่งเอกสารที่แก้ไขใหม่แล้ว', `${profile.name} ส่งเอกสารซ่อมสำหรับ ${latestApp.organizationName} (รอบที่ ${latestApp.roundNumber})`);
      notifyBoth('admin', 'นักศึกษาส่งเอกสารที่แก้ไขใหม่แล้ว', `${profile.name} ส่งเอกสารซ่อมสำหรับ ${latestApp.organizationName}`);
      notifyStudent(email, 'ส่งเอกสารที่แก้ไขใหม่สำเร็จ', `ส่งเอกสารแก้ไขสำหรับ ${latestApp.organizationName} แล้ว · ขั้นตอนปัจจุบัน: ขั้นที่ 1/5 รอสาขาตรวจสอบ`);
      return;
    }

    if (!trackLocked) {
      setTrackLockForEmail(email, true);
      const lockedProfile: StudentInternshipProfile = { ...profile, track: payload.track, trackLocked: true };
      saveStudentInternshipProfile(lockedProfile);
      setProfile(lockedProfile);
      if (userId) void setTrackLockInDb(userId, true, { major: profile.major, track: payload.track });
    }

    const created: DocumentApplication = {
      id: `docapp-${Date.now()}`, userId: userId ?? undefined, studentEmail: email, studentName: profile.name,
      roundNumber: nextRoundNumber, organizationId: payload.organizationId, organizationName: payload.organizationName,
      isSelfFound: payload.isSelfFound, selfFoundDetails: payload.selfFoundDetails, major: profile.major, track: payload.track,
      status: 'submitted', attachments: payload.attachments, createdAt: now, updatedAt: now,
    };
    const nextList = [created, ...allApps];
    saveDocumentApplications(nextList);
    setAllApps(nextList);
    setStartingNextRound(false);
    setSubmittedThisSession(true);
    void upsertDocumentApplicationToDb(created, userId);
    syncTrackerStatus(payload.organizationId, 'applied');
    notifyBoth('advisor', `คำขอฝึกงานใหม่ (รอบที่ ${nextRoundNumber})`, `${profile.name} ยื่นสมัคร ${payload.organizationName}${payload.isSelfFound ? ' (หาเอง)' : ''}`);
    notifyBoth('admin', `คำขอฝึกงานใหม่ (รอบที่ ${nextRoundNumber})`, `${profile.name} ยื่นสมัคร ${payload.organizationName}`);
    notifyStudent(email, `ส่งใบสมัครฝึกงานสำเร็จ (รอบที่ ${nextRoundNumber})`, `ยื่นสมัคร ${payload.organizationName} เรียบร้อยแล้ว · ขั้นตอนปัจจุบัน: ขั้นที่ 1/5 รอสาขาตรวจสอบเอกสาร`);
  };

  const handleUploadAcceptance = (appId: string, fileLabel: string, fileUrl?: string) => {
    const target = allApps.find((a) => a.id === appId);
    if (!target) return;
    const updatedApp: DocumentApplication = { ...target, acceptanceProofLabel: fileLabel, acceptanceProofUrl: fileUrl ?? target.acceptanceProofUrl, status: 'acceptance_uploaded', updatedAt: new Date().toISOString() };
    const updated = allApps.map((a) => (a.id === appId ? updatedApp : a));
    saveDocumentApplications(updated);
    setAllApps(updated);
    void upsertDocumentApplicationToDb(updatedApp, userId);
    syncTrackerStatus(updatedApp.organizationId, 'accepted');
    notifyBoth('admin', 'นักศึกษาอัปโหลดใบตอบรับแล้ว', `${updatedApp.studentName} แนบใบตอบรับจาก ${updatedApp.organizationName} รอออกหนังสือส่งตัว`);
    notifyBoth('advisor', 'นักศึกษาได้รับตอบรับจากสถานประกอบการ', `${updatedApp.studentName} แนบใบตอบรับจาก ${updatedApp.organizationName} แล้ว`);
    notifyStudent(updatedApp.studentEmail, 'ส่งใบตอบรับจากสถานประกอบการสำเร็จ', `ส่งใบตอบรับจาก ${updatedApp.organizationName} แล้ว · ขั้นตอนปัจจุบัน: ขั้นที่ 4/5 รอศูนย์ฝึกฯ ออกหนังสือส่งตัว`);
  };

  const handleMarkRejected = (appId: string, reason: string) => {
    const target = allApps.find((a) => a.id === appId);
    if (!target) return;
    const updatedApp: DocumentApplication = { ...target, rejectionReason: reason, status: 'rejected_by_company', updatedAt: new Date().toISOString() };
    const updated = allApps.map((a) => (a.id === appId ? updatedApp : a));
    saveDocumentApplications(updated);
    setAllApps(updated);
    void upsertDocumentApplicationToDb(updatedApp, userId);
    syncTrackerStatus(updatedApp.organizationId, 'rejected');
    notifyBoth('advisor', 'นักศึกษาถูกปฏิเสธจากสถานประกอบการ', `${updatedApp.studentName} ถูกปฏิเสธจาก ${updatedApp.organizationName} (ปลดล็อกยื่นรอบที่ ${updatedApp.roundNumber + 1} แล้ว)`);
    notifyBoth('admin', 'ปิดคำขอรอบที่ถูกปฏิเสธ', `${updatedApp.studentName} ถูกปฏิเสธจาก ${updatedApp.organizationName}`);
    notifyStudent(updatedApp.studentEmail, `ปิดคำขอรอบที่ ${updatedApp.roundNumber} แล้ว`, `ปลดล็อกให้เลือกสถานประกอบการใหม่เพื่อยื่นรอบที่ ${updatedApp.roundNumber + 1} ได้ทันที`);
  };

  const handleSaveMentorAndLogs = (appId: string, mentor: MentorContactInfo, duringLogNote: string, postDocLabel: string, postDocUrl?: string) => {
    const target = allApps.find((a) => a.id === appId);
    if (!target) return;
    const status: DocumentApplication['status'] = postDocLabel.trim() ? 'completed' : 'in_progress';
    const updatedApp: DocumentApplication = { ...target, mentor, duringLogNote, postDocLabel, postDocUrl: postDocUrl ?? target.postDocUrl, status, updatedAt: new Date().toISOString() };
    const updated = allApps.map((a) => (a.id === appId ? updatedApp : a));
    saveDocumentApplications(updated);
    setAllApps(updated);
    void upsertDocumentApplicationToDb(updatedApp, userId);
    notifyBoth('advisor', postDocLabel.trim() ? 'นักศึกษาส่งเอกสารหลังฝึกเสร็จแล้ว' : 'อัปเดตข้อมูลพี่เลี้ยง / ระหว่างฝึก', `${updatedApp.studentName} บันทึกข้อมูลพี่เลี้ยง (${mentor.name || 'รอระบุ'}) สำหรับ ${updatedApp.organizationName}`);
  };

  const handleCancelBeforeLetter = (appId: string, reason: string) => {
    const target = allApps.find((a) => a.id === appId);
    if (!target) return;
    const updatedApp: DocumentApplication = { ...target, rejectionReason: `นักศึกษาขอยกเลิกก่อนออกหนังสือ: ${reason}`, status: 'rejected_by_company', updatedAt: new Date().toISOString() };
    const updated = allApps.map((a) => (a.id === appId ? updatedApp : a));
    saveDocumentApplications(updated);
    setAllApps(updated);
    void upsertDocumentApplicationToDb(updatedApp, userId);
    syncTrackerStatus(updatedApp.organizationId, 'rejected');
    notifyBoth('advisor', 'นักศึกษายกเลิกคำขอก่อนออกหนังสือ', `${updatedApp.studentName} ยกเลิกคำขอรอบที่ ${updatedApp.roundNumber} (${updatedApp.organizationName}): ${reason}`);
    notifyBoth('admin', 'นักศึกษายกเลิกคำขอก่อนออกหนังสือ', `${updatedApp.studentName} ยกเลิกคำขอ ${updatedApp.organizationName}`);
    notifyStudent(updatedApp.studentEmail, `ยกเลิกคำขอรอบที่ ${updatedApp.roundNumber} แล้ว`, 'ปลดล็อกให้เลือกสถานประกอบการใหม่ได้ทันที');
  };

  const handleRequestChangeOrg = (appId: string, reason: string) => {
    const target = allApps.find((a) => a.id === appId);
    if (!target) return;
    const payload = {
      targetRole: 'admin' as const,
      title: 'นักศึกษาขอเปลี่ยนสถานประกอบการ (หลังออกหนังสือ)',
      message: `${target.studentName} ขอปิดรอบที่ ${target.roundNumber} (${target.organizationName}): ${reason}`,
      link: '/admin',
    };
    pushNotification(payload, { toEmail: 'etc.sci.lru@gmail.com', eventType: 'unlock_request' });
    void insertNotificationToDb(payload);
    notifyStudent(target.studentEmail, 'ส่งคำขอเปลี่ยนสถานประกอบการแล้ว', 'แจ้งเจ้าหน้าที่ศูนย์ฝึกฯ เรียบร้อย รอเจ้าหน้าที่ปิดรอบเดิมให้');
  };

  return (
    <main className="mx-auto w-full max-w-[960px] space-y-5 px-4 py-6 md:px-6 md:py-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
          ใบสมัคร เอกสารราชการ และติดตามสถานะฝึกงาน
        </h1>
        <p className="mt-0.5 text-sm text-[var(--ink-2)]">
          ยื่นใบสมัครพร้อมเอกสารเซ็นสำเนาถูกต้อง ติดตามสถานะทุกขั้นตอน ดาวน์โหลดหนังสือขอฝึก–ส่งตัว และบันทึกข้อมูลพี่เลี้ยง
        </p>
      </div>

      <div className="space-y-5">
        {blockedOtherOrg && latestApp && (
          <div className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-4 py-3 text-xs font-semibold text-[var(--amber-text)]">
            ไม่สามารถยื่นใบสมัครที่อื่นเพิ่มได้ขณะคำขอรอบที่ {latestApp.roundNumber} ({latestApp.organizationName}) ยังไม่สิ้นสุด — ระบบให้ยื่นได้ครั้งละ 1 แห่งเท่านั้น
          </div>
        )}
        {showNewForm && (
          <ApplicationFormCard
            profile={profile}
            places={places}
            roundNumber={nextRoundNumber}
            trackLocked={trackLocked}
            userId={userId}
            initialOrgId={initialOrgId}
            revisingApp={isRevising ? latestApp : null}
            reusedAttachments={startingNextRound || autoNextRound ? latestApp?.attachments : null}
            onSubmit={handleSubmitForm}
          />
        )}
        {latestApp && !isRevising && !startingNextRound && !autoNextRound && (
          <>
            <ApplicationProgressPanel
              key={latestApp.id}
              app={latestApp}
              pastRounds={pastRounds}
              userId={userId}
              onUploadAcceptance={handleUploadAcceptance}
              onMarkRejected={handleMarkRejected}
              onCancelBeforeLetter={handleCancelBeforeLetter}
              onRequestChangeOrg={handleRequestChangeOrg}
              onStartNextRound={() => setStartingNextRound(true)}
              onSaveMentorAndLogs={handleSaveMentorAndLogs}
            />
            {latestApp.status === 'completed' && (
              <PostInternshipReviewCard
                app={latestApp}
                userId={userId}
                onSubmitted={(review) => {
                  notifyBoth(
                    'admin',
                    'มีรีวิวหลังฝึกงานใหม่รออนุมัติ',
                    `${review.organizationName} (สาขา${review.major}) รอตรวจสอบก่อนขึ้น Tier 1`,
                  );
                  flashToast('ส่งรีวิวเรียบร้อยแล้ว รอเจ้าหน้าที่ตรวจสอบก่อนเผยแพร่');
                }}
              />
            )}
          </>
        )}
      </div>

      <Toast message={toast} tone="success" />
    </main>
  );
}

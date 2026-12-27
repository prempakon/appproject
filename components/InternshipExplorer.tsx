'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, Globe, Link2, Search, X } from 'lucide-react';
import { ActiveApplicationModal } from '@/components/ActiveApplicationModal';
import { InternshipDetailPane } from '@/components/InternshipDetailPane';
import { InternshipListCard } from '@/components/InternshipListCard';
import { InternshipQuickBar } from '@/components/InternshipQuickBar';
import { PaginationBar } from '@/components/PaginationBar';
import { Toast } from '@/components/Toast';
import { getSessionUser } from '@/lib/auth';
import {
  fetchApplicationStatusesFromDb,
  fetchStudentPreferencesFromDb,
} from '@/lib/internshipAdmin';
import {
  INTERNSHIP_PROVINCES,
  SCITECH_MAJORS,
  buildPlacesNlpCorpus,
  evaluateInternshipMatch,
  formatProvinceLabel,
  type InternshipPlace,
  type InternshipTier,
  type StudentInternshipProfile,
} from '@/lib/internshipMatching';
import {
  DEFAULT_STUDENT_PROFILE, DEFAULT_TIER1_ORGS, DEFAULT_TIER2_POSTINGS, DATA_CHANGE_EVENT,
  hasCompletedOnboarding, loadApplicationStatuses, loadInternshipPlaces,
  loadStudentInternshipProfile, markOnboardingCompleted, saveApplicationStatus,
  saveStudentInternshipProfile, type StatusMap,
} from '@/lib/internships';
import {
  WORKFLOW_CHANGE_EVENT, loadDocumentApplications, markLockModalSeen, readSeenLockModalKey,
  type DocumentApplication,
} from '@/lib/internshipWorkflow';
import { fetchDocumentApplicationsFromDb } from '@/lib/internshipWorkflowDb';

const FILTER_PROVINCES = ['all', ...INTERNSHIP_PROVINCES] as const;
const FILTER_MODES = ['all', 'Onsite', 'Hybrid', 'Online'] as const;
const PAGE_SIZE = 6;

export function InternshipExplorer() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentInternshipProfile>(DEFAULT_STUDENT_PROFILE);
  const [places, setPlaces] = useState<InternshipPlace[]>([
    ...DEFAULT_TIER1_ORGS,
    ...DEFAULT_TIER2_POSTINGS,
  ]);
  const [statuses, setStatuses] = useState<StatusMap>({});
  const [latestDocApp, setLatestDocApp] = useState<DocumentApplication | null>(null);
  const [tier, setTier] = useState<InternshipTier>(1);
  const [query, setQuery] = useState('');
  const [province, setProvince] = useState<string>('all');
  const [browseMajor, setBrowseMajor] = useState<string>('all');
  const [positionFilter, setPositionFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>('t1-cs-01');
  const [trayOpen, setTrayOpen] = useState(false);
  const [profileLinked, setProfileLinked] = useState(false);
  const [seenLockAppKey, setSeenLockAppKey] = useState<string | null>(null);
  const [lockStateReady, setLockStateReady] = useState(false);
  const [lockModalForcedOpen, setLockModalForcedOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const handleCloseLockModal = () => {
    if (activeAppKey) {
      markLockModalSeen(activeAppKey);
      setSeenLockAppKey(activeAppKey);
    }
    setLockModalForcedOpen(false);
  };

  const handleSelectPlace = (id: string) => {
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    }
  };

  useEffect(() => {
    let active = true;
    const pickLatest = (list: DocumentApplication[], email: string) =>
      list
        .filter((a) => !email || a.studentEmail.toLowerCase() === email)
        .sort((a, b) => b.roundNumber - a.roundNumber)[0] ?? null;
    const getCachedEmail = () => (window.localStorage.getItem('userEmail') ?? '').toLowerCase();
    const hydrateTimer = window.setTimeout(() => {
      setProfile(loadStudentInternshipProfile());
      setStatuses(loadApplicationStatuses());
      setLatestDocApp(pickLatest(loadDocumentApplications(), getCachedEmail()));
      const params = new URLSearchParams(window.location.search);
      setProfileLinked(params.get('mode') === 'match' || hasCompletedOnboarding());
      setSeenLockAppKey(readSeenLockModalKey());
      setLockStateReady(true);
    }, 0);
    const refreshPlaces = () => {
      void loadInternshipPlaces().then((loaded) => {
        if (active) setPlaces(loaded);
      });
    };
    const refreshApps = () => setLatestDocApp(pickLatest(loadDocumentApplications(), getCachedEmail()));
    refreshPlaces();
    void getSessionUser().then((user) => {
      if (!active || !user) return;
      const email = (user.email ?? '').toLowerCase();
      setLatestDocApp(pickLatest(loadDocumentApplications(), email));
      void fetchDocumentApplicationsFromDb().then((dbApps) => {
        if (active && dbApps) setLatestDocApp(pickLatest(dbApps, email));
      });
      void fetchStudentPreferencesFromDb(user.id).then((dbPrefs) => {
        if (!active || !dbPrefs) return;
        markOnboardingCompleted(true);
        setProfile((prev) => ({
          ...prev,
          major: dbPrefs.major ?? prev.major,
          track: dbPrefs.track ?? prev.track,
          trackLocked: dbPrefs.trackLocked ?? prev.trackLocked,
          skills: dbPrefs.skills && dbPrefs.skills.length > 0 ? dbPrefs.skills : prev.skills,
          projectSummary: dbPrefs.projectSummary?.trim() || prev.projectSummary,
        }));
        const modeParam = new URLSearchParams(window.location.search).get('mode');
        if (modeParam !== 'browse') setProfileLinked(true);
      });
      void fetchApplicationStatusesFromDb(user.id).then((dbStatuses) => {
        if (!active || !dbStatuses) return;
        setStatuses((prev) => ({ ...dbStatuses, ...prev }));
      });
    });
    window.addEventListener(DATA_CHANGE_EVENT, refreshPlaces);
    window.addEventListener(WORKFLOW_CHANGE_EVENT, refreshApps);
    return () => {
      active = false;
      window.clearTimeout(hydrateTimer);
      window.removeEventListener(DATA_CHANGE_EVENT, refreshPlaces);
      window.removeEventListener(WORKFLOW_CHANGE_EVENT, refreshApps);
    };
  }, []);

  const activeApp = latestDocApp && latestDocApp.status !== 'rejected_by_company' ? latestDocApp : null;
  const activeAppKey = activeApp ? `${activeApp.studentEmail.toLowerCase()}:${activeApp.id}` : '';
  const showLockModal = Boolean(
    activeApp && (lockModalForcedOpen || (lockStateReady && seenLockAppKey !== activeAppKey)),
  );

  const flashToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((prev) => (prev === message ? null : prev)), 2400);
  };

  const updateProfile = (next: StudentInternshipProfile) => {
    setProfile(next);
    saveStudentInternshipProfile(next);
  };

  const handleToggleSkill = (skill: string) => {
    const nextSkills = profile.skills.includes(skill)
      ? profile.skills.filter((s) => s !== skill)
      : [...profile.skills, skill];
    updateProfile({ ...profile, skills: nextSkills });
  };

  const handleAddSkill = (skill: string) => {
    if (profile.skills.includes(skill)) return;
    updateProfile({ ...profile, skills: [...profile.skills, skill] });
    flashToast(`เพิ่มทักษะ "${skill}" เข้าโปรไฟล์และเรซูเม่แล้ว`);
  };

  const handleToggleBookmark = (place: InternshipPlace, event?: React.MouseEvent) => {
    if (event) event.stopPropagation();
    const removing = Boolean(statuses[place.id]);
    setStatuses(saveApplicationStatus(place.id, place.tier, removing ? null : 'saved'));
    flashToast(removing ? 'นำออกจากรายการที่ติดตามแล้ว' : 'บันทึกไว้ในรายการที่ติดตามแล้ว');
  };

  const nlpCorpus = useMemo(() => buildPlacesNlpCorpus(places), [places]);

  const positionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of places) {
      if (p.role?.trim()) set.add(p.role.trim());
    }
    return Array.from(set).sort();
  }, [places]);

  const evaluatedByTier = useMemo(() => {
    const kw = query.trim().toLowerCase();
    const run = (targetTier: InternshipTier) =>
      places
        .filter((p) => p.tier === targetTier)
        .map((place) => ({ place, evaluation: evaluateInternshipMatch(place, profile, nlpCorpus) }))
        .filter(({ place }) => {
          if (kw) {
            const hay = `${place.name} ${place.role ?? ''} ${place.department ?? ''} ${place.org ?? ''} ${place.skills.join(' ')} ${place.province} ${place.majors.join(' ')}`.toLowerCase();
            if (!hay.includes(kw)) return false;
          }
          if (!profileLinked && browseMajor !== 'all' && !place.majors.includes(browseMajor)) {
            return false;
          }
          if (positionFilter !== 'all' && (place.role ?? '') !== positionFilter) return false;
          if (modeFilter !== 'all' && !place.mode.toLowerCase().includes(modeFilter.toLowerCase())) {
            return false;
          }
          if (province !== 'all' && place.province !== province) return false;
          if (savedOnly && !statuses[place.id]) return false;
          return true;
        })
        .sort((a, b) =>
          profileLinked
            ? b.evaluation.score - a.evaluation.score
            : (b.place.seniorCount ?? 0) - (a.place.seniorCount ?? 0),
        );

    return { t1: run(1), t2: run(2) };
  }, [places, profile, nlpCorpus, profileLinked, browseMajor, positionFilter, modeFilter, query, province, savedOnly, statuses]);

  const activeList = tier === 1 ? evaluatedByTier.t1 : evaluatedByTier.t2;
  const totalPages = Math.max(1, Math.ceil(activeList.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedList = activeList.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeEntry =
    pagedList.find((item) => item.place.id === selectedId) ?? pagedList[0] ?? activeList[0] ?? null;

  const resetFilters = () => {
    setQuery(''); setProvince('all'); setBrowseMajor('all');
    setPositionFilter('all'); setModeFilter('all'); setSavedOnly(false); setPage(1);
  };

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-5 md:px-6 md:py-6">
      {/* Row 1: Clean Title + Compact 2-Mode Toggle Pill */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--ink)] md:text-2xl">ค้นหาสถานที่ฝึกงาน</h1>
          <p className="text-xs text-[var(--ink-2)]">คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย · ครบ 13 สาขาวิชา</p>
        </div>
        <div className="seg-control" role="tablist" aria-label="โหมดการแสดงผล">
          <button type="button" role="tab" aria-selected={!profileLinked} data-active={!profileLinked ? 'true' : 'false'} onClick={() => setProfileLinked(false)} className="seg-btn !text-xs">
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />ดูทั้งหมด
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={profileLinked}
            data-active={profileLinked ? 'true' : 'false'}
            onClick={() => { if (hasCompletedOnboarding()) setProfileLinked(true); else router.push('/profile'); }}
            className={`seg-btn !text-xs transition-colors ${
              profileLinked
                ? '!bg-[var(--accent)] !text-white shadow-xs'
                : 'border border-[var(--accent-border)] bg-[var(--accent-soft)]/70 !text-[var(--accent)] hover:bg-[var(--accent-soft)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />จับคู่จากข้อมูลของฉัน
          </button>
        </div>
      </div>

      {/* Linked Profile Strip (only appears when user activates Match Mode) */}
      {profileLinked && (
        <InternshipQuickBar
          profile={profile}
          trayOpen={trayOpen}
          onToggleTray={() => setTrayOpen((v) => !v)}
          onToggleSkill={handleToggleSkill}
        />
      )}

      {/* Row 2: ONE Unified Search & Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-xs)]">
        <div className="relative w-full md:min-w-[200px] md:flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-3)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="ค้นหาชื่อหน่วยงาน ตำแหน่ง หรือทักษะ..."
            className="h-9 w-full rounded-xl bg-transparent pl-9 pr-8 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); setPage(1); }} aria-label="ล้างคำค้นหา" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--ink-3)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <span className="hidden h-6 w-px bg-[var(--border)] md:inline-block" />
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          {!profileLinked && (
            <select value={browseMajor} onChange={(e) => { setBrowseMajor(e.target.value); setPage(1); }} aria-label="กรองตามสาขาวิชา" className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none sm:w-auto">
              <option value="all">ทุกสาขาวิชา</option>
              {SCITECH_MAJORS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          )}
          <select value={positionFilter} onChange={(e) => { setPositionFilter(e.target.value); setPage(1); }} aria-label="กรองตามตำแหน่งหรือแผนก" className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none sm:w-auto sm:max-w-[190px]">
            <option value="all">ทุกตำแหน่ง / แผนก</option>
            {positionOptions.map((pos) => <option key={pos} value={pos}>{pos}</option>)}
          </select>
          <select value={province} onChange={(e) => { setProvince(e.target.value); setPage(1); }} aria-label="กรองตามจังหวัด" className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none sm:w-auto">
            {FILTER_PROVINCES.map((prov) => <option key={prov} value={prov}>{prov === 'all' ? 'ทุกจังหวัด' : formatProvinceLabel(prov)}</option>)}
          </select>
          <select value={modeFilter} onChange={(e) => { setModeFilter(e.target.value); setPage(1); }} aria-label="กรองตามรูปแบบการฝึก" className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none sm:w-auto">
            {FILTER_MODES.map((m) => <option key={m} value={m}>{m === 'all' ? 'ทุกรูปแบบ' : m}</option>)}
          </select>
          <button type="button" onClick={() => { setSavedOnly((v) => !v); setPage(1); }} className={`col-span-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:col-span-1 sm:w-auto ${savedOnly ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-2)] hover:text-[var(--ink)]'}`}>
            <Bookmark className="h-3.5 w-3.5" fill={savedOnly ? 'currentColor' : 'none'} />ที่บันทึกไว้
          </button>
        </div>
      </div>

      {/* Row 3: Clean Underline Tier Tabs */}
      <div className="mb-4 flex items-center gap-6 border-b border-[var(--border)]">
        {([[1, 'ฐานข้อมูลคณะฯ (Tier 1)', evaluatedByTier.t1], [2, 'ประกาศเปิดรับใหม่ (Tier 2)', evaluatedByTier.t2]] as const).map(([tabTier, label, items]) => {
          const active = tier === tabTier;
          return (
            <button key={tabTier} type="button" onClick={() => { setTier(tabTier); setPage(1); if (items[0]) setSelectedId(items[0].place.id); }} className={`relative flex items-center gap-2 pb-2.5 text-sm font-bold transition-colors ${active ? 'text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink-2)]'}`}>
              {label}
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-[var(--bg-subtle)] text-[var(--ink-2)]'}`}>{items.length}</span>
              {active && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" />}
            </button>
          );
        })}
      </div>

      {/* Master-Detail Workspace */}
      {activeList.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-12 text-center shadow-[var(--shadow-xs)]">
          <p className="text-base font-bold text-[var(--ink)]">ไม่พบสถานที่ฝึกงานในตัวกรองนี้</p>
          <p className="mt-1 text-sm text-[var(--ink-2)]">ลองล้างคำค้นหาหรือเลือกดูทุกจังหวัด</p>
          <button type="button" onClick={resetFilters} className="btn-outline mt-4 !h-9 !text-xs">
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[420px_1fr]">
          <div className="space-y-2.5">
            {pagedList.map(({ place, evaluation }) => (
              <InternshipListCard
                key={place.id}
                place={place}
                evaluation={evaluation}
                isMatchedMode={profileLinked}
                selected={activeEntry?.place.id === place.id}
                status={statuses[place.id]}
                bookmarkDisabled={Boolean(activeApp && activeApp.organizationId !== place.id && activeApp.organizationName !== place.name)}
                onSelect={() => handleSelectPlace(place.id)}
                onToggleBookmark={(e) => handleToggleBookmark(place, e)}
              />
            ))}
            <PaginationBar currentPage={currentPage} totalPages={totalPages} totalItems={activeList.length} onPageChange={(next) => { setPage(next); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
          </div>

          {activeEntry && (
            <div ref={detailRef} className="scroll-mt-20">
              <InternshipDetailPane
                place={activeEntry.place}
                evaluation={activeEntry.evaluation}
                profile={profile}
                isMatchedMode={profileLinked}
                status={statuses[activeEntry.place.id]}
                activeApp={activeApp}
                onOpenLockInfo={() => setLockModalForcedOpen(true)}
                onToggleBookmark={(p) => handleToggleBookmark(p)}
                onAddSkill={handleAddSkill}
              />
            </div>
          )}
        </div>
      )}

      {activeApp && (
        <ActiveApplicationModal
          open={showLockModal}
          app={activeApp}
          onClose={handleCloseLockModal}
        />
      )}

      <Toast message={toast} />
    </main>
  );
}

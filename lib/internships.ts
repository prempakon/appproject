import { supabase } from './supabaseClient';
import { fetchApprovedReviewsFromDb } from './internshipAdmin';
import { applyPlaceOverrides, markPlaceDeleted, unmarkPlaceDeleted } from './internshipOverrides';
import { DEFAULT_PENDING_REVIEWS, DEFAULT_STUDENT_PROFILE, DEFAULT_TIER1_ORGS, DEFAULT_TIER2_POSTINGS } from './internshipSeeds';
import { dedupeCsvRows, normalizeOrgKey, unionUniqueStrings, type ParsedSeniorCsvRow } from './internshipCsv';
import type { InternshipPlace, InternshipStatus, InternshipTier, StudentInternshipProfile } from './internshipMatching';

export { DEFAULT_PENDING_REVIEWS, DEFAULT_STUDENT_PROFILE, DEFAULT_TIER1_ORGS, DEFAULT_TIER2_POSTINGS };
export { analyzeCsvDuplicates, downloadSeniorCsvTemplate, normalizeOrgKey, parseSeniorCsv } from './internshipCsv';
export { loadAdviseeInternshipSummary, loadPendingReviews, savePendingReviews } from './internshipAdmin';

const PROFILE_STORAGE_KEY = 'lru_intern_profile_v1';
const ONBOARDING_STORAGE_KEY = 'lru_intern_onboarded_v1';
const STATUS_STORAGE_KEY = 'lru_intern_statuses_v1';
const CUSTOM_T1_STORAGE_KEY = 'lru_intern_custom_orgs_v1';
const CUSTOM_T2_STORAGE_KEY = 'lru_intern_custom_postings_v1';

export const STATUS_CHANGE_EVENT = 'lru-intern-status-change';
export const PROFILE_CHANGE_EVENT = 'lru-intern-profile-change';
export const DATA_CHANGE_EVENT = 'lru-intern-data-change';

export type StatusMap = Record<string, InternshipStatus>;

export function hasCompletedOnboarding(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(done: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (done) window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    else window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function loadStudentInternshipProfile(): StudentInternshipProfile {
  if (typeof window === 'undefined') return DEFAULT_STUDENT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudentInternshipProfile>;
      return {
        ...DEFAULT_STUDENT_PROFILE,
        ...parsed,
        skills: Array.isArray(parsed.skills) ? parsed.skills : DEFAULT_STUDENT_PROFILE.skills,
        provinces: Array.isArray(parsed.provinces) ? parsed.provinces : DEFAULT_STUDENT_PROFILE.provinces,
        modes: Array.isArray(parsed.modes) ? parsed.modes : DEFAULT_STUDENT_PROFILE.modes,
      };
    }
    const legacyRaw = window.localStorage.getItem('userProfile');
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as { name?: string };
      return { ...DEFAULT_STUDENT_PROFILE, name: legacy.name?.trim() || DEFAULT_STUDENT_PROFILE.name };
    }
  } catch {
    // Fall back to default profile.
  }
  return DEFAULT_STUDENT_PROFILE;
}

export function saveStudentInternshipProfile(profile: StudentInternshipProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
  } catch {
    // Ignore storage errors.
  }
  void syncProfileToSupabase(profile);
}

async function syncProfileToSupabase(profile: StudentInternshipProfile): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) return;
    const payload: Record<string, unknown> = {
      user_id: userId,
      major: profile.major,
      track: profile.track,
      skills: profile.skills,
      preferred_provinces: profile.provinces,
      preferred_modes: profile.modes,
      project_summary: profile.projectSummary,
    };
    if (profile.trackLocked === true) payload.track_locked = true;
    await supabase
      .from('student_internship_preferences')
      .upsert(payload, { onConflict: 'user_id' });
  } catch {
    // Local persistence remains primary until migration is applied.
  }
}

export function loadApplicationStatuses(): StatusMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STATUS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StatusMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveApplicationStatus(
  targetId: string,
  tier: InternshipTier,
  status: InternshipStatus | null,
): StatusMap {
  const current = loadApplicationStatuses();
  const next: StatusMap = { ...current };
  if (status === null) delete next[targetId];
  else next[targetId] = status;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(STATUS_CHANGE_EVENT));
    } catch {
      // Ignore storage errors.
    }
  }
  void syncStatusToSupabase(targetId, tier, status);
  return next;
}

async function syncStatusToSupabase(
  targetId: string,
  tier: InternshipTier,
  status: InternshipStatus | null,
): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) return;
    if (status === null) {
      await supabase.from('student_applications').delete().eq('user_id', userId).eq('target_id', targetId);
    } else {
      await supabase.from('student_applications').upsert(
        { user_id: userId, target_id: targetId, target_tier: tier, status },
        { onConflict: 'user_id,target_id' },
      );
    }
  } catch {
    // Gracefully keep local state if DB migration is not yet applied.
  }
}

function readLocalPlaces(key: string): InternshipPlace[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as InternshipPlace[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function importSeniorOrganizations(
  rows: ParsedSeniorCsvRow[],
): Promise<{ imported: number; merged: number; totalUnique: number; persistedInDb: boolean }> {
  const uniqueRows = dedupeCsvRows(rows);
  let imported = 0;
  let merged = 0;

  if (typeof window !== 'undefined') {
    const existing = readLocalPlaces(CUSTOM_T1_STORAGE_KEY);
    const byKey = new Map(existing.map((p) => [normalizeOrgKey(p.name), p]));
    uniqueRows.forEach((item, idx) => {
      unmarkPlaceDeleted(1, item.name);
      const key = normalizeOrgKey(item.name);
      const prev = byKey.get(key);
      if (prev) {
        merged += 1;
        byKey.set(key, {
          ...prev, majors: unionUniqueStrings(prev.majors, item.majors),
          skills: unionUniqueStrings(prev.skills, item.skills), latestYear: Math.max(prev.latestYear ?? 2568, item.year),
          seniorCount: item.year > (prev.latestYear ?? 2568) ? (prev.seniorCount ?? 1) + item.seniorCount : Math.max(prev.seniorCount ?? 1, item.seniorCount),
        });
      } else {
        imported += 1;
        byKey.set(key, {
          id: `csv-t1-${Date.now()}-${idx}`, tier: 1,
          mono: item.name.replace(/^(บริษัท|ศูนย์|สำนักงาน|โรงพยาบาล)\s*/, '').slice(0, 2).toUpperCase() || 'OR',
          avatarBg: '#EEF3F8', avatarFg: '#1E3A5F', name: item.name, role: `หน่วยงานฝึกงานสาขา${item.majors[0] ?? ''}`,
          province: item.province, mode: item.mode, allowance: item.allowance, majors: item.majors, skills: item.skills,
          seniorCount: item.seniorCount, latestYear: item.year,
          description: `นำเข้าจากประวัติฝึกงานนักศึกษาคณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย (ปีการศึกษา ${item.year})`,
        });
      }
    });
    try {
      window.localStorage.setItem(CUSTOM_T1_STORAGE_KEY, JSON.stringify(Array.from(byKey.values())));
      window.dispatchEvent(new Event(DATA_CHANGE_EVENT));
    } catch { /* Ignore storage errors. */ }
  }

  let persistedInDb = false;
  try {
    const { data: dbRows, error: readErr } = await supabase.from('internship_organizations').select('id,name,majors,skills,senior_count,latest_year').limit(500);
    if (!readErr && Array.isArray(dbRows)) {
      const dbByKey = new Map(dbRows.map((o) => [normalizeOrgKey(String(o.name ?? '')), o]));
      const toInsert: Record<string, unknown>[] = [];
      let dbImported = 0; let dbMerged = 0;
      for (const item of uniqueRows) {
        const hit = dbByKey.get(normalizeOrgKey(item.name));
        if (hit) {
          dbMerged += 1;
          const oldYear = Number(hit.latest_year) || 2568; const oldCount = Number(hit.senior_count) || 1;
          await supabase.from('internship_organizations').update({
            majors: unionUniqueStrings(Array.isArray(hit.majors) ? hit.majors.map(String) : [], item.majors),
            skills: unionUniqueStrings(Array.isArray(hit.skills) ? hit.skills.map(String) : [], item.skills),
            latest_year: Math.max(oldYear, item.year),
            senior_count: item.year > oldYear ? oldCount + item.seniorCount : Math.max(oldCount, item.seniorCount),
            updated_at: new Date().toISOString(),
          }).eq('id', hit.id);
        } else {
          dbImported += 1;
          toInsert.push({
            name: item.name, role_summary: `หน่วยงานฝึกงานสาขา${item.majors[0] ?? ''}`,
            province: item.province, work_mode: item.mode, allowance: item.allowance,
            majors: item.majors, skills: item.skills, senior_count: item.seniorCount, latest_year: item.year,
            description: `นำเข้าจากประวัติฝึกงานนักศึกษาคณะวิทยาศาสตร์และเทคโนโลยี (ปี ${item.year})`,
          });
        }
      }
      if (toInsert.length === 0 || !(await supabase.from('internship_organizations').insert(toInsert)).error) {
        persistedInDb = true; imported = dbImported; merged = dbMerged;
      }
    }
  } catch { persistedInDb = false; }

  return { imported, merged, totalUnique: uniqueRows.length, persistedInDb };
}

export async function saveCustomTier2Postings(
  postings: InternshipPlace[],
): Promise<{ saved: number; persistedInDb: boolean }> {
  if (typeof window !== 'undefined') {
    const existing = readLocalPlaces(CUSTOM_T2_STORAGE_KEY);
    const seen = new Set(postings.map((p) => normalizeOrgKey(`${p.name} ${p.org ?? ''}`)));
    const merged = [...postings, ...existing.filter((p) => !seen.has(normalizeOrgKey(`${p.name} ${p.org ?? ''}`)))].slice(0, 40);
    try {
      window.localStorage.setItem(CUSTOM_T2_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event(DATA_CHANGE_EVENT));
    } catch { /* Ignore storage errors. */ }
  }

  let persistedInDb = false;
  try {
    const { data: dbRows } = await supabase.from('internship_postings').select('id,title,organization_name,majors,skills').eq('active', true).limit(300);
    const dbByKey = new Map((Array.isArray(dbRows) ? dbRows : []).map((p) => [normalizeOrgKey(`${String(p.title ?? '')} ${String(p.organization_name ?? '')}`), p]));
    const toInsert: Record<string, unknown>[] = [];
    for (const p of postings) {
      unmarkPlaceDeleted(2, p.name);
      const hit = dbByKey.get(normalizeOrgKey(`${p.name} ${p.org ?? ''}`));
      if (hit) {
        await supabase.from('internship_postings').update({
          majors: unionUniqueStrings(Array.isArray(hit.majors) ? hit.majors.map(String) : [], p.majors),
          skills: unionUniqueStrings(Array.isArray(hit.skills) ? hit.skills.map(String) : [], p.skills),
          deadline_label: p.deadline ?? null, description: p.description, synced_at: new Date().toISOString(),
        }).eq('id', hit.id);
      } else {
        toInsert.push({
          title: p.name, organization_name: p.org ?? p.name, province: p.province, work_mode: p.mode,
          allowance: p.allowance, majors: p.majors, skills: p.skills, source_label: p.source ?? 'ประกาศตรงถึงคณะฯ',
          deadline_label: p.deadline ?? null, apply_url: p.applyUrl ?? null, description: p.description, active: true,
        });
      }
    }
    if (toInsert.length === 0 || !(await supabase.from('internship_postings').insert(toInsert)).error) persistedInDb = true;
  } catch { persistedInDb = false; }

  return { saved: postings.length, persistedInDb };
}

export async function deleteInternshipPlace(place: InternshipPlace): Promise<void> {
  const targetKey = normalizeOrgKey(place.name);
  const storageKey = place.tier === 1 ? CUSTOM_T1_STORAGE_KEY : CUSTOM_T2_STORAGE_KEY;
  if (typeof window !== 'undefined') {
    const existing = readLocalPlaces(storageKey);
    const next = existing.filter((p) => p.id !== place.id && normalizeOrgKey(p.name) !== targetKey);
    if (next.length !== existing.length) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch { /* Ignore storage errors. */ }
    }
  }
  markPlaceDeleted(place);

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const table = place.tier === 1 ? 'internship_organizations' : 'internship_postings';
  const nameCol = place.tier === 1 ? 'name' : 'title';
  try {
    const idsToDelete = new Set<string>();
    if (uuidRe.test(place.id)) idsToDelete.add(place.id);
    if (targetKey) {
      const { data: rows } = await supabase.from(table).select(`id,${nameCol}`).limit(500);
      for (const row of (Array.isArray(rows) ? rows : []) as Record<string, unknown>[]) {
        if (normalizeOrgKey(String(row[nameCol] ?? '')) === targetKey && uuidRe.test(String(row.id ?? ''))) {
          idsToDelete.add(String(row.id));
        }
      }
    }
    if (idsToDelete.size > 0) await supabase.from(table).delete().in('id', Array.from(idsToDelete));
  } catch { /* Ignore DB delete failures when tables/policies are unavailable. */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DATA_CHANGE_EVENT));
}

function mergePlacesByName(list: InternshipPlace[]): InternshipPlace[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    const key = normalizeOrgKey(p.name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function loadInternshipPlaces(): Promise<InternshipPlace[]> {
  const localT1 = readLocalPlaces(CUSTOM_T1_STORAGE_KEY);
  const localT2 = readLocalPlaces(CUSTOM_T2_STORAGE_KEY);
  let dbT1: InternshipPlace[] = [];
  let dbT2: InternshipPlace[] = [];
  let dbReviews: Awaited<ReturnType<typeof fetchApprovedReviewsFromDb>> = [];

  try {
    const [{ data: orgs }, { data: postings }, revs] = await Promise.all([
      supabase.from('internship_organizations').select('id,name,role_summary,province,work_mode,allowance,majors,skills,description,senior_count,latest_year').limit(500),
      supabase.from('internship_postings').select('id,title,organization_name,province,work_mode,allowance,majors,skills,source_label,deadline_label,apply_url,description').eq('active', true).limit(200),
      fetchApprovedReviewsFromDb(),
    ]);
    dbReviews = revs;
    if (Array.isArray(orgs) && orgs.length > 0) {
      dbT1 = orgs.map((o) => ({
        id: String(o.id), tier: 1, mono: String(o.name ?? 'OR').slice(0, 2).toUpperCase(),
        avatarBg: '#EEF3F8', avatarFg: '#1E3A5F', name: String(o.name ?? ''),
        role: o.role_summary ? String(o.role_summary) : undefined, province: String(o.province ?? 'เลย'),
        mode: String(o.work_mode ?? 'Onsite'), allowance: String(o.allowance ?? 'สอบถามหน่วยงาน'),
        majors: Array.isArray(o.majors) ? o.majors.map(String) : [], skills: Array.isArray(o.skills) ? o.skills.map(String) : [],
        description: String(o.description ?? ''), seniorCount: typeof o.senior_count === 'number' ? o.senior_count : 1,
        latestYear: typeof o.latest_year === 'number' ? o.latest_year : 2568,
      }));
    }
    if (Array.isArray(postings) && postings.length > 0) {
      dbT2 = postings.map((p) => ({
        id: String(p.id), tier: 2, mono: String(p.organization_name ?? 'JB').slice(0, 2).toUpperCase(),
        avatarBg: '#EEF3F8', avatarFg: '#1E3A5F', name: String(p.title ?? ''), org: String(p.organization_name ?? ''),
        province: String(p.province ?? 'เลย'), mode: String(p.work_mode ?? 'Onsite'),
        allowance: String(p.allowance ?? 'สอบถามหน่วยงาน'),
        majors: Array.isArray(p.majors) ? p.majors.map(String) : [], skills: Array.isArray(p.skills) ? p.skills.map(String) : [],
        source: String(p.source_label ?? 'ประกาศตรงถึงคณะฯ'),
        deadline: p.deadline_label ? String(p.deadline_label) : undefined,
        applyUrl: p.apply_url ? String(p.apply_url) : undefined, description: String(p.description ?? ''),
      }));
    }
  } catch {
    // Tables not migrated yet — fall back to local + defaults.
  }

  const tier1 = mergePlacesByName([...dbT1, ...localT1, ...DEFAULT_TIER1_ORGS]);
  const tier2 = mergePlacesByName([...dbT2, ...localT2, ...DEFAULT_TIER2_POSTINGS]);
  return applyPlaceOverrides([...tier1, ...tier2], dbReviews);
}

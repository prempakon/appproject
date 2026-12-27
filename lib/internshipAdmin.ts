import { supabase } from './supabaseClient';
import { DEFAULT_PENDING_REVIEWS } from './internshipSeeds';
import type {
  InternshipStatus,
  PendingReviewItem,
  StudentInternshipProfile,
} from './internshipMatching';

const REVIEWS_STORAGE_KEY = 'lru_intern_pending_reviews_v1';
const REVIEWED_APPS_KEY = 'lru_intern_reviewed_apps_v2';
const DATA_EVENT = 'lru-intern-data-change';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const REVIEWS_CHANGE_EVENT = 'lru-intern-reviews-change';

export const REVIEW_TAGS = [
  'ได้ลงมือทำจริง',
  'พี่เลี้ยงดูแลดี',
  'มีเบี้ยเลี้ยง',
  'บรรยากาศเป็นกันเอง',
  'ได้ใช้ทักษะตรงสาย',
  'เดินทางสะดวก',
  'เหมาะกับฝึกงานครั้งแรก',
  'มีโอกาสรับทำงานต่อ',
] as const;

export async function loadAdviseeInternshipSummary(
  studentIds: string[],
): Promise<Record<string, { status: InternshipStatus; targetCount: number }>> {
  const result: Record<string, { status: InternshipStatus; targetCount: number }> = {};
  if (studentIds.length === 0) return result;
  const priority: Record<InternshipStatus, number> = {
    accepted: 5,
    interview: 4,
    applied: 3,
    saved: 2,
    rejected: 1,
  };
  try {
    const { data } = await supabase
      .from('student_applications')
      .select('user_id,status')
      .in('user_id', studentIds);
    if (!Array.isArray(data)) return result;
    for (const row of data) {
      const uid = String(row.user_id ?? '');
      const st = row.status as InternshipStatus;
      if (!uid || !priority[st]) continue;
      const cur = result[uid];
      if (!cur) {
        result[uid] = { status: st, targetCount: 1 };
      } else {
        cur.targetCount += 1;
        if (priority[st] > priority[cur.status]) cur.status = st;
      }
    }
  } catch {
    // Table not migrated yet — return empty map gracefully.
  }
  return result;
}

export function loadPendingReviews(): PendingReviewItem[] {
  if (typeof window === 'undefined') return DEFAULT_PENDING_REVIEWS;
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return DEFAULT_PENDING_REVIEWS;
    const parsed = JSON.parse(raw) as PendingReviewItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PENDING_REVIEWS;
  } catch {
    return DEFAULT_PENDING_REVIEWS;
  }
}

export function savePendingReviews(items: PendingReviewItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(REVIEWS_CHANGE_EVENT));
    window.dispatchEvent(new Event(DATA_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

export function hasSubmittedReviewForApp(appId: string): boolean {
  if (typeof window === 'undefined' || !appId) return false;
  try {
    const raw = window.localStorage.getItem(REVIEWED_APPS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    return Boolean(map[appId]);
  } catch {
    return false;
  }
}

function markAppReviewed(appId: string): void {
  if (typeof window === 'undefined' || !appId) return;
  try {
    const raw = window.localStorage.getItem(REVIEWED_APPS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    map[appId] = true;
    window.localStorage.setItem(REVIEWED_APPS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors.
  }
}

export async function submitStudentReview(input: {
  appId: string;
  organizationId?: string;
  organizationName: string;
  major: string;
  quote: string;
  tags: string[];
  userId?: string | null;
}): Promise<PendingReviewItem> {
  const newItem: PendingReviewItem = {
    id: `rev-${Date.now()}`,
    organizationName: input.organizationName,
    major: input.major,
    cohort: `นักศึกษาสาขา${input.major} (ปี 2569)`,
    quote: input.quote.trim(),
    tags: input.tags,
    status: 'pending',
  };

  const current = loadPendingReviews();
  savePendingReviews([newItem, ...current]);
  markAppReviewed(input.appId);

  try {
    let orgUuid: string | null =
      input.organizationId && UUID_RE.test(input.organizationId) ? input.organizationId : null;
    if (!orgUuid) {
      const { data: matchedOrg } = await supabase
        .from('internship_organizations')
        .select('id')
        .eq('name', input.organizationName)
        .limit(1)
        .maybeSingle();
      if (matchedOrg && typeof matchedOrg.id === 'string') orgUuid = matchedOrg.id;
    }
    if (orgUuid && input.userId) {
      const { data: inserted } = await supabase
        .from('placement_reviews')
        .insert({
          organization_id: orgUuid,
          author_user_id: input.userId,
          major: input.major,
          academic_year: 2569,
          quote: newItem.quote,
          tags: newItem.tags,
          approved: false,
        })
        .select('id')
        .single();
      if (inserted && typeof inserted.id === 'string') {
        const synced: PendingReviewItem = { ...newItem, id: inserted.id };
        savePendingReviews([synced, ...current]);
        return synced;
      }
    }
  } catch {
    // Keep local review queued smoothly if DB/RLS is unavailable.
  }

  return newItem;
}

export async function fetchPendingReviewsFromDb(): Promise<PendingReviewItem[] | null> {
  try {
    const { data, error } = await supabase
      .from('placement_reviews')
      .select('id,major,academic_year,quote,tags,approved,organization_id,internship_organizations(name)')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error || !Array.isArray(data) || data.length === 0) return null;

    const dbItems: PendingReviewItem[] = data.map((row) => {
      const orgJoin = row.internship_organizations as { name?: string } | { name?: string }[] | null;
      const orgName = Array.isArray(orgJoin)
        ? String(orgJoin[0]?.name ?? 'สถานประกอบการ')
        : String(orgJoin?.name ?? 'สถานประกอบการ');
      const major = String(row.major ?? 'ไม่ระบุสาขา');
      const year = typeof row.academic_year === 'number' ? row.academic_year : 2569;
      return {
        id: String(row.id),
        organizationName: orgName,
        major,
        cohort: `นักศึกษาสาขา${major} (ปี ${year})`,
        quote: String(row.quote ?? ''),
        tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
        status: row.approved ? 'approved' : 'pending',
      };
    });

    const local = loadPendingReviews();
    const byId = new Map<string, PendingReviewItem>();
    for (const item of dbItems) byId.set(item.id, item);
    for (const item of local) {
      if (!byId.has(item.id) && !dbItems.some((d) => d.quote === item.quote && d.organizationName === item.organizationName)) {
        byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values());
    savePendingReviews(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function updateReviewApprovalInDb(reviewId: string, approved: boolean): Promise<void> {
  if (!UUID_RE.test(reviewId)) return;
  try {
    await supabase.from('placement_reviews').update({ approved }).eq('id', reviewId);
  } catch {
    // Best-effort DB sync.
  }
}

export async function fetchStudentPreferencesFromDb(
  userId: string,
): Promise<Partial<StudentInternshipProfile> | null> {
  try {
    const { data, error } = await supabase
      .from('student_internship_preferences')
      .select('major,track,track_locked,skills,preferred_provinces,preferred_modes,project_summary')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as Record<string, unknown>;
    return {
      major: typeof row.major === 'string' && row.major.trim() ? row.major : undefined,
      track: typeof row.track === 'string' && row.track.trim() ? row.track : undefined,
      trackLocked: typeof row.track_locked === 'boolean' ? row.track_locked : undefined,
      skills: Array.isArray(row.skills) ? row.skills.map(String) : undefined,
      provinces: Array.isArray(row.preferred_provinces)
        ? row.preferred_provinces.map(String)
        : undefined,
      modes: Array.isArray(row.preferred_modes) ? row.preferred_modes.map(String) : undefined,
      projectSummary: typeof row.project_summary === 'string' ? row.project_summary : undefined,
    };
  } catch {
    return null;
  }
}

export async function fetchApplicationStatusesFromDb(
  userId: string,
): Promise<Record<string, InternshipStatus> | null> {
  try {
    const { data, error } = await supabase
      .from('student_applications')
      .select('target_id,status')
      .eq('user_id', userId);
    if (error || !Array.isArray(data) || data.length === 0) return null;
    const map: Record<string, InternshipStatus> = {};
    for (const row of data) {
      const id = String(row.target_id ?? '');
      const st = row.status as InternshipStatus;
      if (id && st) map[id] = st;
    }
    return map;
  } catch {
    return null;
  }
}

export async function fetchApprovedReviewsFromDb(): Promise<PendingReviewItem[]> {
  try {
    const { data, error } = await supabase
      .from('placement_reviews')
      .select('id,major,academic_year,quote,tags,internship_organizations(name)')
      .eq('approved', true)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => {
      const orgJoin = row.internship_organizations as { name?: string } | { name?: string }[] | null;
      const orgName = Array.isArray(orgJoin)
        ? String(orgJoin[0]?.name ?? '')
        : String(orgJoin?.name ?? '');
      const major = String(row.major ?? 'ไม่ระบุสาขา');
      const year = typeof row.academic_year === 'number' ? row.academic_year : 2569;
      return {
        id: String(row.id),
        organizationName: orgName,
        major,
        cohort: `นักศึกษาสาขา${major} (ปี ${year})`,
        quote: String(row.quote ?? ''),
        tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
        status: 'approved' as const,
      };
    });
  } catch {
    return [];
  }
}

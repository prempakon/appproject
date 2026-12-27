// Local/DB override helpers so Admin Tab 1 can Create, Edit, and Promote Tier 1/2 places cleanly.
import { supabase } from './supabaseClient';
import { loadPendingReviews } from './internshipAdmin';
import { normalizeOrgKey, unionUniqueStrings } from './internshipCsv';
import type { InternshipPlace, PendingReviewItem } from './internshipMatching';

const PLACE_OVERRIDES_KEY = 'lru_intern_place_overrides_v2';
const CUSTOM_T1_KEY = 'lru_intern_custom_orgs_v1';
const DELETED_PLACES_KEY = 'lru_intern_deleted_places_v1';
const DATA_EVENT = 'lru-intern-data-change';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const deletedPlaceKey = (tier: number, name: string) => `${tier}::${normalizeOrgKey(name)}`;

export function loadDeletedPlaceKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DELETED_PLACES_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown[]) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveDeletedPlaceKeys(keys: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DELETED_PLACES_KEY, JSON.stringify(Array.from(keys)));
    window.dispatchEvent(new Event(DATA_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

export function markPlaceDeleted(place: InternshipPlace): void {
  const keys = loadDeletedPlaceKeys();
  keys.add(place.id);
  const nameKey = deletedPlaceKey(place.tier, place.name);
  if (normalizeOrgKey(place.name)) keys.add(nameKey);
  if (typeof window !== 'undefined') {
    try {
      const map = loadPlaceOverrides();
      if (place.id in map) {
        delete map[place.id];
        window.localStorage.setItem(PLACE_OVERRIDES_KEY, JSON.stringify(map));
      }
    } catch {
      // Ignore storage errors.
    }
  }
  saveDeletedPlaceKeys(keys);
}

export function unmarkPlaceDeleted(tier: number, name: string): void {
  const keys = loadDeletedPlaceKeys();
  const nameKey = deletedPlaceKey(tier, name);
  if (!keys.delete(nameKey)) return;
  saveDeletedPlaceKeys(keys);
}

export function loadPlaceOverrides(): Record<string, Partial<InternshipPlace>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PLACE_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Partial<InternshipPlace>>) : {};
  } catch {
    return {};
  }
}

export function saveEditedInternshipPlace(updated: InternshipPlace): void {
  if (typeof window !== 'undefined') {
    try {
      const map = loadPlaceOverrides();
      map[updated.id] = updated;
      window.localStorage.setItem(PLACE_OVERRIDES_KEY, JSON.stringify(map));
      window.dispatchEvent(new Event(DATA_EVENT));
    } catch {
      // Ignore storage errors.
    }
  }
  void persistPlaceEditToSupabase(updated);
}

async function persistPlaceEditToSupabase(updated: InternshipPlace): Promise<void> {
  if (!UUID_RE.test(updated.id)) return;
  try {
    if (updated.tier === 1) {
      await supabase
        .from('internship_organizations')
        .update({
          name: updated.name,
          role_summary: updated.role ?? null,
          department: updated.department ?? null,
          address: updated.address ?? null,
          province: updated.province,
          work_mode: updated.mode,
          allowance: updated.allowance,
          majors: updated.majors,
          skills: updated.skills,
          description: updated.description,
          contact_name: updated.contactName ?? null,
          contact_position: updated.contactPosition ?? null,
          contact_phone: updated.contactPhone ?? null,
          contact_email: updated.contactEmail ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', updated.id);
    } else {
      await supabase
        .from('internship_postings')
        .update({
          title: updated.name,
          province: updated.province,
          work_mode: updated.mode,
          allowance: updated.allowance,
          majors: updated.majors,
          skills: updated.skills,
          description: updated.description,
        })
        .eq('id', updated.id);
    }
  } catch {
    // Local override keeps UI consistent if DB table/policy is unavailable.
  }
}

export function applyPlaceOverrides(
  places: InternshipPlace[],
  dbApprovedReviews: PendingReviewItem[] = [],
): InternshipPlace[] {
  const deleted = loadDeletedPlaceKeys();
  const visible = deleted.size > 0
    ? places.filter((p) => !deleted.has(p.id) && !deleted.has(deletedPlaceKey(p.tier, p.name)))
    : places;
  const map = loadPlaceOverrides();
  const localApproved = loadPendingReviews().filter((r) => r.status === 'approved');
  const seenRev = new Set<string>();
  const approvedReviews: PendingReviewItem[] = [];
  for (const r of [...dbApprovedReviews, ...localApproved]) {
    const key = `${r.organizationName.trim().toLowerCase()}::${r.quote.trim()}`;
    if (r.quote.trim() && !seenRev.has(key)) {
      seenRev.add(key);
      approvedReviews.push(r);
    }
  }
  const hasOverrides = Object.keys(map).length > 0;
  if (!hasOverrides && approvedReviews.length === 0) return visible;

  return visible.map((place) => {
    const base = map[place.id] ? { ...place, ...map[place.id] } : place;
    if (base.tier !== 1 || approvedReviews.length === 0) return base;
    const key = base.name.trim().toLowerCase();
    const matched = approvedReviews.filter((r) => r.organizationName.trim().toLowerCase() === key);
    if (matched.length === 0) return base;
    const existing = base.reviews ?? [];
    const seenQuotes = new Set(existing.map((r) => r.quote.trim()));
    const added = matched
      .filter((r) => r.quote.trim() && !seenQuotes.has(r.quote.trim()))
      .map((r) => ({ quote: r.quote, tags: r.tags, author: r.cohort, academicYear: 2569 }));
    return added.length > 0 ? { ...base, reviews: [...added, ...existing] } : base;
  });
}

export function addCustomTier1Organization(place: InternshipPlace): void {
  const targetKey = normalizeOrgKey(place.name);
  unmarkPlaceDeleted(1, place.name);
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(CUSTOM_T1_KEY);
      const existing: InternshipPlace[] = raw ? (JSON.parse(raw) as InternshipPlace[]) : [];
      const match = existing.find((p) => normalizeOrgKey(p.name) === targetKey);
      const merged = match
        ? existing.map((p) =>
            normalizeOrgKey(p.name) === targetKey
              ? {
                  ...p,
                  ...place,
                  id: p.id,
                  majors: unionUniqueStrings(p.majors, place.majors),
                  skills: unionUniqueStrings(p.skills, place.skills),
                  seniorCount: Math.max(p.seniorCount ?? 1, place.seniorCount ?? 1),
                  latestYear: Math.max(p.latestYear ?? 2568, place.latestYear ?? 2569),
                }
              : p,
          )
        : [place, ...existing];
      window.localStorage.setItem(CUSTOM_T1_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event(DATA_EVENT));
    } catch {
      // Ignore storage errors.
    }
  }
  void (async () => {
    try {
      const { data: rows } = await supabase
        .from('internship_organizations')
        .select('id,name,majors,skills,senior_count,latest_year')
        .limit(300);
      const existing = Array.isArray(rows)
        ? rows.find((r) => normalizeOrgKey(String(r.name ?? '')) === targetKey)
        : null;
      if (existing) {
        await supabase
          .from('internship_organizations')
          .update({
            role_summary: place.role ?? null,
            department: place.department ?? null,
            address: place.address ?? null,
            majors: unionUniqueStrings(Array.isArray(existing.majors) ? existing.majors.map(String) : [], place.majors),
            skills: unionUniqueStrings(Array.isArray(existing.skills) ? existing.skills.map(String) : [], place.skills),
            senior_count: Math.max(Number(existing.senior_count) || 1, place.seniorCount ?? 1),
            latest_year: Math.max(Number(existing.latest_year) || 2568, place.latestYear ?? 2569),
            contact_name: place.contactName ?? null,
            contact_position: place.contactPosition ?? null,
            contact_phone: place.contactPhone ?? null,
            contact_email: place.contactEmail ?? null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('internship_organizations').insert({
          name: place.name,
          role_summary: place.role ?? null,
          department: place.department ?? null,
          address: place.address ?? null,
          province: place.province,
          work_mode: place.mode,
          allowance: place.allowance,
          majors: place.majors,
          skills: place.skills,
          description: place.description,
          senior_count: place.seniorCount ?? 1,
          latest_year: place.latestYear ?? 2569,
          contact_name: place.contactName ?? null,
          contact_position: place.contactPosition ?? null,
          contact_phone: place.contactPhone ?? null,
          contact_email: place.contactEmail ?? null,
          is_verified: true,
        });
      }
    } catch {
      // Best-effort DB sync; local override already updated.
    }
  })();
}

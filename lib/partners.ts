// UBI / MOU partner directory helpers.
// Zero new SQL: the partner marker lives inside the existing
// `jobs.employment_type` text column as a " · UBI / MOU" suffix.

import type { Job } from './platform.types';

export const UBI_MOU_TAG = 'UBI / MOU';

const TAG_RE = /\s*[·|/-]?\s*UBI\s*\/\s*MOU\s*/gi;

export function hasUbiMouTag(value: string | null | undefined): boolean {
  return typeof value === 'string' && /UBI\s*\/\s*MOU/i.test(value);
}

export function withoutUbiMouTag(value: string | null | undefined): string {
  return (value ?? '').replace(TAG_RE, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function withUbiMouTag(value: string | null | undefined, enabled: boolean): string {
  const base = withoutUbiMouTag(value) || 'ฝึกงาน';
  return enabled ? `${base} · ${UBI_MOU_TAG}` : base;
}

/** A job counts as a partner internship when either field carries the tag. */
export function isUbiMouJob(job: Pick<Job, 'employment_type' | 'career_category'>): boolean {
  return hasUbiMouTag(job.employment_type) || hasUbiMouTag(job.career_category);
}

export interface PartnerCompany {
  id: string;
  name: string;
  industry: string;
  location: string;
  website: string | null;
  description: string;
  openRoles: number;
  skills: string[];
}

/**
 * Derive partner companies from existing job rows (no new table).
 * Top companies are ranked by open UBI/MOU roles, then name.
 */
export function buildPartnerCompanies(jobs: Job[]): PartnerCompany[] {
  const map = new Map<string, PartnerCompany>();
  for (const job of jobs) {
    if (!isUbiMouJob(job)) continue;
    const company = job.company;
    const id = company?.id || job.company_id || `partner-${job.id}`;
    const current = map.get(id) ?? {
      id,
      name: company?.name || 'สถานประกอบการ',
      industry: company?.industry || '',
      location: company?.location || job.location || '',
      website: company?.website ?? null,
      description: company?.description || '',
      openRoles: 0,
      skills: [],
    };
    current.openRoles += 1;
    if (!current.location && job.location) current.location = job.location;
    for (const skill of job.required_skills ?? []) {
      if (current.skills.length >= 6) break;
      if (!current.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
        current.skills.push(skill);
      }
    }
    map.set(id, current);
  }
  return [...map.values()].sort(
    (a, b) => b.openRoles - a.openRoles || a.name.localeCompare(b.name, 'th'),
  );
}

/** Partner listings sorted by company name, for the searchable table. */
export function partnerJobs(jobs: Job[]): Job[] {
  return jobs
    .filter(isUbiMouJob)
    .sort((a, b) => (a.company?.name ?? '').localeCompare(b.company?.name ?? '', 'th'));
}

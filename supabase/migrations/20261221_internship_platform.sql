-- LRU Intern — 2-Tier Deterministic Internship Platform Schema & RLS
-- Covers: student preferences, Tier 1 senior-proven orgs & reviews,
-- Tier 2 cached/manual postings, and student application tracking.

create table if not exists public.student_internship_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  major text not null,
  track text not null default 'ฝึกประสบการณ์วิชาชีพ (2–4 เดือน)',
  skills text[] not null default '{}',
  preferred_provinces text[] not null default '{}',
  preferred_modes text[] not null default '{Onsite,Hybrid}',
  project_summary text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.internship_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role_summary text,
  province text not null,
  work_mode text not null default 'Onsite',
  allowance text not null default 'สอบถามหน่วยงาน',
  majors text[] not null default '{}',
  skills text[] not null default '{}',
  description text not null default '',
  senior_count integer not null default 1 check (senior_count >= 0),
  latest_year integer not null default 2568,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.senior_placements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.internship_organizations (id) on delete cascade,
  major text not null,
  academic_year integer not null,
  student_code_hash text,
  created_at timestamptz not null default now()
);

create table if not exists public.placement_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.internship_organizations (id) on delete cascade,
  author_user_id uuid references public.profiles (id) on delete set null,
  major text not null,
  academic_year integer not null default 2568,
  quote text not null,
  tags text[] not null default '{}',
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.internship_postings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organization_name text not null,
  province text not null,
  work_mode text not null default 'Onsite',
  allowance text not null default 'สอบถามหน่วยงาน',
  majors text[] not null default '{}',
  skills text[] not null default '{}',
  source_label text not null default 'ประกาศตรงถึงคณะฯ',
  deadline_label text,
  apply_url text,
  description text not null default '',
  active boolean not null default true,
  synced_at timestamptz not null default now()
);

create table if not exists public.student_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_id text not null,
  target_tier integer not null check (target_tier in (1, 2)),
  status text not null check (status in ('saved', 'applied', 'interview', 'accepted', 'rejected')),
  updated_at timestamptz not null default now(),
  unique (user_id, target_id)
);

-- Indexes
create index if not exists internship_orgs_province_idx on public.internship_organizations (province);
create index if not exists senior_placements_org_idx on public.senior_placements (organization_id);
create index if not exists placement_reviews_org_approved_idx on public.placement_reviews (organization_id, approved);
create index if not exists internship_postings_active_idx on public.internship_postings (active, province);
create index if not exists student_applications_user_idx on public.student_applications (user_id);

-- RLS
alter table public.student_internship_preferences enable row level security;
alter table public.internship_organizations enable row level security;
alter table public.senior_placements enable row level security;
alter table public.placement_reviews enable row level security;
alter table public.internship_postings enable row level security;
alter table public.student_applications enable row level security;

-- Preferences: owner / advisor_of / admin
drop policy if exists "prefs_select_scope" on public.student_internship_preferences;
create policy "prefs_select_scope" on public.student_internship_preferences
  for select to authenticated
  using (auth.uid() = user_id or public.is_advisor_of(user_id) or public.is_admin());

drop policy if exists "prefs_write_own" on public.student_internship_preferences;
create policy "prefs_write_own" on public.student_internship_preferences
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Tier 1 organizations: public read, admin write
drop policy if exists "orgs_read_all" on public.internship_organizations;
create policy "orgs_read_all" on public.internship_organizations
  for select to anon, authenticated using (true);

drop policy if exists "orgs_admin_write" on public.internship_organizations;
create policy "orgs_admin_write" on public.internship_organizations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Senior placements: staff & students read aggregate rows, admin writes
drop policy if exists "senior_placements_read_auth" on public.senior_placements;
create policy "senior_placements_read_auth" on public.senior_placements
  for select to authenticated using (true);

drop policy if exists "senior_placements_admin_write" on public.senior_placements;
create policy "senior_placements_admin_write" on public.senior_placements
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Reviews: approved visible to all; author sees own; admin manages all
drop policy if exists "reviews_read_approved_or_own" on public.placement_reviews;
create policy "reviews_read_approved_or_own" on public.placement_reviews
  for select to anon, authenticated
  using (approved = true or auth.uid() = author_user_id or public.is_admin());

drop policy if exists "reviews_insert_own" on public.placement_reviews;
create policy "reviews_insert_own" on public.placement_reviews
  for insert to authenticated
  with check (auth.uid() = author_user_id and approved = false);

drop policy if exists "reviews_admin_manage" on public.placement_reviews;
create policy "reviews_admin_manage" on public.placement_reviews
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Tier 2 postings: active readable by all, admin manages all
drop policy if exists "postings_read_active" on public.internship_postings;
create policy "postings_read_active" on public.internship_postings
  for select to anon, authenticated
  using (active = true or public.is_admin());

drop policy if exists "postings_admin_write" on public.internship_postings;
create policy "postings_admin_write" on public.internship_postings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Student applications: owner / advisor_of / admin
drop policy if exists "apps_select_scope" on public.student_applications;
create policy "apps_select_scope" on public.student_applications
  for select to authenticated
  using (auth.uid() = user_id or public.is_advisor_of(user_id) or public.is_admin());

drop policy if exists "apps_write_own" on public.student_applications;
create policy "apps_write_own" on public.student_applications
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

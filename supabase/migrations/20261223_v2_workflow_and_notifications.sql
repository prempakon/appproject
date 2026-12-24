-- LRU Intern v2 — 13 Majors, Locked Track, Multi-Round Applications,
-- Self-Found Organizations, Mentor Contacts (PDPA), Notifications & Prep Calendar.
-- Note: Safe to run after 20261221_internship_platform.sql (and ensures base tables exist).

-- 0. Ensure base v1 tables exist if v1 migration has not been executed yet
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

-- 1. Locked internship track on student preferences
alter table public.student_internship_preferences
  add column if not exists track_locked boolean not null default false,
  add column if not exists track_locked_at timestamptz;

-- 2. Real faculty columns on Tier 1 organizations
alter table public.internship_organizations
  add column if not exists department text,
  add column if not exists address text,
  add column if not exists position_title text,
  add column if not exists contact_name text,
  add column if not exists contact_position text,
  add column if not exists contact_phone text,
  add column if not exists contact_email text,
  add column if not exists is_verified boolean not null default true;

-- 3. Multi-round formal internship applications & documents
create table if not exists public.internship_document_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  round_number integer not null default 1 check (round_number >= 1),
  organization_id text,
  organization_name text not null,
  is_self_found boolean not null default false,
  self_found_details jsonb,
  major text not null,
  track text not null,
  status text not null default 'submitted' check (
    status in (
      'submitted',
      'needs_revision',
      'dept_approved',
      'request_letter_ready',
      'acceptance_uploaded',
      'referral_ready',
      'rejected_by_company',
      'in_progress',
      'completed'
    )
  ),
  revision_note text,
  rejection_reason text,
  attachments jsonb not null default '{}'::jsonb,
  request_letter_url text,
  faculty_mailed boolean not null default false,
  acceptance_proof_url text,
  referral_letter_url text,
  -- Private site mentor contact info (PDPA protected via RLS)
  mentor_name text,
  mentor_position text,
  mentor_phone text,
  mentor_email text,
  mentor_line text,
  during_log_note text,
  post_doc_url text,
  supervision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, round_number)
);

create index if not exists intern_doc_apps_user_idx
  on public.internship_document_applications (user_id, round_number desc);
create index if not exists intern_doc_apps_status_idx
  on public.internship_document_applications (status);

alter table public.internship_document_applications enable row level security;

drop policy if exists "doc_apps_select_scope" on public.internship_document_applications;
create policy "doc_apps_select_scope" on public.internship_document_applications
  for select to authenticated
  using (auth.uid() = user_id or public.is_advisor_of(user_id) or public.is_admin());

drop policy if exists "doc_apps_insert_own" on public.internship_document_applications;
create policy "doc_apps_insert_own" on public.internship_document_applications
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "doc_apps_update_scope" on public.internship_document_applications;
create policy "doc_apps_update_scope" on public.internship_document_applications
  for update to authenticated
  using (auth.uid() = user_id or public.is_advisor_of(user_id) or public.is_admin())
  with check (auth.uid() = user_id or public.is_advisor_of(user_id) or public.is_admin());

-- 4. In-App Notifications table (Layer 1 of 2-Layer Notification System)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  link text not null default '/applications',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "notifications_insert_auth" on public.notifications;
create policy "notifications_insert_auth" on public.notifications
  for insert to authenticated
  with check (true);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Preparation Calendar Events (13 activities, 44 faculty hours — Admin editable)
create table if not exists public.preparation_calendar_events (
  id uuid primary key default gen_random_uuid(),
  order_no integer not null,
  date_label text not null,
  title text not null,
  hours integer not null default 0 check (hours >= 0),
  target_group text not null default 'รหัส 67, ว.6907T, ว.6806',
  responsible text not null default 'คณะวิทยาศาสตร์และเทคโนโลยี (13 หลักสูตร)',
  academic_year text not null default '2569-2570',
  updated_at timestamptz not null default now()
);

alter table public.preparation_calendar_events enable row level security;

drop policy if exists "prep_calendar_read_auth" on public.preparation_calendar_events;
create policy "prep_calendar_read_auth" on public.preparation_calendar_events
  for select to authenticated using (true);

drop policy if exists "prep_calendar_admin_write" on public.preparation_calendar_events;
create policy "prep_calendar_admin_write" on public.preparation_calendar_events
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

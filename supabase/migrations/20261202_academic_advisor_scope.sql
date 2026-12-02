-- Academic Structure (Faculties & Majors), Advisor Role, and Portfolio Enhancements
-- Covers study scope 1.3.1 (Admin), 1.3.2 (Student), and 1.3.3 (Advisor) idempotently.

-- 1) Expand profiles.role to ('student', 'advisor', 'admin') + add faculty and advisor_id
alter table public.profiles
  add column if not exists faculty text;

alter table public.profiles
  add column if not exists advisor_id uuid references public.profiles (id) on delete set null;

create index if not exists profiles_advisor_id_idx on public.profiles (advisor_id);
create index if not exists profiles_faculty_idx on public.profiles (faculty);

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint if exists %I', c.conname);
  end loop;
end $$;

alter table public.profiles
  add constraint profiles_role_check check (role in ('student', 'advisor', 'admin'));

-- 2) Master tables: faculties & majors
create table if not exists public.faculties (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.majors (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculties (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (faculty_id, name)
);

create index if not exists majors_faculty_id_idx on public.majors (faculty_id);

drop trigger if exists faculties_updated_at on public.faculties;
create trigger faculties_updated_at
  before update on public.faculties
  for each row execute function public.handle_updated_at();

drop trigger if exists majors_updated_at on public.majors;
create trigger majors_updated_at
  before update on public.majors
  for each row execute function public.handle_updated_at();

-- Seed default Loei Rajabhat University faculties and majors idempotently
insert into public.faculties (name) values
  ('คณะวิทยาศาสตร์และเทคโนโลยี'),
  ('คณะวิทยาการจัดการ'),
  ('คณะครุศาสตร์'),
  ('คณะมนุษยศาสตร์และสังคมศาสตร์'),
  ('คณะเทคโนโลยีอุตสาหกรรม')
on conflict (name) do nothing;

insert into public.majors (faculty_id, name)
select f.id, m.major_name
from public.faculties f
join (
  values
    ('คณะวิทยาศาสตร์และเทคโนโลยี', 'วิทยาการคอมพิวเตอร์'),
    ('คณะวิทยาศาสตร์และเทคโนโลยี', 'เทคโนโลยีสารสนเทศ'),
    ('คณะวิทยาศาสตร์และเทคโนโลยี', 'วิทยาศาสตร์สิ่งแวดล้อม'),
    ('คณะวิทยาศาสตร์และเทคโนโลยี', 'สาธารณสุขศาสตร์'),
    ('คณะวิทยาการจัดการ', 'การบัญชี'),
    ('คณะวิทยาการจัดการ', 'การตลาดดิจิทัล'),
    ('คณะวิทยาการจัดการ', 'การบริหารธุรกิจ'),
    ('คณะวิทยาการจัดการ', 'นิเทศศาสตร์ดิจิทัล'),
    ('คณะครุศาสตร์', 'คอมพิวเตอร์ศึกษา'),
    ('คณะครุศาสตร์', 'ภาษาอังกฤษ'),
    ('คณะครุศาสตร์', 'ประถมศึกษา'),
    ('คณะมนุษยศาสตร์และสังคมศาสตร์', 'ภาษาไทย'),
    ('คณะมนุษยศาสตร์และสังคมศาสตร์', 'รัฐประศาสนศาสตร์'),
    ('คณะมนุษยศาสตร์และสังคมศาสตร์', 'การพัฒนาชุมชน'),
    ('คณะเทคโนโลยีอุตสาหกรรม', 'วิศวกรรมการจัดการอุตสาหกรรม'),
    ('คณะเทคโนโลยีอุตสาหกรรม', 'เทคโนโลยีไฟฟ้าและอิเล็กทรอนิกส์')
) as m(faculty_name, major_name)
  on f.name = m.faculty_name
on conflict (faculty_id, name) do nothing;

-- 3) Portfolio columns for category, external links, and owner visibility control
alter table public.portfolios
  add column if not exists category text;

alter table public.portfolios
  add column if not exists is_public boolean not null default true;

-- 4) Helper functions for Advisor role & advisor-student relationship (no RLS recursion)
create or replace function public.is_advisor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'advisor'
  );
$$;

revoke all on function public.is_advisor() from public;
grant execute on function public.is_advisor() to authenticated;

create or replace function public.is_advisor_of(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = target_student_id
      and advisor_id = auth.uid()
  ) and public.is_advisor();
$$;

revoke all on function public.is_advisor_of(uuid) from public;
grant execute on function public.is_advisor_of(uuid) to authenticated;

-- Public-safe directory of advisors for profile display / assignment
create or replace function public.list_advisors_directory()
returns table (
  id uuid,
  name text,
  email text,
  faculty text,
  major text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.name, p.email, p.faculty, p.major
  from public.profiles p
  where p.role = 'advisor'
  order by p.name asc;
$$;

revoke all on function public.list_advisors_directory() from public;
grant execute on function public.list_advisors_directory() to authenticated;

-- 5) RLS for faculties & majors
alter table public.faculties enable row level security;
alter table public.majors enable row level security;

drop policy if exists "faculties_read_all" on public.faculties;
create policy "faculties_read_all" on public.faculties
  for select to anon, authenticated using (true);

drop policy if exists "faculties_admin_write" on public.faculties;
create policy "faculties_admin_write" on public.faculties
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "majors_read_all" on public.majors;
create policy "majors_read_all" on public.majors
  for select to anon, authenticated using (true);

drop policy if exists "majors_admin_write" on public.majors;
create policy "majors_admin_write" on public.majors
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.faculties, public.majors to anon, authenticated;
grant insert, update, delete on public.faculties, public.majors to authenticated;

-- 6) Extend RLS on profiles, portfolios, and analysis_results for Advisors
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
drop policy if exists "profiles_select_own_advisor_or_admin" on public.profiles;
create policy "profiles_select_own_advisor_or_admin" on public.profiles
  for select to authenticated
  using (
    auth.uid() = id
    or public.is_admin()
    or (public.is_advisor() and advisor_id = auth.uid())
  );

drop policy if exists "portfolios_select_own_or_admin" on public.portfolios;
drop policy if exists "portfolios_select_own_advisor_or_admin" on public.portfolios;
create policy "portfolios_select_own_advisor_or_admin" on public.portfolios
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_admin()
    or public.is_advisor_of(user_id)
  );

drop policy if exists "analysis_select_own_or_admin" on public.analysis_results;
drop policy if exists "analysis_select_own_advisor_or_admin" on public.analysis_results;
create policy "analysis_select_own_advisor_or_admin" on public.analysis_results
  for select to authenticated
  using (
    auth.uid() = user_id
    or public.is_admin()
    or public.is_advisor_of(user_id)
  );

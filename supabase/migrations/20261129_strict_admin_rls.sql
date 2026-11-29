-- Strict Admin & Owner RLS Migration (idempotent)
-- Replaces permissive prototype policies from fix_rls_admin.sql and broken email checks from fix_rls_strict.sql.

-- 1) Helper function to check admin role without RLS recursion
create or replace function public.is_admin()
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
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 2) Prevent non-admins from changing their own role via UPDATE
create or replace function public.prevent_non_admin_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.role() <> 'service_role' and not public.is_admin() then
      raise exception 'Only admins may change profile roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
create trigger profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_non_admin_role_change();

-- 3) profiles RLS
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_select_all_auth" on public.profiles;
drop policy if exists "profiles_user_select" on public.profiles;
drop policy if exists "profiles_admin_all" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_update_all_auth" on public.profiles;
drop policy if exists "profiles_delete_all_auth" on public.profiles;
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
drop policy if exists "profiles_insert_student_own" on public.profiles;
drop policy if exists "profiles_update_own_or_admin" on public.profiles;
drop policy if exists "profiles_delete_admin_only" on public.profiles;

create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using (auth.uid() = id or public.is_admin());

create policy "profiles_insert_student_own" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id and role = 'student');

create policy "profiles_update_own_or_admin" on public.profiles
  for update to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

create policy "profiles_delete_admin_only" on public.profiles
  for delete to authenticated
  using (public.is_admin());

-- 4) portfolios RLS
alter table public.portfolios enable row level security;

drop policy if exists "portfolios_select_own" on public.portfolios;
drop policy if exists "portfolios_select_all_auth" on public.portfolios;
drop policy if exists "portfolios_user_select" on public.portfolios;
drop policy if exists "portfolios_user_insert" on public.portfolios;
drop policy if exists "portfolios_user_update" on public.portfolios;
drop policy if exists "portfolios_insert_own" on public.portfolios;
drop policy if exists "portfolios_delete_own" on public.portfolios;
drop policy if exists "portfolios_admin_all" on public.portfolios;
drop policy if exists "portfolios_select_own_or_admin" on public.portfolios;
drop policy if exists "portfolios_insert_own_or_admin" on public.portfolios;
drop policy if exists "portfolios_update_own_or_admin" on public.portfolios;
drop policy if exists "portfolios_delete_own_or_admin" on public.portfolios;

create policy "portfolios_select_own_or_admin" on public.portfolios
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "portfolios_insert_own_or_admin" on public.portfolios
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin());

create policy "portfolios_update_own_or_admin" on public.portfolios
  for update to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

create policy "portfolios_delete_own_or_admin" on public.portfolios
  for delete to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- 5) analysis_results RLS
alter table public.analysis_results enable row level security;

drop policy if exists "analysis_select_own" on public.analysis_results;
drop policy if exists "analysis_select_all_auth" on public.analysis_results;
drop policy if exists "analysis_insert_own" on public.analysis_results;
drop policy if exists "analysis_results_user_select" on public.analysis_results;
drop policy if exists "analysis_results_admin_all" on public.analysis_results;
drop policy if exists "analysis_select_own_or_admin" on public.analysis_results;
drop policy if exists "analysis_insert_own_or_admin" on public.analysis_results;

create policy "analysis_select_own_or_admin" on public.analysis_results
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "analysis_insert_own_or_admin" on public.analysis_results
  for insert to authenticated
  with check (auth.uid() = user_id or public.is_admin());

-- 6) companies & jobs admin write policies use DB role instead of email pattern
drop policy if exists "companies_admin_write" on public.companies;
create policy "companies_admin_write" on public.companies
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "jobs_admin_write" on public.jobs;
create policy "jobs_admin_write" on public.jobs
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7) Revoke direct anon read on private tables (public resumes use /api/resume/public)
revoke select on public.profiles from anon;
revoke select on public.portfolios from anon;
revoke select on public.analysis_results from anon;

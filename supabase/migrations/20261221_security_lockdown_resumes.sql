-- Lock down raw public.resumes SELECT access for anonymous clients.
-- Public QR resumes MUST be served through /api/resume/public, which strips
-- private documents and unconsented attachments before returning JSON.

do $$
begin
  if exists (
    select 1
    from pg_tables
    where schemaname = 'public'
      and tablename = 'resumes'
  ) then
    drop policy if exists "resumes_public_read" on public.resumes;
    revoke select on table public.resumes from anon;
  end if;
end $$;

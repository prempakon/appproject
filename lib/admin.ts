// Server-only admin allowlist.
//
// ADMIN_EMAILS is a comma-separated list of admin emails read from the
// server environment. It must NEVER be exposed via NEXT_PUBLIC_ and this
// module must never be imported by client components.
//
// Fail-closed by design: an empty or missing ADMIN_EMAILS blocks 100% of
// users until admins are explicitly assigned.
export function getAdminEmails(): string[] {
  if (!process.env.ADMIN_EMAILS) return [];
  return process.env.ADMIN_EMAILS
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}

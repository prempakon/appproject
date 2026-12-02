import type { ReactNode } from 'react';
import { getAdminEmails } from '../../lib/admin';
import AdminGate from './AdminGate';

// Admin Lock layer 1 (server): parse ADMIN_EMAILS on the server and hand the
// allowlist to the client gate. Empty env → empty list → gate fails closed.
// NOTE: app auth sessions live in localStorage (supabase-js), not cookies, so
// the actual session check must run client-side in AdminGate.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGate allowedEmails={getAdminEmails()}>{children}</AdminGate>;
}

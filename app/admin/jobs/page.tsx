import { redirect } from 'next/navigation';

// Admin area is now a single-page user/portfolio management view.
// The jobs/companies admin UI was retired — /admin/jobs redirects to /admin.
export default function AdminJobsPage() {
  redirect('/admin');
}

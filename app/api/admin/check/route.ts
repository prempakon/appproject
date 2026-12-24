import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { isAdminEmail } from '../../../../lib/admin';

/**
 * Checks whether the currently authenticated Supabase user is in ADMIN_EMAILS.
 * Never accepts a client-supplied email (prevents admin email enumeration).
 */
export async function POST() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ isAdmin: false, error: 'Server auth not configured' }, { status: 500 });
    }

    const cookieStore = await cookies();
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Read-only route handler.
        },
      },
    });

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user?.email) {
      return NextResponse.json({ isAdmin: false, error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json({ isAdmin: isAdminEmail(data.user.email) });
  } catch {
    return NextResponse.json({ isAdmin: false, error: 'Auth check failed' }, { status: 500 });
  }
}

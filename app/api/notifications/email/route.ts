import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getAdminEmails, isAdminEmail } from '../../../../lib/admin';

type NotificationEvent =
  | 'revision'
  | 'request_letter'
  | 'referral_letter'
  | 'supervision'
  | 'unlock_request'
  | 'application_submitted';

interface EmailPayload {
  toEmail?: string;
  eventType?: NotificationEvent;
  title?: string;
  message?: string;
}

const STAFF_EVENTS = new Set<string>([
  'revision',
  'request_letter',
  'referral_letter',
  'supervision',
]);

const STUDENT_TO_STAFF_EVENTS = new Set<string>([
  'unlock_request',
  'application_submitted',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function stripHeaderBreaks(input: string): string {
  return input.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Layer 2 Notification API: sends transactional email via Resend for critical events.
 * Requires authenticated Supabase session, enforces server-side role/recipient checks,
 * and escapes all interpolated HTML fields. Gracefully skips if RESEND_API_KEY is unset.
 */
export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: 'Server auth not configured', code: 'CONFIG_ERROR' },
        { status: 500 },
      );
    }

    const cookieStore = await cookies();
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    });

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return NextResponse.json(
        { error: 'Unauthorized', code: 'UNAUTHORIZED' },
        { status: 401 },
      );
    }

    const body = (await request.json()) as EmailPayload;
    const toEmail = (body.toEmail ?? '').trim().toLowerCase();
    const eventType = body.eventType ?? '';
    const isStaffEvent = STAFF_EVENTS.has(eventType);
    const isStudentToStaffEvent = STUDENT_TO_STAFF_EVENTS.has(eventType);

    if (!EMAIL_RE.test(toEmail) || (!isStaffEvent && !isStudentToStaffEvent)) {
      return NextResponse.json(
        { error: 'Invalid email notification payload', code: 'INVALID_PAYLOAD' },
        { status: 400 },
      );
    }

    let callerRole: 'student' | 'advisor' | 'admin' = 'student';
    if (isAdminEmail(data.user.email)) {
      callerRole = 'admin';
    } else {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();
      if (prof?.role === 'admin' || prof?.role === 'advisor') {
        callerRole = prof.role;
      }
    }

    if (isStaffEvent && callerRole !== 'admin' && callerRole !== 'advisor') {
      return NextResponse.json(
        { error: 'Forbidden: staff role required', code: 'FORBIDDEN_ROLE' },
        { status: 403 },
      );
    }

    if (isStudentToStaffEvent) {
      const allowedStaffEmails = new Set<string>([
        'etc.sci.lru@gmail.com',
        ...getAdminEmails(),
        ...(process.env.FACULTY_STAFF_EMAIL
          ? [process.env.FACULTY_STAFF_EMAIL.trim().toLowerCase()]
          : []),
      ]);
      if (!allowedStaffEmails.has(toEmail)) {
        return NextResponse.json(
          { error: 'Forbidden recipient for this event', code: 'FORBIDDEN_RECIPIENT' },
          { status: 403 },
        );
      }
    }

    const rawTitle = stripHeaderBreaks((body.title ?? '').slice(0, 200));
    const rawMessage = (body.message ?? '').trim().slice(0, 2000);

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ sent: false, skipped: 'RESEND_API_KEY not configured' });
    }

    const from = process.env.NOTIFICATION_FROM_EMAIL || 'LRU Intern <onboarding@resend.dev>';
    const subject = `[LRU Intern] ${rawTitle || 'แจ้งเตือนสถานะฝึกงาน'}`;
    const safeTitle = escapeHtml(rawTitle || 'แจ้งเตือนจากระบบ LRU Intern');
    const safeMessage = escapeHtml(rawMessage).replace(/\n/g, '<br/>');
    const html = `<div style="font-family:sans-serif;line-height:1.6;color:#0f172a">
      <h2 style="margin:0 0 8px">${safeTitle}</h2>
      <p>${safeMessage}</p>
      <p style="font-size:12px;color:#64748b;margin-top:20px">คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย</p>
    </div>`;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [toEmail], subject, html }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { sent: false, error: 'Email provider returned error', code: 'PROVIDER_ERROR' },
        { status: 502 },
      );
    }
    return NextResponse.json({ sent: true });
  } catch {
    return NextResponse.json(
      { error: 'Notification email failed', code: 'INTERNAL_ERROR' },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { isAdminEmail } from '../../../../lib/admin';

// Client-callable admin check: login/callback flows ask "is this email in
// ADMIN_EMAILS?" to decide post-login routing. This is UX routing only —
// real enforcement stays in AdminGate + requireAdminSession + RLS.
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: unknown };
    const email = typeof body.email === 'string' ? body.email : '';
    return NextResponse.json({ isAdmin: isAdminEmail(email) });
  } catch {
    return NextResponse.json({ isAdmin: false });
  }
}

// Supabase v2 persistence layer for formal internship applications, document uploads,
// cross-device notifications, editable preparation calendar, and admin-managed track lock.
// Falls back cleanly to localStorage helpers when unauthenticated or migration is pending.

import { supabase } from './supabaseClient';
import type { PrepCalendarEvent } from './internshipMatching';
import { saveDocumentApplications, savePrepCalendar, setTrackLockForEmail, type AppNotification, type ApplicationAttachments, type DocumentAppStatus, type DocumentApplication, type SelfFoundOrgDetails } from './internshipWorkflow';

export type DocUploadKind = 'idcard' | 'transcript' | 'resume' | 'acceptance' | 'postdoc';

function safeStorageName(name: string): string {
  const dot = name.lastIndexOf('.');
  const base =
    (dot > 0 ? name.slice(0, dot) : name)
      .normalize('NFKD')
      .replace(/[^\w\-.]+/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 64) || 'document';
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.pdf' : '.pdf';
  return `${base}${ext}`;
}

export async function uploadApplicationDocument(
  userId: string | null | undefined,
  file: File,
  kind: DocUploadKind,
): Promise<{ name: string; url: string | null }> {
  if (!userId) return { name: file.name, url: null };
  try {
    const path = `applications/${userId}/${kind}-${Date.now()}-${safeStorageName(file.name)}`;
    const { error } = await supabase.storage.from('portfolios').upload(path, file, { upsert: true });
    if (error) return { name: file.name, url: null };
    const { data } = supabase.storage.from('portfolios').getPublicUrl(path);
    return { name: file.name, url: data.publicUrl };
  } catch {
    return { name: file.name, url: null };
  }
}

interface DbDocAppRow {
  id: string; user_id: string; round_number: number; organization_id: string | null; organization_name: string;
  is_self_found: boolean; self_found_details: SelfFoundOrgDetails | null; major: string; track: string;
  status: DocumentAppStatus; revision_note: string | null; rejection_reason: string | null;
  attachments: ApplicationAttachments | null; request_letter_url: string | null; faculty_mailed: boolean;
  acceptance_proof_url: string | null; referral_letter_url: string | null; mentor_name: string | null;
  mentor_position: string | null; mentor_phone: string | null; mentor_email: string | null; mentor_line: string | null;
  during_log_note: string | null; post_doc_url: string | null; supervision_note: string | null;
  created_at: string; updated_at: string;
}

function mapRowToDocApp(
  row: DbDocAppRow,
  profileMap: Map<string, { name: string; email: string }>,
): DocumentApplication {
  const owner = profileMap.get(row.user_id);
  const att = row.attachments ?? { certifiedConfirmed: false };
  return {
    id: row.id,
    userId: row.user_id,
    studentEmail: owner?.email ?? '',
    studentName: owner?.name ?? owner?.email ?? 'นักศึกษา',
    roundNumber: row.round_number,
    organizationId: row.organization_id ?? undefined,
    organizationName: row.organization_name,
    isSelfFound: row.is_self_found,
    selfFoundDetails: row.self_found_details ?? undefined,
    major: row.major,
    track: row.track,
    status: row.status,
    revisionNote: row.revision_note ?? undefined,
    rejectionReason: row.rejection_reason ?? undefined,
    attachments: att,
    requestLetterLabel: row.request_letter_url ?? undefined,
    facultyMailed: row.faculty_mailed,
    acceptanceProofLabel: row.acceptance_proof_url ? 'ไฟล์ใบตอบรับจากสถานประกอบการ' : undefined,
    acceptanceProofUrl: row.acceptance_proof_url ?? undefined,
    referralLetterLabel: row.referral_letter_url ?? undefined,
    mentor:
      row.mentor_name || row.mentor_phone || row.mentor_email
        ? {
            name: row.mentor_name ?? '',
            position: row.mentor_position ?? '',
            phone: row.mentor_phone ?? '',
            email: row.mentor_email ?? '',
            lineId: row.mentor_line ?? undefined,
          }
        : undefined,
    duringLogNote: row.during_log_note ?? undefined,
    postDocLabel: row.post_doc_url ? 'เอกสารหลังฝึกเสร็จ' : undefined,
    postDocUrl: row.post_doc_url ?? undefined,
    supervisionNote: row.supervision_note ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchDocumentApplicationsFromDb(): Promise<DocumentApplication[] | null> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return null;
    const { data, error } = await supabase
      .from('internship_document_applications')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error || !Array.isArray(data)) return null;
    const rows = data as DbDocAppRow[];
    const userIds = Array.from(new Set(rows.map((r) => r.user_id).filter(Boolean)));
    const profileMap = new Map<string, { name: string; email: string }>();
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id,name,email')
        .in('id', userIds);
      if (Array.isArray(profs)) {
        for (const p of profs as { id: string; name: string | null; email: string | null }[]) {
          profileMap.set(p.id, { name: p.name ?? '', email: (p.email ?? '').toLowerCase() });
        }
      }
    }
    const mapped = rows.map((r) => mapRowToDocApp(r, profileMap));
    saveDocumentApplications(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export async function upsertDocumentApplicationToDb(
  app: DocumentApplication,
  fallbackUserId?: string | null,
): Promise<boolean> {
  try {
    let targetUserId = app.userId ?? fallbackUserId ?? null;
    if (!targetUserId) {
      const { data: sessionData } = await supabase.auth.getSession();
      targetUserId = sessionData.session?.user?.id ?? null;
    }
    if (!targetUserId) return false;
    const { error } = await supabase.from('internship_document_applications').upsert(
      {
        user_id: targetUserId, round_number: app.roundNumber, organization_id: app.organizationId ?? null,
        organization_name: app.organizationName, is_self_found: app.isSelfFound, self_found_details: app.selfFoundDetails ?? null,
        major: app.major, track: app.track, status: app.status, revision_note: app.revisionNote ?? null,
        rejection_reason: app.rejectionReason ?? null, attachments: app.attachments,
        request_letter_url: app.requestLetterLabel ?? null, faculty_mailed: Boolean(app.facultyMailed),
        acceptance_proof_url: app.acceptanceProofUrl ?? app.acceptanceProofLabel ?? null,
        referral_letter_url: app.referralLetterLabel ?? null, mentor_name: app.mentor?.name ?? null,
        mentor_position: app.mentor?.position ?? null, mentor_phone: app.mentor?.phone ?? null,
        mentor_email: app.mentor?.email ?? null, mentor_line: app.mentor?.lineId ?? null,
        during_log_note: app.duringLogNote ?? null, post_doc_url: app.postDocUrl ?? app.postDocLabel ?? null,
        supervision_note: app.supervisionNote ?? null, updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,round_number' },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchNotificationsFromDb(
  role: 'student' | 'advisor' | 'admin',
  email: string,
): Promise<AppNotification[] | null> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (!uid) return null;
    const { data, error } = await supabase
      .from('notifications')
      .select('id,title,message,link,is_read,created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error || !Array.isArray(data)) return null;
    return (data as { id: string; title: string; message: string; link: string; is_read: boolean; created_at: string }[]).map((n) => ({
      id: n.id,
      targetRole: role,
      targetEmail: email.toLowerCase(),
      title: n.title,
      message: n.message,
      link: n.link,
      isRead: n.is_read,
      createdAt: n.created_at,
    }));
  } catch {
    return null;
  }
}

export async function insertNotificationToDb(input: {
  targetRole: 'student' | 'advisor' | 'admin' | 'all';
  targetEmail?: string;
  title: string;
  message: string;
  link: string;
}): Promise<void> {
  try {
    const userIds: string[] = [];
    if (input.targetEmail) {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .ilike('email', input.targetEmail.trim());
      if (Array.isArray(data)) {
        for (const r of data as { id: string }[]) userIds.push(r.id);
      }
    } else if (input.targetRole === 'advisor' || input.targetRole === 'admin') {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('role', input.targetRole)
        .limit(20);
      if (Array.isArray(data)) {
        for (const r of data as { id: string }[]) userIds.push(r.id);
      }
    }
    if (userIds.length === 0) return;
    await supabase.from('notifications').insert(
      userIds.map((uid) => ({
        user_id: uid,
        title: input.title,
        message: input.message,
        link: input.link,
      })),
    );
  } catch {
    // Best effort only — In-App local bell already displays notification.
  }
}

export async function markNotificationReadInDb(id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  try {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  } catch {
    // Ignore errors.
  }
}

export async function markAllNotificationsReadInDb(): Promise<void> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (!uid) return;
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).eq('is_read', false);
  } catch {
    // Ignore errors.
  }
}

export async function fetchPrepCalendarFromDb(): Promise<PrepCalendarEvent[] | null> {
  try {
    const { data, error } = await supabase
      .from('preparation_calendar_events')
      .select('*')
      .order('order_no', { ascending: true });
    if (error || !Array.isArray(data) || data.length === 0) return null;
    const mapped = (data as { id: string; order_no: number; date_label: string; title: string; hours: number; target_group: string; responsible: string }[]).map((r) => ({
      id: r.id,
      orderNo: r.order_no,
      dateLabel: r.date_label,
      title: r.title,
      hours: r.hours,
      targetGroup: r.target_group,
      responsible: r.responsible,
    }));
    savePrepCalendar(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export async function savePrepCalendarToDb(events: PrepCalendarEvent[]): Promise<boolean> {
  try {
    await supabase.from('preparation_calendar_events').delete().gte('order_no', 0);
    const { error } = await supabase.from('preparation_calendar_events').insert(
      events.map((ev, idx) => ({
        order_no: idx + 1,
        date_label: ev.dateLabel,
        title: ev.title,
        hours: Number(ev.hours) || 0,
        target_group: ev.targetGroup,
        responsible: ev.responsible,
      })),
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchTrackLockMapFromDb(): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {};
  try {
    const [{ data: prefs }, { data: profs }] = await Promise.all([
      supabase.from('student_internship_preferences').select('user_id,track_locked'),
      supabase.from('profiles').select('id,email'),
    ]);
    if (!Array.isArray(prefs) || !Array.isArray(profs)) return result;
    const emailById = new Map<string, string>();
    for (const p of profs as { id: string; email: string | null }[]) {
      if (p.email) emailById.set(p.id, p.email.toLowerCase());
    }
    for (const row of prefs as { user_id: string; track_locked?: boolean }[]) {
      const em = emailById.get(row.user_id);
      if (em) {
        result[em] = Boolean(row.track_locked);
        setTrackLockForEmail(em, Boolean(row.track_locked));
      }
    }
  } catch {
    // Return empty fallback.
  }
  return result;
}

export async function fetchMyTrackLockFromDb(userId: string): Promise<boolean | null> {
  try {
    const { data, error } = await supabase
      .from('student_internship_preferences')
      .select('track_locked')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return Boolean((data as { track_locked?: boolean }).track_locked);
  } catch {
    return null;
  }
}

export async function setTrackLockInDb(
  userId: string,
  locked: boolean,
  fallback?: { major?: string; track?: string },
): Promise<boolean> {
  try {
    const patch = {
      track_locked: locked,
      track_locked_at: locked ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    const { data: existing } = await supabase
      .from('student_internship_preferences')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle();
    if (existing) {
      const { error } = await supabase
        .from('student_internship_preferences')
        .update(patch)
        .eq('user_id', userId);
      return !error;
    }
    const { error } = await supabase.from('student_internship_preferences').insert({
      user_id: userId,
      major: fallback?.major || 'วิทยาการคอมพิวเตอร์',
      track: fallback?.track || 'ฝึกประสบการณ์วิชาชีพ (2–4 เดือน)',
      ...patch,
    });
    return !error;
  } catch {
    return false;
  }
}

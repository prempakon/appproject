// Formal Internship Document Workflow, Multi-Round Re-Apply, Self-Found Orgs,
// Private Mentor Contacts (PDPA), 2-Layer Notifications & Preparation Calendar.

import { DEFAULT_PREP_CALENDAR } from './internshipSeeds';
import type { InternshipPlace, PrepCalendarEvent } from './internshipMatching';

export type DocumentAppStatus =
  | 'submitted'
  | 'needs_revision'
  | 'dept_approved'
  | 'request_letter_ready'
  | 'acceptance_uploaded'
  | 'referral_ready'
  | 'rejected_by_company'
  | 'in_progress'
  | 'completed';

export interface SelfFoundOrgDetails {
  department: string;
  address: string;
  province: string;
  positionTitle: string;
  workMode: string;
  contactName: string;
  contactPosition: string;
  contactPhone: string;
  contactEmail: string;
}

export interface ApplicationAttachments {
  idCardName?: string;
  idCardUrl?: string;
  transcriptName?: string;
  transcriptUrl?: string;
  resumeName?: string;
  resumeUrl?: string;
  certifiedConfirmed: boolean;
}

export interface MentorContactInfo {
  name: string;
  position: string;
  phone: string;
  email: string;
  lineId?: string;
}

export interface DocumentApplication {
  id: string;
  userId?: string;
  studentEmail: string;
  studentName: string;
  roundNumber: number;
  organizationId?: string;
  organizationName: string;
  isSelfFound: boolean;
  selfFoundDetails?: SelfFoundOrgDetails;
  promotedToTier1?: boolean;
  major: string;
  track: string;
  status: DocumentAppStatus;
  revisionNote?: string;
  rejectionReason?: string;
  attachments: ApplicationAttachments;
  requestLetterLabel?: string;
  facultyMailed?: boolean;
  acceptanceProofLabel?: string;
  acceptanceProofUrl?: string;
  referralLetterLabel?: string;
  mentor?: MentorContactInfo;
  duringLogNote?: string;
  postDocLabel?: string;
  postDocUrl?: string;
  supervisionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  targetRole: 'student' | 'advisor' | 'admin' | 'all';
  targetEmail?: string;
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

const APPS_KEY = 'lru_intern_doc_apps_v2';
const NOTIFS_KEY = 'lru_intern_notifications_v2';
const CALENDAR_KEY = 'lru_intern_prep_calendar_v2';
const LOCKED_TRACKS_KEY = 'lru_intern_locked_tracks_v2';

export const WORKFLOW_CHANGE_EVENT = 'lru-intern-workflow-change';
export const NOTIFICATION_CHANGE_EVENT = 'lru-intern-notification-change';

export const DOC_STATUS_META: Record<
  DocumentAppStatus,
  { label: string; tone: 'cobalt' | 'amber' | 'verified' | 'danger' | 'neutral' }
> = {
  submitted: { label: 'รอสาขาตรวจสอบ', tone: 'cobalt' },
  needs_revision: { label: 'ถูกตีกลับให้แก้ไขเอกสาร', tone: 'danger' },
  dept_approved: { label: 'สาขาอนุมัติแล้ว · รอศูนย์ฝึกฯ ออกหนังสือ', tone: 'amber' },
  request_letter_ready: { label: 'หนังสือขอฝึกพร้อมดาวน์โหลด', tone: 'verified' },
  acceptance_uploaded: { label: 'แนบใบตอบรับแล้ว · รอหนังสือส่งตัว', tone: 'amber' },
  referral_ready: { label: 'หนังสือส่งตัวพร้อมดาวน์โหลด', tone: 'verified' },
  rejected_by_company: { label: 'สถานประกอบการปฏิเสธ (ปิดรอบนี้แล้ว)', tone: 'danger' },
  in_progress: { label: 'กำลังออกฝึกงาน', tone: 'cobalt' },
  completed: { label: 'ฝึกงานเสร็จสิ้น', tone: 'verified' },
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown, eventName?: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (eventName) window.dispatchEvent(new Event(eventName));
  } catch {
    // Ignore storage errors.
  }
}

export function loadDocumentApplications(): DocumentApplication[] {
  return readJson<DocumentApplication[]>(APPS_KEY, []);
}

export function saveDocumentApplications(list: DocumentApplication[]): void {
  writeJson(APPS_KEY, list, WORKFLOW_CHANGE_EVENT);
}

export function loadNotifications(): AppNotification[] {
  return readJson<AppNotification[]>(NOTIFS_KEY, []);
}

export function pushNotification(
  input: Omit<AppNotification, 'id' | 'isRead' | 'createdAt'>,
  emailEvent?: {
    toEmail: string;
    eventType: 'revision' | 'request_letter' | 'referral_letter' | 'supervision' | 'unlock_request' | 'application_submitted';
  },
): void {
  const next: AppNotification = {
    ...input,
    id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  const list = [next, ...loadNotifications()].slice(0, 60);
  writeJson(NOTIFS_KEY, list, NOTIFICATION_CHANGE_EVENT);

  // Layer 2: Fire-and-forget critical Email notification (never blocks UI)
  if (emailEvent?.toEmail && typeof window !== 'undefined') {
    void fetch('/api/notifications/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toEmail: emailEvent.toEmail,
        eventType: emailEvent.eventType,
        title: input.title,
        message: input.message,
      }),
    }).catch(() => null);
  }
}

export function markNotificationRead(id: string): void {
  const next = loadNotifications().map((n) => (n.id === id ? { ...n, isRead: true } : n));
  writeJson(NOTIFS_KEY, next, NOTIFICATION_CHANGE_EVENT);
}

export function markAllNotificationsRead(role: 'student' | 'advisor' | 'admin', email?: string): void {
  const clean = (email ?? '').toLowerCase();
  const next = loadNotifications().map((n) => {
    const matches =
      n.targetRole === 'all' ||
      (n.targetRole === role && (!n.targetEmail || n.targetEmail.toLowerCase() === clean));
    return matches ? { ...n, isRead: true } : n;
  });
  writeJson(NOTIFS_KEY, next, NOTIFICATION_CHANGE_EVENT);
}

export function filterNotificationsForUser(
  list: AppNotification[],
  role: 'student' | 'advisor' | 'admin',
  email?: string,
): AppNotification[] {
  const clean = (email ?? '').toLowerCase();
  return list.filter(
    (n) =>
      n.targetRole === 'all' ||
      (n.targetRole === role && (!n.targetEmail || n.targetEmail.toLowerCase() === clean)),
  );
}

/** Track Lock Map keyed by lowercase email — allows Admin Unlock override */
export function isTrackLockedForEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  const map = readJson<Record<string, boolean>>(LOCKED_TRACKS_KEY, {});
  return map[clean] === true;
}

export function setTrackLockForEmail(email: string, locked: boolean): void {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  const map = readJson<Record<string, boolean>>(LOCKED_TRACKS_KEY, {});
  map[clean] = locked;
  writeJson(LOCKED_TRACKS_KEY, map, WORKFLOW_CHANGE_EVENT);
}

/** Preparation Calendar (Admin editable, defaults to real 13 activities / 44 hrs) */
export function loadPrepCalendar(): PrepCalendarEvent[] {
  const stored = readJson<PrepCalendarEvent[]>(CALENDAR_KEY, []);
  return stored.length > 0 ? stored : DEFAULT_PREP_CALENDAR;
}

export function savePrepCalendar(events: PrepCalendarEvent[]): void {
  writeJson(CALENDAR_KEY, events, WORKFLOW_CHANGE_EVENT);
}

/** Builds a Tier 1 InternshipPlace from a self-found organization (PDPA-scrubbed) */
export function buildTier1FromSelfFound(app: DocumentApplication): InternshipPlace {
  const d = app.selfFoundDetails;
  return {
    id: `self-t1-${Date.now()}`,
    tier: 1,
    mono: app.organizationName.slice(0, 2).toUpperCase(),
    avatarBg: '#EFF6FF',
    avatarFg: '#0055FF',
    name: app.organizationName,
    role: d?.positionTitle || 'นักศึกษาฝึกงาน',
    department: d?.department || undefined,
    address: d?.address || undefined,
    province: d?.province || 'เลย',
    mode: d?.workMode || 'Onsite',
    allowance: 'สอบถามหน่วยงาน',
    majors: [app.major],
    skills: [],
    seniorCount: 1,
    latestYear: 2569,
    description: `สถานประกอบการที่นักศึกษาเสนอและผ่านการตรวจสอบจากคณะฯ (${d?.positionTitle || app.major})`,
    contactName: d?.contactName || undefined,
    contactPosition: d?.contactPosition || undefined,
    contactPhone: d?.contactPhone || undefined,
    contactEmail: d?.contactEmail || undefined,
  };
}

/** Generates a printable official HTML letter for Download (Request Letter or Referral Letter) */
export function downloadOfficialLetterHtml(
  app: DocumentApplication,
  kind: 'request' | 'referral',
): void {
  const title =
    kind === 'request'
      ? 'หนังสือขอความอนุเคราะห์รับนักศึกษาเข้าฝึกประสบการณ์วิชาชีพ / สหกิจศึกษา'
      : 'หนังสือส่งตัวนักศึกษาเข้าฝึกประสบการณ์วิชาชีพ / สหกิจศึกษา';
  const docCode = kind === 'request' ? `อว 0623.04/ขอฝึก-${app.roundNumber}` : `อว 0623.04/ส่งตัว-${app.roundNumber}`;
  const d = app.selfFoundDetails;
  const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"/><title>${title}</title>
<style>body{font-family:'TH SarabunPSK','Leelawadee UI',sans-serif;max-width:210mm;margin:20mm auto;color:#111;line-height:1.7;font-size:16pt}
.head{text-align:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:18px}
.meta{display:flex;justify-content:space-between;margin-bottom:12px}
.box{border:1px solid #444;padding:12px 16px;margin:14px 0;border-radius:6px}</style></head><body>
<div class="head"><strong>คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย</strong><br/>${title}</div>
<div class="meta"><span>ที่ ${docCode}</span><span>วันที่ออกเอกสาร: ${new Date().toLocaleDateString('th-TH')}</span></div>
<p><strong>เรื่อง</strong> ${title} (คำขอรอบที่ ${app.roundNumber})</p>
<p><strong>เรียน</strong> ${d?.contactPosition || 'ผู้จัดการ / หัวหน้าหน่วยงาน'} ${app.organizationName}</p>
<p>ด้วยคณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย มีความประสงค์ขอส่งนักศึกษาหลักสูตร <strong>${app.major}</strong> ประเภท <strong>${app.track}</strong> เข้าฝึกปฏิบัติงาน ณ หน่วยงานของท่าน ดังรายละเอียดต่อไปนี้:</p>
<div class="box">
  <div><strong>ชื่อ-นามสกุลนักศึกษา:</strong> ${app.studentName} (${app.studentEmail})</div>
  <div><strong>สถานประกอบการ:</strong> ${app.organizationName}${d?.department ? ` (${d.department})` : ''}</div>
  <div><strong>ตำแหน่งงาน:</strong> ${d?.positionTitle || 'ตามสาขาวิชา'} · จังหวัด: ${d?.province || '-'}</div>
  <div><strong>เอกสารแนบประกอบ:</strong> ${[app.attachments.idCardName, app.attachments.transcriptName, app.attachments.resumeName].filter(Boolean).join(', ') || 'ชุดใบสมัครและเรซูเม่ A4'}</div>
</div>
<p>จึงเรียนมาเพื่อโปรดพิจารณาอนุเคราะห์ และขอขอบพระคุณมา ณ โอกาสนี้</p>
<p style="margin-top:32px;text-align:right">ลงชื่อ ....................................................<br/>(เจ้าหน้าที่ศูนย์ฝึกประสบการณ์วิชาชีพและสหกิจศึกษา)<br/>คณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย</p>
</body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${kind === 'request' ? 'request-letter' : 'referral-letter'}-round${app.roundNumber}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Exports formal applications in the real 2/2569 faculty summary table format (etc.sci.lru@gmail.com) */
export function exportFacultySummaryCsv(apps: DocumentApplication[]): void {
  const esc = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const headers = [
    'ลำดับ',
    'สถานที่ฝึก',
    'ตำแหน่งงาน',
    'ผู้รับเอกสาร / ติดต่อ',
    'รายชื่อนักศึกษา',
    'สาขาวิชา',
    'ประเภทการฝึก',
    'รอบที่',
    'สถานะ',
    'พี่เลี้ยง (PDPA ภายใน)',
  ];
  const lines = [
    headers.map(esc).join(','),
    ...apps.map((a, idx) => {
      const d = a.selfFoundDetails;
      const placeCol = [a.organizationName, d?.department, d?.address].filter(Boolean).join(' / ');
      const contactCol = [d?.contactName, d?.contactPosition, d?.contactPhone, d?.contactEmail].filter(Boolean).join(' / ') || '-';
      const mentorCol = a.mentor?.name ? `${a.mentor.name} (${a.mentor.phone || a.mentor.email || '-'})` : '-';
      return [
        String(idx + 1),
        placeCol,
        d?.positionTitle || '-',
        contactCol,
        a.studentName,
        a.major,
        a.track,
        String(a.roundNumber),
        DOC_STATUS_META[a.status].label,
        mentorCol,
      ]
        .map(esc)
        .join(',');
    }),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lru-scitech-placement-summary-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export const LOCK_MODAL_SESSION_KEY = 'lru_intern_lock_modal_seen_v1';

export function readSeenLockModalKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(LOCK_MODAL_SESSION_KEY);
  } catch {
    return null;
  }
}

export function markLockModalSeen(appKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(LOCK_MODAL_SESSION_KEY, appKey);
  } catch {
    // Ignore storage errors.
  }
}

export function clearLockModalSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(LOCK_MODAL_SESSION_KEY);
  } catch {
    // Ignore storage errors.
  }
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ResumePreview from '../components/ResumePreview';
import {
  emptyResume,
  formatCertificate,
  loadMySavedResume,
  loadResumeDraft,
  makeResumeSlug,
  newId,
  normalizeResume,
  RESUME_ACCENT_OPTIONS,
  RESUME_STORAGE_KEY,
  savePublicResume,
  saveResumeDraft,
  setMyResumeVisibility,
} from '../../lib/resume';
import { DEMO_PROFILES } from '../../lib/demoProfiles';
import type {
  ResumeCertificate,
  ResumeData,
  ResumeDocumentSharing,
  ResumeSupportingDocument,
} from '../../lib/platform.types';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10';

const labelClass = 'mb-1.5 block text-[11px] font-extrabold uppercase tracking-wide text-slate-500';

const SUMMARY_EXAMPLES = [
  'ตัวอย่าง (ครู): "ครูผู้สอนที่มีประสบการณ์จัดการเรียนรู้แบบ Active Learning สำหรับนักเรียนมัธยมศึกษาตอนต้น ถนัดการออกแบบกิจกรรมที่เชื่อมโยงชีวิตจริง และสนใจพัฒนาหลักสูตรดิจิทัล"',
  'ตัวอย่าง (บัญชี/การเงิน): "นักศึกษาสาขาบัญชีที่มีพื้นฐานการทำบัญชีและวิเคราะห์ข้อมูลการเงินผ่าน Excel และ Power BI มุ่งมั่นสู่ตำแหน่งนักวิเคราะห์ทางการเงิน"',
  'ตัวอย่าง (ออกแบบ/สื่อ): "นักออกแบบกราฟิกที่ชำนาญ Adobe Illustrator และการเล่าเรื่องด้วยภาพ ผ่านการสร้างผลงานจริงให้กับร้านค้าและชุมชนในจังหวัด"',
];

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={inputClass}
      />
    </label>
  );
}

function guessDocumentCategory(title: string, fileType: string): string {
  const hay = `${title} ${fileType}`;
  if (/กยศ|student\s*loan|บัตรประชาชน|citizen|passport|ใบขับขี่/i.test(hay)) return 'เอกสารส่วนตัว';
  if (/ทหาร|เกณฑ์|military|exempt/i.test(hay)) return 'ยกเว้นทหาร';
  if (/เกียรติบัตร|ใบรับรอง|certificate|certification|รางวัล|award|อบรม|กิจกรรม|seminar|training|สัมมนา/i.test(hay)) return 'ใบรับรอง';
  if (/ผลงาน|โปรเจกต์|project|portfolio|โครงงาน|ชิ้นงาน/i.test(hay)) return 'ผลงาน';
  return 'เอกสารอื่นๆ';
}

// --- Autofill extraction helpers -------------------------------------------
// analysis_results rows may carry skills as string[] or {name|skill|title}[]
// and nested inside result/analysis/data/breakdown JSON objects.

const asStringList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        for (const key of ['name', 'skill', 'title', 'label'] as const) {
          const v = rec[key];
          if (typeof v === 'string' && v.trim()) return v;
        }
      }
      return '';
    })
    .map((s) => s.trim())
    .filter(Boolean);
};

const NESTED_ANALYSIS_KEYS = ['result', 'analysis', 'data', 'breakdown', 'payload'] as const;

function extractAnalysisSkills(row: unknown): string[] {
  if (!row || typeof row !== 'object') return [];
  const raw = row as Record<string, unknown>;
  const direct = [...asStringList(raw.skills), ...asStringList(raw.detected_skills)];
  const nested = NESTED_ANALYSIS_KEYS.flatMap((key) => {
    const container = raw[key];
    if (!container || typeof container !== 'object') return [];
    const rec = container as Record<string, unknown>;
    return [...asStringList(rec.skills), ...asStringList(rec.detected_skills)];
  });
  return [...direct, ...nested];
}

function extractAnalysisRole(row: unknown): string {
  if (!row || typeof row !== 'object') return '';
  const raw = row as Record<string, unknown>;
  const direct = [raw.recommended_role, raw.career_en, raw.career, raw.role, raw.title];
  const nested = NESTED_ANALYSIS_KEYS.flatMap((key) => {
    const container = raw[key];
    if (!container || typeof container !== 'object') return [];
    const rec = container as Record<string, unknown>;
    return [rec.recommended_role, rec.career_en, rec.career, rec.role, rec.title];
  });
  for (const candidate of [...direct, ...nested]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return '';
}

const PRIVATE_PORTFOLIO_RE = /กยศ|student\s*loan|บัตรประชาชน|citizen\s*id|\bid\s*card\b|passport|หนังสือเดินทาง/i;

// Every scalar value shipped in any Demo preset — used to detect placeholder
// content so autofill can replace it with the user's real data.
const DEMO_FIELD_VALUES = new Set<string>();
for (const demo of DEMO_PROFILES) {
  const r = demo.resume;
  for (const value of [r.fullName, r.headline, r.email, r.phone, r.location, r.website, r.github, r.summary]) {
    const n = value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (n) DEMO_FIELD_VALUES.add(n);
  }
}

const JUNK_TEXT_RE = /^(test|tests|asdf+|demo+|xxx+|test test|demo demo|ลอง|log|aaa+)$/i;
const normFieldText = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

/** True when a form value is empty, demo preset data, or keyboard-mash junk —
 *  i.e. safe to replace with real imported data. */
function isPlaceholderText(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const n = normFieldText(trimmed);
  if (n.length <= 4) return true;
  if (JUNK_TEXT_RE.test(n)) return true;
  if (/example\.com/i.test(trimmed)) return true;
  if (DEMO_FIELD_VALUES.has(n)) return true;
  return false;
}

type Message = { type: 'success' | 'warning' | 'info'; text: string } | null;

// Append owner-controlled query params (?showAi= / &theme=) to any share URL —
// works for /resume/view?..., /resume/view?d=..., and bare /resume/{id} paths.
function appendShareParams(url: string, showAi: boolean, accent?: string): string {
  const params = new URLSearchParams();
  params.set('showAi', showAi ? '1' : '0');
  if (accent) params.set('theme', accent);
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${params.toString()}`;
}

// --- PDF export helpers -----------------------------------------------------
// html2canvas cannot parse modern CSS Color 4 functions (oklch/lab/lch/color)
// that Tailwind v4 emits — convert them to rgb() on the cloned tree via a
// 1px canvas probe so rendering never throws a color parsing crash.
const HAS_MODERN_COLOR = /(?:oklch|oklab|lab|lch|color)\(/i;
const MODERN_COLOR_FN = /\b(?:oklch|oklab|lab|lch|color)\([^)]*\)/gi;

let colorProbeCanvas: HTMLCanvasElement | null = null;
let colorProbeCtx: CanvasRenderingContext2D | null = null;

function modernColorToRgb(value: string): string {
  if (typeof document === 'undefined') return value;
  if (!colorProbeCanvas) {
    colorProbeCanvas = document.createElement('canvas');
    colorProbeCanvas.width = 1;
    colorProbeCanvas.height = 1;
    colorProbeCtx = colorProbeCanvas.getContext('2d', { willReadFrequently: true });
  }
  const ctx = colorProbeCtx;
  if (!ctx) return value;
  ctx.fillStyle = '#010203';
  ctx.fillStyle = value;
  if (ctx.fillStyle === '#010203') return value; // unsupported → keep original
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const px = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${px[0]}, ${px[1]}, ${px[2]})`;
}

function sanitizeColorValue(value: string): string {
  return value.replace(MODERN_COLOR_FN, (match) => modernColorToRgb(match));
}

const COLOR_PROPS = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'fill',
  'stroke',
  'caret-color',
  'text-decoration-color',
  'column-rule-color',
  'box-shadow',
] as const;

function sanitizeClonedColors(element: HTMLElement, clone: Document): void {
  const originals = Array.from(element.querySelectorAll<HTMLElement>('*'));
  const clones = Array.from(clone.querySelectorAll<HTMLElement>('*'));
  const limit = Math.min(originals.length, clones.length);
  for (let i = 0; i < limit; i++) {
    const computed = getComputedStyle(originals[i]);
    for (const prop of COLOR_PROPS) {
      const value = computed.getPropertyValue(prop);
      if (value && HAS_MODERN_COLOR.test(value)) {
        clones[i].style.setProperty(prop, sanitizeColorValue(value));
      }
    }
  }
}

async function downloadResumePdf(element: HTMLElement, filename: string): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    onclone: (doc) => sanitizeClonedColors(element, doc),
  });
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const imgW = pageW - margin * 2;
  const imgH = (canvas.height * imgW) / canvas.width;

  if (imgH <= pageH - margin * 2) {
    pdf.addImage(imgData, 'PNG', margin, margin, imgW, imgH);
  } else {
    const pxPerMm = canvas.width / imgW;
    const pagePx = Math.floor((pageH - margin * 2) * pxPerMm);
    let done = 0;
    let first = true;
    while (done < canvas.height) {
      const sliceH = Math.min(pagePx, canvas.height - done);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = sliceH;
      slice.getContext('2d')?.drawImage(canvas, 0, done, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      if (!first) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, imgW, (sliceH * imgW) / canvas.width);
      done += sliceH;
      first = false;
    }
  }

  const url = URL.createObjectURL(new Blob([pdf.output('arraybuffer')], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ResumeBuilderPage() {
  const router = useRouter();
  const [resume, setResume] = useState<ResumeData>(emptyResume);
  const [skillsText, setSkillsText] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [autofillBusy, setAutofillBusy] = useState(false);
  const [demoId, setDemoId] = useState('');
  const [showQrOnSheet, setShowQrOnSheet] = useState(true);
  const [showAiOnQr, setShowAiOnQr] = useState(true);
  const [message, setMessage] = useState<Message>(null);
  const [a4QrUrl, setA4QrUrl] = useState<string | null>(null);
  const [demoPreview, setDemoPreview] = useState<{ id: string; data: ResumeData } | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoUrlText, setPhotoUrlText] = useState('');
  const previewRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // รูปโปรไฟล์เก็บแยกใน localStorage (ไม่ใช่คอลัมน์ DB) — แสดงเป็นรูปวงกลม
  // ข้าง QR Code บนตัวอย่าง A4 เท่านั้น
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setPhotoUrl(window.localStorage.getItem('lru_resume_photo_url'));
      } catch {
        // Ignore storage errors.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (photoUrl) {
        window.localStorage.setItem('lru_resume_photo_url', photoUrl);
        // มีรูปแล้ว → ล้าง flag ที่กัน auto-fallback
        window.localStorage.removeItem('lru_resume_photo_removed');
      } else {
        window.localStorage.removeItem('lru_resume_photo_url');
      }
    } catch {
      // Ignore storage errors.
    }
  }, [photoUrl, ready]);

  // ผู้ใช้ลบรูปเอง → จำไว้ใน localStorage ไม่ให้ auto-fallback เติมกลับ
  const markPhotoRemoved = () => {
    try {
      window.localStorage.setItem('lru_resume_photo_removed', '1');
    } catch {
      // Ignore storage errors.
    }
  };

  const handlePhotoFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'warning', text: 'กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // ครอป/ย่อเป็นจัตุรัส 320x320 (cover) — data URL มีขนาดตายตัว
        // ทำให้ html2canvas/PDF และ @media print ไม่บิดหรือเหลี่ยม
        const size = 320;
        const scale = Math.max(size / img.width, size / img.height);
        const sw = size / scale;
        const sh = size / scale;
        const sx = (img.width - sw) / 2;
        const sy = (img.height - sh) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        canvas.getContext('2d')?.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
        const url = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoUrl(url);
        setPhotoUrlText('');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const commitPhotoUrl = () => {
    const value = photoUrlText.trim();
    if (!value) {
      if (photoUrl) markPhotoRemoved();
      setPhotoUrl(null);
      return;
    }
    if (/^(https?:\/\/|data:image\/)/i.test(value)) {
      setPhotoUrl(value);
      setPhotoUrlText('');
    } else {
      setMessage({ type: 'warning', text: 'URL รูปภาพต้องขึ้นต้นด้วย https:// หรือเป็นไฟล์รูปที่อัปโหลด' });
    }
  };

  useEffect(() => {
    // ตรวจสอบการยืนยันตัวตนก่อน - หากไม่มี session จริงให้เด้งล็อกอินทันที
    (async () => {
      try {
        const { getSessionUser } = await import('../../lib/auth');
        const user = await getSessionUser();
        if (!user) {
          router.push('/login?redirect=' + window.location.pathname);
        }
      } catch {
        router.push('/login');
      }
    })();

    let cancelled = false;

    (async () => {
      const draft = loadResumeDraft();
      let base = draft;
      let localProfile: Record<string, unknown> = {};
      try {
        const raw = window.localStorage.getItem('userProfile');
        if (raw) localProfile = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        // Ignore malformed local profile.
      }

      if (!base) {
        base = emptyResume({
          fullName: typeof localProfile.name === 'string' ? localProfile.name : '',
          email: typeof localProfile.email === 'string' ? localProfile.email : '',
          location: typeof localProfile.major === 'string' ? localProfile.major : '',
          headline: typeof localProfile.major === 'string' ? localProfile.major : '',
          summary: typeof localProfile.bio === 'string' && localProfile.bio !== 'ยังไม่ได้กรอก' ? localProfile.bio : '',
          github: typeof localProfile.githubLink === 'string' ? localProfile.githubLink : '',
        });
      }

      try {
        const { getSessionUser } = await import('../../lib/auth');
        const { getMyProfile } = await import('../../lib/profiles');
        const user = await getSessionUser();
        if (user) {
          if (!cancelled) setUserId(user.id);
          const [profile, saved] = await Promise.all([
            getMyProfile(user.id),
            loadMySavedResume(user.id),
          ]);
          if (saved && !cancelled) {
            setSlug(saved.slug);
            setIsPublic(saved.is_public);
          }
          if (profile && !cancelled) {
            base = {
              ...base,
              fullName: base.fullName || profile.name,
              email: base.email || profile.email,
              headline: base.headline || profile.major || '',
              location: base.location || profile.institution || '',
              summary: base.summary || (profile.bio !== 'ยังไม่ได้กรอก' ? profile.bio : ''),
              github: base.github || profile.github_link || '',
            };
          }
          // Auto-fallback: ใช้รูปโปรไฟล์จากบัญชี (profiles.avatar_url หรือ auth
          // metadata) เมื่อยังไม่มีรูปในเครื่องและผู้ใช้ไม่เคยกดลบรูปเอง
          try {
            const storedPhoto = window.localStorage.getItem('lru_resume_photo_url');
            const photoRemoved = window.localStorage.getItem('lru_resume_photo_removed') === '1';
            if (!storedPhoto && !photoRemoved && !cancelled) {
              const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
              const metaPhoto = [meta.avatar_url, meta.picture].find(
                (v): v is string => typeof v === 'string' && /^https?:\/\//i.test(v),
              );
              const fallback =
                (typeof profile?.avatar_url === 'string' && profile.avatar_url) || metaPhoto || '';
              if (fallback) setPhotoUrl(fallback);
            }
          } catch {
            // Ignore storage errors.
          }
        }
      } catch {
        // Continue with local data when Supabase is unavailable.
      }

      if (!cancelled) {
        const clean = normalizeResume(base);
        // ธีม "คลาสสิก (ขาว-ดำ)" แสดงเป็น accent ว่าง — normalizeResume บังคับ
        // 'ocean' เสมอ จึงตัดสินจาก draft ดิบ: ผู้ใช้ใหม่ หรือ draft ที่ไม่ได้
        // เลือกสี (ไม่มีคีย์ accent) → คลาสสิก; draft ที่เลือกสีจริง → คงสีนั้น
        let storedAccent: string | undefined;
        try {
          const rawDraft = window.localStorage.getItem(RESUME_STORAGE_KEY);
          const parsed = rawDraft ? (JSON.parse(rawDraft) as { accent?: unknown }) : null;
          storedAccent = typeof parsed?.accent === 'string' ? parsed.accent : undefined;
        } catch {
          storedAccent = undefined;
        }
        if (!draft || storedAccent == null || storedAccent === 'classic') {
          clean.accent = undefined;
        }
        setResume(clean);
        setSkillsText(clean.skills.join(', '));
        setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready) saveResumeDraft(resume);
  }, [resume, ready]);

  // Auto-compute the A4 sheet QR target on the client only (never during
  // SSR, so the encoded URL can't cause a hydration mismatch). Always a short
  // query-param URL — never an embedded resume payload — so QRCodeCanvas can
  // never hit "Data too long". Demo previews link to ?demo=<id>; everyone else
  // links to ?userId=<id> which /resume/view resolves to their saved resume.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const envOrigin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '');
      const origin = envOrigin || window.location.origin;
      const isDemoPreview = demoPreview !== null && resume === demoPreview.data;
      const base = isDemoPreview
        ? `${origin}/resume/view?demo=${encodeURIComponent(demoPreview.id)}`
        : userId
          ? `${origin}/resume/view?userId=${encodeURIComponent(userId)}`
          : `${origin}/resume/view?demo=teacher`;
      setA4QrUrl(showQrOnSheet ? appendShareParams(base, showAiOnQr, resume.accent ?? 'classic') : null);
    }, 0);
    return () => clearTimeout(timer);
  }, [ready, resume, userId, showQrOnSheet, showAiOnQr, demoPreview]);

  function update<K extends keyof ResumeData>(key: K, value: ResumeData[K]) {
    setResume((prev) => ({ ...prev, [key]: value }));
  }

  const toggleCollapsed = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addExperience = () => {
    const id = newId();
    setResume((prev) => ({
      ...prev,
      experiences: [
        ...prev.experiences,
        { id, role: '', company: '', start: '', end: '', details: '' },
      ],
    }));
  };

  const addEducation = () => {
    const id = newId();
    setResume((prev) => ({
      ...prev,
      education: [...prev.education, { id, degree: '', institution: '', year: '', gpa: '' }],
    }));
  };

  const addProject = () => {
    const id = newId();
    setResume((prev) => ({
      ...prev,
      projects: [...prev.projects, { id, name: '', detail: '', link: '' }],
    }));
  };

  const updateCertificates = (items: ResumeCertificate[]) => {
    setResume((prev) => ({
      ...prev,
      certificateItems: items,
      // Keep the flat string list in sync for previews/analytics/older saves.
      certifications: items.map(formatCertificate).filter(Boolean),
    }));
  };

  const addCertificate = () => {
    updateCertificates([
      ...(resume.certificateItems ?? []),
      { id: newId(), name: '', issuer: '', date: '', documented: false },
    ]);
  };

  const updateSharing = (key: keyof ResumeDocumentSharing, value: boolean) => {
    setResume((prev) => ({
      ...prev,
      documentSharing: {
        certificates: false,
        projects: false,
        militaryExemption: false,
        ...prev.documentSharing,
        [key]: value,
      },
    }));
  };

  const removeDocument = (id: string) => {
    setResume((prev) => ({
      ...prev,
      documents: (prev.documents ?? []).filter((doc) => doc.id !== id),
    }));
  };

  // Autofill: imports the user's REAL profile + latest AI analysis + portfolio
  // items. Unmodified Demo presets are treated as placeholders and replaced;
  // user-typed fields are preserved while skills/projects/certificates merge
  // without duplicates. Private documents (กยศ./บัตรประชาชน/เอกสารอื่นๆ) are
  // never imported.
  const handleAutofill = async () => {
    setAutofillBusy(true);
    setMessage(null);
    try {
      const { getSessionUser } = await import('../../lib/auth');
      const user = await getSessionUser();
      if (!user) {
        setMessage({ type: 'warning', text: 'กรุณาเข้าสู่ระบบก่อนดึงข้อมูลจากพอร์ตและผลวิเคราะห์ AI' });
        return;
      }
      const profiles = await import('../../lib/profiles');
      const [profile, analyses, portfolios] = await Promise.all([
        profiles.getMyProfile(user.id),
        profiles.listMyAnalyses(user.id),
        profiles.listMyPortfolios(user.id),
      ]);
      const latest = analyses[0] ?? null;

      // Demo preset detection — an unedited demo load is placeholder data.
      const isDemoLoaded = demoPreview !== null && resume === demoPreview.data;

      // Real values pulled from profile / auth metadata / latest analysis.
      // Placeholder-looking candidates (demo data, @example.com, junk) are
      // skipped so a polluted profile row can't win over auth metadata.
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      const metaStr = (...keys: string[]) => {
        for (const key of keys) {
          const v = meta[key];
          if (typeof v === 'string' && v.trim() && !isPlaceholderText(v)) return v.trim();
        }
        return '';
      };
      const firstReal = (...candidates: (string | null | undefined)[]) =>
        candidates.find((c): c is string => typeof c === 'string' && c.trim() !== '' && !isPlaceholderText(c)) ?? '';
      const realName = firstReal(
        typeof profile?.name === 'string' ? profile.name : '',
        metaStr('full_name', 'name'),
        user.email ? user.email.split('@')[0] : '',
      );
      // Auth email is the source of truth for the account holder.
      const realEmail = firstReal(user.email, typeof profile?.email === 'string' ? profile.email : '');
      const realPhone = metaStr('phone', 'phone_number');
      const realLocation = firstReal(
        metaStr('location', 'province', 'city'),
        typeof profile?.institution === 'string' ? profile.institution : '',
        typeof profile?.major === 'string' ? profile.major : '',
      );
      const realGithub = firstReal(
        typeof profile?.github_link === 'string' ? profile.github_link : '',
        metaStr('github', 'github_url'),
      );
      const realWebsite = metaStr('website', 'portfolio_url', 'portfolio', 'url');
      const realRole = extractAnalysisRole(latest) || firstReal(typeof profile?.major === 'string' ? profile.major : '');
      const aiSkills = Array.from(new Set(extractAnalysisSkills(latest))).slice(0, 40);
      const bioRaw = profile?.bio;
      const bio = bioRaw && bioRaw !== 'ยังไม่ได้กรอก' && !isPlaceholderText(bioRaw) ? bioRaw : '';

      // Per-field replace rule: incoming real data always wins over empty,
      // demo-preset, @example.com, or keyboard-mash placeholder text; genuine
      // user-typed content is preserved. Placeholders with no real value are
      // cleared rather than left masquerading as the user's own data.
      const pick = (current: string, incoming: string) => {
        if (incoming && isPlaceholderText(current)) return incoming;
        if (isPlaceholderText(current)) return '';
        return current;
      };

      const next: ResumeData = { ...resume };
      next.fullName = pick(resume.fullName, realName);
      next.email = pick(resume.email, realEmail);
      next.phone = pick(resume.phone, realPhone);
      next.location = pick(resume.location, realLocation);
      // Title always tracks the latest AI recommended_role when available.
      next.headline = realRole || pick(resume.headline, '');
      next.website = pick(resume.website, realWebsite);
      next.github = pick(resume.github, realGithub);

      // Summary: regenerate a tailored Thai summary whenever the current one
      // is empty or demo/placeholder text.
      if (isPlaceholderText(resume.summary)) {
        const skillBits = aiSkills.slice(0, 3).join(', ');
        const parts = [
          realRole ? `ผู้สมัครตำแหน่ง ${realRole}` : '',
          skillBits ? `มีทักษะด้าน ${skillBits}` : '',
          typeof profile?.major === 'string' && profile.major.trim() && !isPlaceholderText(profile.major) ? `จบ/กำลังศึกษาสาขา ${profile.major.trim()}` : '',
        ].filter(Boolean);
        next.summary =
          bio ||
          (parts.length
            ? `${parts.join(' ')} มุ่งมั่นพัฒนาตัวเองและสร้างสรรค์ผลงานอย่างต่อเนื่อง`
            : 'นักศึกษามหาวิทยาลัยราชภัฏเลยที่มุ่งมั่นพัฒนาทักษะและสร้างสรรค์ผลงาน');
      }

      // Skills: drop placeholder/junk entries, then merge AI-detected skills
      // without duplicates (keeps genuine user-typed skills).
      const baseSkills = resume.skills.filter((s) => !isPlaceholderText(s));
      next.skills = Array.from(new Set([...aiSkills, ...baseSkills])).slice(0, 40);

      // Portfolio records → ใบรับรอง / ผลงาน arrays (private categories excluded).
      const allowedPortfolios = portfolios.filter(
        (p) => p.file_url && /^https?:\/\//i.test(p.file_url) && !PRIVATE_PORTFOLIO_RE.test(`${p.title} ${p.file_type}`),
      );
      const certDocs = allowedPortfolios.filter((p) => /ใบรับรอง|เกียรติบัตร|certificate|อบรม|กิจกรรม|seminar|training|รางวัล|award/i.test(`${p.title} ${p.file_type}`));
      const projectDocs = allowedPortfolios.filter((p) => /ผลงาน|โปรเจกต์|project|portfolio|โครงงาน|ชิ้นงาน/i.test(`${p.title} ${p.file_type}`));

      const normTitle = (v: string) => normFieldText(v);
      const seenCert = new Set(
        (isDemoLoaded ? [] : (resume.certificateItems ?? []))
          .map((c) => normTitle(c.name))
          .filter(Boolean),
      );
      const existingCerts = isDemoLoaded
        ? []
        : (resume.certificateItems ?? []).filter((c) => !isPlaceholderText(c.name));
      const newCerts = certDocs
        .filter((p) => !seenCert.has(normTitle(p.title)) && !isPlaceholderText(p.title))
        .slice(0, 5)
        .map((p) => {
          seenCert.add(normTitle(p.title));
          return { id: newId(), name: p.title, issuer: '', date: '', documented: true };
        });
      const certItems = [...existingCerts, ...newCerts].slice(0, 20);
      next.certificateItems = certItems;
      next.certifications = certItems.map(formatCertificate).filter(Boolean);

      const seenProj = new Set(
        (isDemoLoaded ? [] : resume.projects).map((p) => normTitle(p.name)).filter(Boolean),
      );
      const existingProjects = isDemoLoaded
        ? []
        : resume.projects.filter((p) => !isPlaceholderText(p.name));
      const newProjects = projectDocs
        .filter((p) => !seenProj.has(normTitle(p.title)) && !isPlaceholderText(p.title))
        .slice(0, 4)
        .map((p) => {
          seenProj.add(normTitle(p.title));
          return { id: newId(), name: p.title, detail: '', link: p.file_url };
        });
      next.projects = [...existingProjects, ...newProjects].slice(0, 8);

      if (isDemoLoaded) {
        next.experiences = [];
        next.education = [];
      }

      // Keep supporting documents in sync too (deduped by URL).
      const existingUrls = new Set((next.documents ?? []).map((doc) => doc.url));
      const docs: ResumeSupportingDocument[] = allowedPortfolios
        .filter((p) => !existingUrls.has(p.file_url))
        .map((p) => ({
          id: newId(),
          title: p.title || 'เอกสารพอร์ตโฟลิโอ',
          url: p.file_url,
          category: guessDocumentCategory(p.title, p.file_type),
          fileType: p.file_type || '',
        }))
        .filter((doc) => doc.category !== 'เอกสารส่วนตัว' && doc.category !== 'เอกสารอื่นๆ');
      if (docs.length > 0) {
        next.documents = [...(next.documents ?? []), ...docs].slice(0, 8);
      }

      const clean = normalizeResume(next);
      clean.accent = next.accent;
      setResume(clean);
      setSkillsText(clean.skills.join(', '));
      setDemoPreview(null);

      const selectedCount = newCerts.length + newProjects.length + docs.length;
      const who = clean.fullName || realName || 'ผู้ใช้';
      const roleBit = realRole ? ` · ${realRole}` : '';
      const skillBit = aiSkills.length > 0 ? ` · ทักษะ ${aiSkills.length} รายการ` : '';
      const portfolioBit = portfolios.length > 0
        ? ` · คัดเลือกผลงานเด่น ${selectedCount} รายการจากทั้งหมด ${portfolios.length} รายการ`
        : '';
      setMessage({
        type: latest ? 'success' : 'info',
        text: latest
          ? `นำเข้าข้อมูลจริง (${who}${roleBit}${skillBit}${portfolioBit}) เรียบร้อยแล้ว${isDemoLoaded ? ' — แทนที่ข้อมูลตัวอย่างเดิม' : ''}`
          : `ไม่พบผลวิเคราะห์ AI ของคุณ — นำเข้าเฉพาะข้อมูลโปรไฟล์ (${who}${roleBit}${portfolioBit || ''})`,
      });
    } catch (err) {
      setMessage({
        type: 'warning',
        text: `ดึงข้อมูลไม่สำเร็จ: ${err instanceof Error ? err.message : 'ไม่ทราบสาเหตุ'}`,
      });
    } finally {
      setAutofillBusy(false);
    }
  };

  const applyDemo = (id: string) => {
    const demo = DEMO_PROFILES.find((profile) => profile.id === id);
    setDemoId('');
    if (!demo) return;
    const hasContent =
      resume.fullName || resume.experiences.length > 0 || resume.education.length > 0;
    if (hasContent && !window.confirm(`แทนที่ข้อมูลในฟอร์มด้วยโปรไฟล์ตัวอย่าง "${demo.label}"?`)) {
      return;
    }
    const clean = normalizeResume(demo.resume);
    setResume(clean);
    setSkillsText(clean.skills.join(', '));
    setDemoPreview({ id: demo.id, data: clean });
    setMessage({
      type: 'info',
      text: `โหลดโปรไฟล์ตัวอย่าง: ${demo.label} — ข้อมูลอยู่ในแบบร่าง ยังไม่บันทึกจนกว่าจะกด "บันทึกและสร้าง QR"`,
    });
  };

  const handleShare = async () => {
    setBusy(true);
    setMessage(null);
    const clean = normalizeResume(resume);
    clean.accent = resume.accent;
    saveResumeDraft(clean);

    try {
      if (userId) {
        const nextSlug = slug ?? makeResumeSlug();
        try {
          const saved = await savePublicResume(userId, clean, nextSlug, isPublic);
          setSlug(saved.slug);
          setIsPublic(saved.is_public);
          setMessage({
            type: 'success',
            text: isPublic
              ? 'บันทึกเรซูเม่และเปิดเผยลิงก์สาธารณะเรียบร้อยแล้ว — QR บนหน้า A4 พร้อมสแกนทันที'
              : 'บันทึกเรซูเม่ในโหมดส่วนตัวเรียบร้อยแล้ว — ลิงก์สาธารณะและ QR ถูกปิดการเข้าถึงชั่วคราว',
          });
        } catch (err) {
          setMessage({
            type: 'warning',
            text: `บันทึกออนไลน์ไม่สำเร็จ (${err instanceof Error ? err.message : 'ฐานข้อมูลยังไม่พร้อม'}) — ข้อมูลยังอยู่ในแบบร่างบนเครื่องนี้`,
          });
        }
      } else {
        setMessage({
          type: 'info',
          text: 'ยังไม่ได้เข้าสู่ระบบ — เข้าสู่ระบบเพื่อบันทึกเรซูเม่และให้ลิงก์ QR ใช้งานได้จริง',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePdf = async () => {
    if (!previewRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadResumePdf(
        previewRef.current,
        `resume-${(resume.fullName || 'lru-student').replace(/\s+/g, '-')}.pdf`,
      );
    } catch (err) {
      setMessage({
        type: 'warning',
        text: `สร้าง PDF ไม่สำเร็จ: ${err instanceof Error ? err.message : 'ไม่ทราบสาเหตุ'}`,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const certificates = resume.certificateItems ?? [];
  const documents = resume.documents ?? [];
  const sharing = resume.documentSharing ?? {
    certificates: false,
    projects: false,
    militaryExemption: false,
  };

  return (
    <div className="min-h-screen bg-mesh text-slate-800">
      {/* Print-only rules: hide the global navbar + floating analysis pill and
          force a clean A4 sheet. globals.css already handles data-print-hide. */}
      <style>{`
        @media print {
          body > header { display: none !important; }
          body div.fixed.bottom-5 { display: none !important; }
        }
        @page { size: A4; margin: 0; }
      `}</style>
      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <div data-print-hide className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-600">Resume & QR</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 md:text-4xl">สร้างเรซูเม่และ QR Code</h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-slate-500">
              กรอกข้อมูลครั้งเดียว ได้เรซูเม่พร้อมพิมพ์ ดาวน์โหลด PDF และ QR Code สำหรับให้ผู้ประกอบการสแกนดูโปรไฟล์
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/main" className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700">
              ← กลับหน้าหลัก
            </Link>
            <button
              type="button"
              onClick={handleShare}
              disabled={busy}
              className="rounded-full bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? 'กำลังสร้างลิงก์...' : 'บันทึกและสร้าง QR'}
            </button>
          </div>
        </div>

        {message && (
          <p
            data-print-hide
            className={`mb-6 rounded-xl border px-4 py-3 text-xs font-bold ${
              message.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : message.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="grid gap-8 lg:grid-cols-[1.02fr_0.98fr]">
          <div data-print-hide className="space-y-6">
            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <h2 className="mb-1 text-sm font-black text-slate-900">ข้อมูลตัวอย่างและการดึงข้อมูลอัตโนมัติ</h2>
              <p className="mb-4 text-[11px] font-medium text-slate-500">
                ดึงข้อมูลจะเติมเฉพาะช่องที่ยังว่าง — ข้อมูลที่กรอกไว้แล้วจะไม่ถูกเขียนทับ
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <select
                  value={demoId}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value) applyDemo(value);
                  }}
                  className={inputClass}
                >
                  <option value="">โหลดข้อมูลตัวอย่างหลายสายอาชีพ (Demo)…</option>
                  {DEMO_PROFILES.map((demo) => (
                    <option key={demo.id} value={demo.id}>
                      {demo.label} — {demo.tagline}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAutofill}
                  disabled={autofillBusy}
                  className="shrink-0 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {autofillBusy ? 'กำลังดึงข้อมูล...' : 'ดึงข้อมูลจากพอร์ตและผลวิเคราะห์ AI'}
                </button>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 text-sm font-black text-slate-900">ข้อมูลส่วนตัว</h2>
              <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <span className={labelClass}>รูปโปรไฟล์ (แสดงคู่กับ QR มุมขวาบน)</span>
                <p className="mb-2 text-[10px] font-medium text-slate-400">
                  แสดงเป็นรูปวงกลมข้าง QR Code บนตัวอย่างเรซูเม่ A4 — เก็บเฉพาะในเครื่องนี้ ไม่ส่งขึ้นฐานข้อมูล
                </p>
                <div className="flex items-center gap-3">
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl}
                      alt="รูปโปรไฟล์ที่จะใช้บนเรซูเม่"
                      className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                      onError={(event) => {
                        event.currentTarget.style.visibility = 'hidden';
                      }}
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-300">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-5 w-5" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="rounded-full border border-slate-200 px-3.5 py-2 text-[11px] font-extrabold text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    เลือกรูปโปรไฟล์
                  </button>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        markPhotoRemoved();
                        setPhotoUrl(null);
                        setPhotoUrlText('');
                      }}
                      className="rounded-full border border-red-200 px-3.5 py-2 text-[11px] font-extrabold text-red-600 transition-colors hover:bg-red-50"
                    >
                      ลบรูป
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={photoUrlText}
                  onChange={(event) => setPhotoUrlText(event.target.value)}
                  onBlur={commitPhotoUrl}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commitPhotoUrl();
                    }
                  }}
                  placeholder="หรือวาง URL รูปภาพ (https://...) แล้วกด Enter"
                  className={`${inputClass} mt-2`}
                />
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoFile}
                />
              </div>
              <div className="grid gap-4">
                <Field label="ชื่อ-นามสกุล" value={resume.fullName} onChange={(v) => update('fullName', v)} placeholder="เช่น สมชาย ใจดี" />
                <Field label="ตำแหน่ง / สายอาชีพที่สนใจ" value={resume.headline} onChange={(v) => update('headline', v)} placeholder="เช่น ครูผู้สอน / นักบัญชี / นักพัฒนาเว็บ" />
                <Field label="อีเมล" type="email" value={resume.email} onChange={(v) => update('email', v)} placeholder="name@lru.ac.th" />
                <Field label="เบอร์โทร" value={resume.phone} onChange={(v) => update('phone', v)} placeholder="08x-xxx-xxxx" />
                <Field label="จังหวัด / ที่อยู่" value={resume.location} onChange={(v) => update('location', v)} placeholder="เลย" />
                <Field label="เว็บไซต์ / พอร์ตโฟลิโอ" value={resume.website} onChange={(v) => update('website', v)} placeholder="https://..." />
                <Field label="GitHub" value={resume.github} onChange={(v) => update('github', v)} placeholder="github.com/username" />
              </div>
              <label className="mt-4 block">
                <span className={labelClass}>เกี่ยวกับฉัน / สรุปโปรไฟล์</span>
                <textarea
                  value={resume.summary}
                  onChange={(event) => update('summary', event.target.value)}
                  rows={5}
                  placeholder="เล่าสั้น ๆ 3–5 บรรทัดว่าคุณคือใคร มีทักษะ/ประสบการณ์อะไร และมองหาโอกาสแบบใด — เขียนได้ทุกสายอาชีพ"
                  className={`${inputClass} resize-y`}
                />
              </label>
              <details className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                <summary className="cursor-pointer text-[11px] font-extrabold text-slate-500">
                  ตัวอย่างการเขียนสรุป (กดเพื่อดู)
                </summary>
                <ul className="mt-2 space-y-1.5">
                  {SUMMARY_EXAMPLES.map((example) => (
                    <li key={example} className="text-[10px] font-medium leading-relaxed text-slate-500">
                      {example}
                    </li>
                  ))}
                </ul>
              </details>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 text-sm font-black text-slate-900">ทักษะและใบรับรอง</h2>
              <label className="block">
                <span className={labelClass}>ทักษะ (คั่นด้วยเครื่องหมายจุลภาคหรือขึ้นบรรทัดใหม่ — กรอกเองได้แม้ไม่มีใบรับรอง)</span>
                <textarea
                  value={skillsText}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSkillsText(value);
                    update(
                      'skills',
                      value
                        .split(/[,\n]/)
                        .map((skill) => skill.trim())
                        .filter(Boolean),
                    );
                  }}
                  rows={4}
                  placeholder="การสอน, บัญชี, Excel, การตลาด, ภาษาอังกฤษ, Figma"
                  className={`${inputClass} resize-y`}
                />
              </label>

              <div className="mt-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-black text-slate-800">ใบรับรอง / คอร์สเรียน</h3>
                    <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                      ระบุชื่อคอร์ส หน่วยงาน และวันที่ — ยกเลิกเครื่องหมายถูกหากยังไม่มีเอกสารแนบ
                    </p>
                  </div>
                  <button type="button" onClick={addCertificate} className="rounded-full bg-blue-50 px-3.5 py-2 text-[11px] font-extrabold text-blue-700 transition-colors hover:bg-blue-100">
                    + เพิ่มใบรับรอง
                  </button>
                </div>
                <div className="space-y-4">
                  {certificates.length === 0 && (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs font-bold text-slate-400">
                      ยังไม่มีใบรับรอง — เพิ่มคอร์สเรียนหรือใบรับรอง หรือใช้ช่องทักษะด้านบนสำหรับทักษะที่ไม่มีเอกสาร
                    </p>
                  )}
                  {certificates.map((item, index) => {
                    const collapsed = collapsedIds.has(item.id);
                    return (
                      <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-[11px] font-extrabold text-slate-500">
                            รายการที่ {index + 1}
                            {collapsed && item.name ? ` — ${item.name}` : ''}
                          </p>
                          <div className="flex shrink-0 items-center gap-3">
                            <button
                              type="button"
                              onClick={() => toggleCollapsed(item.id)}
                              className="text-[11px] font-extrabold text-blue-600 hover:text-blue-800"
                            >
                              {collapsed ? 'แก้ไข' : 'ย่อ'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCertificates(certificates.filter((cert) => cert.id !== item.id))}
                              className="text-[11px] font-extrabold text-red-500 hover:text-red-700"
                            >
                              ลบ
                            </button>
                          </div>
                        </div>
                        {!collapsed && (
                          <>
                            <div className="grid gap-3">
                              <Field
                                label="ชื่อคอร์ส / ใบรับรอง"
                                value={item.name}
                                onChange={(v) => updateCertificates(certificates.map((cert) => (cert.id === item.id ? { ...cert, name: v } : cert)))}
                                placeholder="เช่น Google Data Analytics Certificate"
                              />
                              <Field
                                label="หน่วยงานที่ออก"
                                value={item.issuer}
                                onChange={(v) => updateCertificates(certificates.map((cert) => (cert.id === item.id ? { ...cert, issuer: v } : cert)))}
                                placeholder="เช่น Google, Coursera, สภากาชาดไทย"
                              />
                              <Field
                                label="วันที่ / ปีที่ได้รับ"
                                value={item.date}
                                onChange={(v) => updateCertificates(certificates.map((cert) => (cert.id === item.id ? { ...cert, date: v } : cert)))}
                                placeholder="เช่น 2568"
                              />
                            </div>
                            <label className="mt-3 flex items-center gap-2 text-[11px] font-bold text-slate-600">
                              <input
                                type="checkbox"
                                checked={item.documented}
                                onChange={(event) => updateCertificates(certificates.map((cert) => (cert.id === item.id ? { ...cert, documented: event.target.checked } : cert)))}
                                className="h-4 w-4 rounded border-slate-300 text-blue-600"
                              />
                              มีเอกสาร/หลักฐานแนบ (ยกเลิก = ทักษะที่ระบุเอง ยังไม่มีเอกสาร)
                            </label>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-black text-slate-900">ประสบการณ์ทำงาน / ฝึกงาน</h2>
                <button type="button" onClick={addExperience} className="rounded-full bg-blue-50 px-3.5 py-2 text-[11px] font-extrabold text-blue-700 transition-colors hover:bg-blue-100">
                  + เพิ่มประสบการณ์
                </button>
              </div>
              <div className="space-y-5">
                {resume.experiences.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs font-bold text-slate-400">
                    ยังไม่มีประสบการณ์ — เพิ่มการฝึกงาน งานพาร์ทไทม์ หรือกิจกรรมที่เกี่ยวข้อง
                  </p>
                )}
                {resume.experiences.map((item, index) => {
                  const collapsed = collapsedIds.has(item.id);
                  const summary = [item.role, item.company].filter(Boolean).join(' · ');
                  return (
                    <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate text-[11px] font-extrabold text-slate-500">
                          รายการที่ {index + 1}
                          {collapsed && summary ? ` — ${summary}` : ''}
                        </p>
                        <div className="flex shrink-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleCollapsed(item.id)}
                            className="text-[11px] font-extrabold text-blue-600 hover:text-blue-800"
                          >
                            {collapsed ? 'แก้ไข' : 'ย่อ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => update('experiences', resume.experiences.filter((experience) => experience.id !== item.id))}
                            className="text-[11px] font-extrabold text-red-500 hover:text-red-700"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                      {!collapsed && (
                        <>
                          <div className="grid gap-3">
                            <Field
                              label="ตำแหน่ง"
                              value={item.role}
                              onChange={(v) => update('experiences', resume.experiences.map((experience) => (experience.id === item.id ? { ...experience, role: v } : experience)))}
                              placeholder="เช่น ครูฝึกสอน / พนักงานบัญชี / บาริสต้า"
                            />
                            <Field
                              label="องค์กร / บริษัท / สถานศึกษา"
                              value={item.company}
                              onChange={(v) => update('experiences', resume.experiences.map((experience) => (experience.id === item.id ? { ...experience, company: v } : experience)))}
                              placeholder="ชื่อองค์กร"
                            />
                            <Field
                              label="เริ่ม"
                              value={item.start}
                              onChange={(v) => update('experiences', resume.experiences.map((experience) => (experience.id === item.id ? { ...experience, start: v } : experience)))}
                              placeholder="มิ.ย. 2568"
                            />
                            <Field
                              label="สิ้นสุด"
                              value={item.end}
                              onChange={(v) => update('experiences', resume.experiences.map((experience) => (experience.id === item.id ? { ...experience, end: v } : experience)))}
                              placeholder="ปัจจุบัน"
                            />
                          </div>
                          <label className="mt-3 block">
                            <span className={labelClass}>รายละเอียด / ผลลัพธ์</span>
                            <textarea
                              value={item.details}
                              onChange={(event) => update('experiences', resume.experiences.map((experience) => (experience.id === item.id ? { ...experience, details: event.target.value } : experience)))}
                              rows={4}
                              placeholder="อธิบายสิ่งที่ทำและผลลัพธ์ที่วัดได้ เช่น ดูแลนักเรียน 30 คน, จัดกิจกรรม, ยอดขายเพิ่มขึ้น 20%"
                              className={`${inputClass} resize-y`}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-black text-slate-900">การศึกษา</h2>
                <button type="button" onClick={addEducation} className="rounded-full bg-blue-50 px-3.5 py-2 text-[11px] font-extrabold text-blue-700 transition-colors hover:bg-blue-100">
                  + เพิ่มการศึกษา
                </button>
              </div>
              <div className="space-y-5">
                {resume.education.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs font-bold text-slate-400">
                    เพิ่มประวัติการศึกษาเพื่อให้เรซูเม่สมบูรณ์
                  </p>
                )}
                {resume.education.map((item, index) => {
                  const collapsed = collapsedIds.has(item.id);
                  const summary = [item.degree, item.institution].filter(Boolean).join(' · ');
                  return (
                    <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate text-[11px] font-extrabold text-slate-500">
                          รายการที่ {index + 1}
                          {collapsed && summary ? ` — ${summary}` : ''}
                        </p>
                        <div className="flex shrink-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleCollapsed(item.id)}
                            className="text-[11px] font-extrabold text-blue-600 hover:text-blue-800"
                          >
                            {collapsed ? 'แก้ไข' : 'ย่อ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => update('education', resume.education.filter((education) => education.id !== item.id))}
                            className="text-[11px] font-extrabold text-red-500 hover:text-red-700"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                      {!collapsed && (
                        <div className="grid gap-3">
                          <Field label="วุฒิการศึกษา / สาขา" value={item.degree} onChange={(v) => update('education', resume.education.map((education) => (education.id === item.id ? { ...education, degree: v } : education)))} placeholder="เช่น ศิลปศาสตรบัณฑิต สาขาการตลาด" />
                          <Field label="สถานศึกษา / สถาบัน" value={item.institution} onChange={(v) => update('education', resume.education.map((education) => (education.id === item.id ? { ...education, institution: v } : education)))} placeholder="มหาวิทยาลัยหรือสถาบันการศึกษา" />
                          <Field label="ช่วงปีการศึกษา / ปีที่จบ" value={item.year} onChange={(v) => update('education', resume.education.map((education) => (education.id === item.id ? { ...education, year: v } : education)))} placeholder="2564 – 2568" />
                          <Field label="GPA / ผลการเรียน" value={item.gpa} onChange={(v) => update('education', resume.education.map((education) => (education.id === item.id ? { ...education, gpa: v } : education)))} placeholder="3.45" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-black text-slate-900">ผลงาน / โปรเจกต์</h2>
                <button type="button" onClick={addProject} className="rounded-full bg-blue-50 px-3.5 py-2 text-[11px] font-extrabold text-blue-700 transition-colors hover:bg-blue-100">
                  + เพิ่มโปรเจกต์
                </button>
              </div>
              <div className="space-y-5">
                {resume.projects.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs font-bold text-slate-400">
                    เพิ่มโปรเจกต์ที่คุณภาคภูมิใจ พร้อมลิงก์หรือผลลัพธ์
                  </p>
                )}
                {resume.projects.map((item, index) => {
                  const collapsed = collapsedIds.has(item.id);
                  return (
                    <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate text-[11px] font-extrabold text-slate-500">
                          รายการที่ {index + 1}
                          {collapsed && item.name ? ` — ${item.name}` : ''}
                        </p>
                        <div className="flex shrink-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleCollapsed(item.id)}
                            className="text-[11px] font-extrabold text-blue-600 hover:text-blue-800"
                          >
                            {collapsed ? 'แก้ไข' : 'ย่อ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => update('projects', resume.projects.filter((project) => project.id !== item.id))}
                            className="text-[11px] font-extrabold text-red-500 hover:text-red-700"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                      {!collapsed && (
                        <>
                          <div className="grid gap-3">
                            <Field label="ชื่อโปรเจกต์ / ผลงาน" value={item.name} onChange={(v) => update('projects', resume.projects.map((project) => (project.id === item.id ? { ...project, name: v } : project)))} placeholder="เช่น แคมเปญการตลาด / ระบบจัดการร้านค้า" />
                            <Field label="ลิงก์" value={item.link} onChange={(v) => update('projects', resume.projects.map((project) => (project.id === item.id ? { ...project, link: v } : project)))} placeholder="https://..." />
                          </div>
                          <label className="mt-3 block">
                            <span className={labelClass}>รายละเอียด</span>
                            <textarea
                              value={item.detail}
                              onChange={(event) => update('projects', resume.projects.map((project) => (project.id === item.id ? { ...project, detail: event.target.value } : project)))}
                              rows={4}
                              placeholder="บทบาท สิ่งที่ทำ และผลลัพธ์ที่วัดได้"
                              className={`${inputClass} resize-y`}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              <h2 className="mb-1 text-sm font-black text-slate-900">เอกสารประกอบเรซูเม่</h2>
              <p className="mb-4 text-[11px] font-medium leading-relaxed text-slate-500">
                ระบบดึงเอกสารจากพอร์ตโฟลิโอของคุณมาไว้ที่นี่ — เลือกเฉพาะกลุ่มที่อนุญาตให้ผู้ประกอบการเห็นผ่าน QR
                เอกสารส่วนตัว (กยศ. / บัตรประชาชน / passport) จะไม่แสดงเด็ดขาดไม่ว่าจะเปิดสวิตช์ใด
              </p>
              <div className="mb-4 grid gap-2 sm:grid-cols-3">
                {(
                  [
                    ['certificates', 'ใบรับรอง / เกียรติบัตร'],
                    ['projects', 'ผลงาน / โปรเจกต์'],
                    ['militaryExemption', 'หนังสือยกเว้น / ทหาร'],
                  ] as [keyof ResumeDocumentSharing, string][]
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-[11px] font-bold transition-colors ${
                      sharing[key]
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={sharing[key]}
                      onChange={(event) => updateSharing(key, event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div className="space-y-2">
                {documents.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs font-bold text-slate-400">
                    ยังไม่มีเอกสาร — กด “ดึงข้อมูลจากพอร์ตและผลวิเคราะห์ AI” เพื่อดึงไฟล์จากพอร์ตโฟลิโอ
                  </p>
                )}
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-800">{doc.title}</p>
                      <p className="text-[10px] font-bold text-slate-400">
                        {doc.category || 'เอกสาร'} {doc.fileType ? `· ${doc.fileType}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-extrabold text-blue-600 hover:underline"
                      >
                        เปิดดู ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => removeDocument(doc.id)}
                        className="text-[11px] font-extrabold text-red-500 hover:text-red-700"
                      >
                        ลบ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <div data-print-hide className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-extrabold text-slate-500">ตัวอย่างเรซูเม่</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => window.print()} className="rounded-full border border-slate-200 px-3.5 py-2 text-[11px] font-extrabold text-slate-600 transition-colors hover:bg-slate-50">
                    พิมพ์
                  </button>
                  <button type="button" onClick={handlePdf} disabled={pdfBusy} className="rounded-full bg-slate-900 px-3.5 py-2 text-[11px] font-extrabold text-white transition-colors hover:bg-slate-800 disabled:opacity-60">
                    {pdfBusy ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">ธีม A4</span>
                <button
                  type="button"
                  onClick={() => update('accent', undefined)}
                  title="คลาสสิก (ขาว-ดำ)"
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition-all ${
                    resume.accent == null
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-slate-900" />
                  คลาสสิก
                </button>
                {RESUME_ACCENT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => update('accent', option.id)}
                    title={option.label}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition-all ${
                      (resume.accent ?? 'ocean') === option.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <span className={`h-3 w-3 rounded-full ${option.swatch}`} />
                    {option.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3">
                {(
                  [
                    ['isPublic', 'เปิดเผยแฟ้มสะสมผลงานสาธารณะ (QR)', isPublic, (next: boolean) => {
                      setIsPublic(next);
                      if (userId && slug) {
                        void setMyResumeVisibility(userId, slug, next).then(() => {
                          setMessage({
                            type: 'info',
                            text: next
                              ? 'เปิดสิทธิ์การเข้าถึงแฟ้มสะสมผลงานแบบสาธารณะแล้ว'
                              : 'เปลี่ยนสถานะเป็นส่วนตัวแล้ว — ผู้สแกน QR จะไม่สามารถดูข้อมูลได้จนกว่าจะเปิดอีกครั้ง',
                          });
                        }).catch(() => null);
                      }
                    }],
                    ['showQrOnSheet', 'แสดง QR Code บนหน้า A4', showQrOnSheet, setShowQrOnSheet],
                    ['showAiOnQr', 'แนบผลวิเคราะห์ทักษะ AI ในหน้า QR', showAiOnQr, setShowAiOnQr],
                  ] as [string, string, boolean, (v: boolean) => void][]
                ).map(([key, label, checked, setChecked]) => (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => setChecked(!checked)}
                    className="group flex items-center gap-2"
                  >
                    <span
                      className={`relative h-5 w-9 rounded-full transition-colors ${
                        checked ? 'bg-blue-600' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                          checked ? 'left-[18px]' : 'left-0.5'
                        }`}
                      />
                    </span>
                    <span className={`text-[11px] font-extrabold transition-colors ${checked ? 'text-slate-700' : 'text-slate-400'}`}>
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div ref={previewRef}>
              <ResumePreview data={resume} qrUrl={a4QrUrl} photoUrl={photoUrl} compact />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

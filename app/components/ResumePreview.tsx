import React from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import type { ResumeData } from '../../lib/platform.types';
import { RESUME_ACCENTS, formatCertificate, normalizeAccent } from '../../lib/resume';

function hasItems<T>(items: T[] | undefined | null): items is T[] {
  return Array.isArray(items) && items.length > 0;
}

// "คลาสสิก (ขาว-ดำ)" — the default executive theme: slate-900 headings and
// rules on pure white paper. Selected when data.accent is unset or 'classic'.
const CLASSIC_THEME = {
  id: 'ocean' as const,
  label: 'คลาสสิก (ขาว-ดำ)',
  sheet: 'bg-white',
  band: 'from-slate-900 via-slate-800 to-slate-600',
  heading: 'text-slate-900',
  headingBorder: 'border-slate-900',
  role: 'text-slate-700',
  chip: 'border-slate-300 bg-white text-slate-800',
  bullet: 'bg-slate-900',
  swatch: 'bg-slate-900',
};

function Section({
  title,
  theme,
  children,
}: {
  title: string;
  theme: (typeof RESUME_ACCENTS)[keyof typeof RESUME_ACCENTS] | typeof CLASSIC_THEME;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <h2
        className={`border-b-[1.5px] pb-1 text-base font-bold ${theme.heading} ${theme.headingBorder}`}
      >
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function BulletLines({ text, className = '' }: { text: string; className?: string }) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <ul className={`list-disc space-y-1 pl-5 ${className}`}>
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}

export default function ResumePreview({
  data,
  qrUrl,
  photoUrl,
  compact = false,
}: {
  data: ResumeData;
  qrUrl?: string | null;
  photoUrl?: string | null;
  // compact = printable A4 sheet: only the 4 core sections, capped entries.
  // Full portfolio/certificates/AI detail stay on /resume/view (QR scan page).
  compact?: boolean;
}) {
  const accentKey = data.accent as string | undefined;
  const isClassic = accentKey == null || accentKey === 'classic';
  const theme = isClassic
    ? CLASSIC_THEME
    : RESUME_ACCENTS[normalizeAccent(data.accent)];
  const certificates = hasItems(data.certificateItems)
    ? data.certificateItems.map(formatCertificate).filter(Boolean)
    : data.certifications;
  const documents = data.documents ?? [];

  const experiences = (compact ? data.experiences?.slice(0, 3) : data.experiences) ?? [];
  const skills = (compact ? data.skills?.slice(0, 8) : data.skills) ?? [];

  const contactParts: React.ReactNode[] = [];
  if (data.location) contactParts.push(<span key="loc">{data.location}</span>);
  if (data.phone) contactParts.push(<span key="tel">{data.phone}</span>);
  if (data.email) {
    contactParts.push(
      <a key="mail" href={`mailto:${data.email}`} className="text-blue-700 underline">
        {data.email}
      </a>,
    );
  }
  if (data.website) {
    contactParts.push(
      <a key="web" href={data.website} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
        {data.website}
      </a>,
    );
  }
  if (data.github) {
    contactParts.push(
      <a key="gh" href={data.github} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
        {data.github}
      </a>,
    );
  }

  const showQr = Boolean(qrUrl && qrUrl.length <= 500);

  return (
    <article
      data-print-area
      className={`resume-sheet mx-auto w-full max-w-[210mm] overflow-hidden rounded-2xl border border-slate-200 text-slate-800 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.35)] ${theme.sheet}`}
    >
      <div className={`h-1.5 w-full ${isClassic ? 'bg-slate-900' : `bg-gradient-to-r ${theme.band}`}`} />

      <div className="px-8 py-8 sm:px-10 sm:py-9">
        <header className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              {data.fullName || 'ชื่อ-นามสกุลของคุณ'}
            </h1>
            <p className={`mt-1 text-sm font-medium uppercase tracking-wider ${theme.role}`}>
              {data.headline || 'ตำแหน่งหรือสายอาชีพที่สนใจ'}
            </p>
            {contactParts.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-600">
                {contactParts.map((part, index) => (
                  <React.Fragment key={index}>
                    {index > 0 && <span className="text-slate-300">|</span>}
                    {part}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
          {(photoUrl || showQr) && (
            <div className="flex shrink-0 items-center gap-3">
              {photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoUrl}
                  alt={data.fullName || 'รูปโปรไฟล์ผู้สมัคร'}
                  crossOrigin="anonymous"
                  className="h-[76px] w-[76px] shrink-0 rounded-full border border-slate-300 object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              )}
              {showQr && (
                <div className="flex w-[72px] flex-col items-center">
                  <div className="h-[72px] w-[72px] rounded-md border border-slate-200 bg-white p-1">
                    <QRCodeCanvas value={qrUrl as string} size={64} level="M" marginSize={0} title="QR Code เรซูเม่" />
                  </div>
                  <p className="mt-1 text-center text-[8px] font-bold leading-tight text-slate-500">
                    สแกนดูผลงานและข้อมูลเพิ่มเติม
                  </p>
                </div>
              )}
            </div>
          )}
        </header>

        {data.summary && (
          <Section title="เกี่ยวกับฉัน" theme={theme}>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">{data.summary}</p>
          </Section>
        )}

        {hasItems(experiences) && (
          <Section title="ประสบการณ์" theme={theme}>
            <div className="space-y-4">
              {experiences.map((item) => (
                <div key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      {[item.company, item.role].filter(Boolean).join(' | ') || 'ตำแหน่ง'}
                    </h3>
                    {(item.start || item.end) && (
                      <span className="text-xs font-semibold tabular-nums text-slate-800">
                        {[item.start, item.end].filter(Boolean).join(' – ')}
                      </span>
                    )}
                  </div>
                  {item.details && (
                    <BulletLines text={item.details} className="mt-1.5 text-sm leading-relaxed text-slate-800" />
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {hasItems(data.education) && (
          <Section title="การศึกษา" theme={theme}>
            <div className="space-y-3">
              {data.education.map((item) => (
                <div key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{item.institution || 'สถานศึกษา'}</h3>
                    <p className="text-sm text-slate-800">{item.degree || 'สาขาวิชา'}</p>
                  </div>
                  <div className="text-right text-xs font-semibold tabular-nums text-slate-800">
                    {item.year && <p>{item.year}</p>}
                    {item.gpa && <p>GPA {item.gpa}</p>}
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {hasItems(skills) && (
          <Section title="ทักษะ" theme={theme}>
            <ul className="grid list-disc grid-cols-1 gap-x-8 gap-y-1 pl-5 text-sm text-slate-800 sm:grid-cols-2">
              {skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </Section>
        )}

        {!compact && hasItems(data.projects) && (
          <Section title="ผลงาน / โปรเจกต์" theme={theme}>
            <div className="space-y-4">
              {data.projects.map((item) => (
                <div key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <h3 className="text-sm font-bold text-slate-900">{item.name || 'ชื่อโปรเจกต์'}</h3>
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-blue-700 underline"
                      >
                        {item.link}
                      </a>
                    )}
                  </div>
                  {item.detail && (
                    <BulletLines text={item.detail} className="mt-1.5 text-sm leading-relaxed text-slate-800" />
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {!compact && hasItems(certificates) && (
          <Section title="ใบรับรอง / การอบรม" theme={theme}>
            <ul className="grid list-disc gap-x-6 gap-y-1 pl-5 text-sm font-medium text-slate-700 sm:grid-cols-2">
              {certificates.map((item, index) => (
                <li key={`${item}-${index}`}>{item}</li>
              ))}
            </ul>
          </Section>
        )}

        {!compact && hasItems(documents) && (
          <Section title="เอกสารประกอบ (เจ้าของอนุมัติ)" theme={theme}>
            <ul className="space-y-2">
              {documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/70 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">{doc.title}</p>
                    <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
                      {doc.category || 'เอกสาร'} {doc.fileType ? `· ${doc.fileType}` : ''}
                    </p>
                  </div>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`text-xs font-extrabold underline-offset-2 hover:underline ${theme.heading}`}
                  >
                    เปิดดูเอกสาร ↗
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {!data.summary &&
          !hasItems(experiences) &&
          !hasItems(data.education) &&
          !hasItems(skills) && (
            <p className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs font-bold text-slate-400">
              กรอกข้อมูลด้านซ้ายเพื่อดูตัวอย่างเรซูเม่แบบทันที
            </p>
          )}
      </div>
    </article>
  );
}

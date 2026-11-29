import React from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import type { ResumeData } from '../../lib/platform.types';
import { RESUME_ACCENTS, formatCertificate, normalizeAccent } from '../../lib/resume';

function hasItems<T>(items: T[] | undefined | null): items is T[] {
  return Array.isArray(items) && items.length > 0;
}

function Section({
  title,
  theme,
  children,
}: {
  title: string;
  theme: (typeof RESUME_ACCENTS)[keyof typeof RESUME_ACCENTS];
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <h2
        className={`border-b pb-1.5 text-[11px] font-black uppercase tracking-[0.16em] ${theme.heading} ${theme.headingBorder}`}
      >
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function ResumePreview({ data, qrUrl }: { data: ResumeData; qrUrl?: string | null }) {
  const theme = RESUME_ACCENTS[normalizeAccent(data.accent)];
  const contact = [data.email, data.phone, data.location].filter(Boolean);
  const certificates = hasItems(data.certificateItems)
    ? data.certificateItems.map(formatCertificate).filter(Boolean)
    : data.certifications;
  const documents = data.documents ?? [];

  return (
    <article
      data-print-area
      className={`resume-sheet mx-auto w-full max-w-[210mm] overflow-hidden rounded-2xl border border-slate-200 text-slate-800 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.35)] ${theme.sheet}`}
    >
      <div className={`h-2.5 w-full bg-gradient-to-r ${theme.band}`} />

      <div className="px-8 py-8 sm:px-10 sm:py-9">
        <header className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="min-w-0">
            <h1 className="text-3xl font-black tracking-tight text-slate-900">
              {data.fullName || 'ชื่อ-นามสกุลของคุณ'}
            </h1>
            <p className={`mt-1 text-sm font-bold ${theme.role}`}>
              {data.headline || 'ตำแหน่งหรือสายอาชีพที่สนใจ'}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
              {contact.map((item) => (
                <span key={item}>{item}</span>
              ))}
              {data.website && <span>{data.website}</span>}
              {data.github && <span>{data.github}</span>}
            </div>
          </div>
          {qrUrl && qrUrl.length <= 500 && (
            <div className="flex w-[76px] shrink-0 flex-col items-center">
              <div className="rounded-lg border border-slate-200 bg-white p-1">
                <QRCodeCanvas value={qrUrl} size={68} level="L" marginSize={0} title="QR Code เรซูเม่" />
              </div>
              <p className="mt-1 text-center text-[8px] font-bold leading-tight text-slate-500">
                สแกนดูพอร์ตและหลักฐานผลงาน
              </p>
            </div>
          )}
        </header>

        {data.summary && (
          <Section title="เกี่ยวกับฉัน" theme={theme}>
            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">{data.summary}</p>
          </Section>
        )}

        {hasItems(data.skills) && (
          <Section title="ทักษะ" theme={theme}>
            <div className="flex flex-wrap gap-1.5">
              {data.skills.map((skill) => (
                <span
                  key={skill}
                  className={`rounded-md border px-2.5 py-1 text-[10px] font-extrabold ${theme.chip}`}
                >
                  {skill}
                </span>
              ))}
            </div>
          </Section>
        )}

        {hasItems(data.experiences) && (
          <Section title="ประสบการณ์" theme={theme}>
            <div className="space-y-4">
              {data.experiences.map((item) => (
                <div key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <h3 className="text-xs font-black text-slate-900">
                      {item.role || 'ตำแหน่ง'}
                      {item.company ? ` · ${item.company}` : ''}
                    </h3>
                    {(item.start || item.end) && (
                      <span className="text-[10px] font-bold text-slate-400">
                        {[item.start, item.end].filter(Boolean).join(' – ')}
                      </span>
                    )}
                  </div>
                  {item.details && (
                    <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-slate-600">
                      {item.details}
                    </p>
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
                <div key={item.id} className="flex flex-wrap items-baseline justify-between gap-1">
                  <div>
                    <h3 className="text-xs font-black text-slate-900">{item.degree || 'สาขาวิชา'}</h3>
                    <p className="text-[11px] font-medium text-slate-600">
                      {item.institution || 'สถานศึกษา'}
                    </p>
                  </div>
                  <div className="text-right text-[10px] font-bold text-slate-400">
                    {item.year && <p>{item.year}</p>}
                    {item.gpa && <p>GPA {item.gpa}</p>}
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {hasItems(data.projects) && (
          <Section title="ผลงาน / โปรเจกต์" theme={theme}>
            <div className="space-y-3">
              {data.projects.map((item) => (
                <div key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <h3 className="text-xs font-black text-slate-900">{item.name || 'ชื่อโปรเจกต์'}</h3>
                    {item.link && <span className={`text-[10px] font-bold ${theme.heading}`}>{item.link}</span>}
                  </div>
                  {item.detail && (
                    <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-slate-600">
                      {item.detail}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {hasItems(certificates) && (
          <Section title="ใบรับรอง / การอบรม" theme={theme}>
            <ul className="grid gap-1.5 text-[11px] font-medium text-slate-700 sm:grid-cols-2">
              {certificates.map((item, index) => (
                <li key={`${item}-${index}`} className="flex items-start gap-2">
                  <span className={`mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full ${theme.bullet}`} />
                  {item}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {hasItems(documents) && (
          <Section title="เอกสารประกอบ (เจ้าของอนุมัติ)" theme={theme}>
            <ul className="space-y-2">
              {documents.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/70 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-black text-slate-800">{doc.title}</p>
                    <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
                      {doc.category || 'เอกสาร'} {doc.fileType ? `· ${doc.fileType}` : ''}
                    </p>
                  </div>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`text-[10px] font-extrabold underline-offset-2 hover:underline ${theme.heading}`}
                  >
                    เปิดดูเอกสาร ↗
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {!data.summary &&
          !hasItems(data.skills) &&
          !hasItems(data.experiences) &&
          !hasItems(data.education) && (
            <p className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs font-bold text-slate-400">
              กรอกข้อมูลด้านซ้ายเพื่อดูตัวอย่างเรซูเม่แบบทันที
            </p>
          )}
      </div>
    </article>
  );
}

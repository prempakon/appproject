'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Briefcase,
  Check,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  buildExternalSearchLinks,
  formatProvinceLabel,
  type InternshipPlace,
  type InternshipStatus,
  type MatchEvaluation,
  type StudentInternshipProfile,
} from '@/lib/internshipMatching';
import { DOC_STATUS_META, type DocumentApplication } from '@/lib/internshipWorkflow';

interface InternshipDetailPaneProps {
  place: InternshipPlace;
  evaluation: MatchEvaluation;
  profile: StudentInternshipProfile;
  isMatchedMode: boolean;
  status?: InternshipStatus;
  activeApp?: DocumentApplication | null;
  onToggleBookmark: (place: InternshipPlace) => void;
  onAddSkill: (skill: string) => void;
}

const READONLY_STATUS_LABEL: Record<InternshipStatus, string> = {
  saved: 'บันทึกไว้ในรายการสนใจ',
  applied: 'ยื่นใบสมัครแล้ว (ซิงก์จากหน้าใบสมัคร)',
  interview: 'อยู่ระหว่างนัดสัมภาษณ์',
  accepted: 'ได้รับตอบรับเข้าฝึกงานแล้ว',
  rejected: 'สถานประกอบการไม่รับเข้าฝึก',
};

export function InternshipDetailPane({
  place,
  evaluation,
  profile,
  isMatchedMode,
  status,
  activeApp,
  onToggleBookmark,
  onAddSkill,
}: InternshipDetailPaneProps) {
  const isAppliedHere = Boolean(
    activeApp && (activeApp.organizationId === place.id || activeApp.organizationName === place.name),
  );
  const isBlockedByOther = Boolean(activeApp && !isAppliedHere);
  const externalLinks = buildExternalSearchLinks(
    isMatchedMode ? profile.major : place.majors[0] ?? 'วิทยาการคอมพิวเตอร์',
    isMatchedMode ? profile.skills : place.skills,
    place.province,
  );

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] lg:sticky lg:top-20">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl text-[17px] font-extrabold tracking-tight"
            style={{ backgroundColor: place.avatarBg, color: place.avatarFg }}
          >
            {place.mono}
          </div>
          <div>
            {place.tier === 1 ? (
              <span className="badge-verified inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ยืนยันจากฐานข้อมูลฝึกงานคณะฯ ปี {place.latestYear ?? 2568}
              </span>
            ) : (
              <span className="badge-cobalt inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold">
                {place.source ?? 'ประกาศรับฝึกงานภายนอก'}
              </span>
            )}
            <h2 className="mt-1.5 text-xl font-bold leading-snug tracking-tight text-[var(--ink)]">
              {place.name}
            </h2>
            {(place.org || place.role) && (
              <p className="mt-0.5 text-sm font-medium text-[var(--ink-2)]">
                {place.org ?? place.role}
              </p>
            )}
          </div>
        </div>

        {!isBlockedByOther && (
          <button
            type="button"
            data-saved={status ? 'true' : 'false'}
            onClick={() => onToggleBookmark(place)}
            className="btn-bookmark"
            aria-label={status ? 'ยกเลิกการบันทึกสถานที่นี้' : 'บันทึกสถานที่นี้'}
            title={status ? 'ยกเลิกการบันทึก' : 'บันทึกไว้ดูภายหลัง'}
          >
            <Bookmark
              className="h-[17px] w-[17px]"
              fill={status ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {/* Meta Pills */}
      <div className="mt-3.5 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)]">
          <MapPin className="h-3.5 w-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          {formatProvinceLabel(place.province)}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)]">
          <Briefcase className="h-3.5 w-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          {place.mode}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)]">
          <Wallet className="h-3.5 w-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          {place.allowance}
        </span>
        {place.deadline && (
          <span className="badge-amber inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold">
            {place.deadline}
          </span>
        )}
      </div>

      {/* Primary Action Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-y border-[var(--border)] py-4">
        {isAppliedHere && activeApp ? (
          <Link href="/applications" className="btn-brand">
            <FileText className="h-4 w-4" aria-hidden="true" />
            ดูสถานะใบสมัครที่นี่ (รอบที่ {activeApp.roundNumber})
          </Link>
        ) : isBlockedByOther ? (
          <button
            type="button"
            disabled
            className="btn-outline cursor-not-allowed !opacity-65"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            ยื่นสมัครได้ครั้งละ 1 แห่ง
          </button>
        ) : (
          <Link
            href={`/applications?org=${encodeURIComponent(place.id)}`}
            className="btn-brand"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            ยื่นใบสมัครฝึกงานที่นี่
          </Link>
        )}
        {!isBlockedByOther && (
          <>
            <Link href="/resume" className="btn-outline">
              <FileText className="h-4 w-4" aria-hidden="true" />
              เปิดเรซูเม่ A4
            </Link>
            {place.tier === 2 && place.applyUrl && (
              <a
                href={place.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline"
              >
                ดูประกาศต้นทาง
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </>
        )}
      </div>

      {isBlockedByOther && activeApp && (
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-4 py-3 text-xs text-[var(--amber-text)]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">ไม่สามารถยื่นสมัครที่อื่นเพิ่มได้ในขณะนี้ (จำกัดครั้งละ 1 แห่ง)</p>
              <p className="mt-0.5 leading-relaxed opacity-90">
                คุณได้ยื่นใบสมัครไว้ที่ <strong>&ldquo;{activeApp.organizationName}&rdquo;</strong> (สถานะ: {DOC_STATUS_META[activeApp.status].label}) หากสถานประกอบการปฏิเสธ ระบบจึงจะปลดล็อกให้เลือกยื่นที่ใหม่ในรอบถัดไปได้
              </p>
            </div>
          </div>
          <Link href="/applications" className="inline-flex shrink-0 items-center gap-1 font-bold hover:underline">
            ไปยังใบสมัครปัจจุบันของคุณ
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {status && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[var(--ink-2)]">สถานะของคุณ (ซิงก์อัตโนมัติจากหน้าใบสมัคร):</span>
          <span className={`rounded-md px-2.5 py-0.5 font-bold ${status === 'accepted' ? 'badge-verified' : status === 'rejected' ? 'badge-danger' : 'badge-cobalt'}`}>
            {READONLY_STATUS_LABEL[status]}
          </span>
        </div>
      )}

      {/* Match Reasons Strip (Match Mode Only, Zero % Display) */}
      {isMatchedMode && evaluation.reasons.length > 0 && (
        <section className="mt-5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/55 px-4 py-3">
          <h3 className="text-xs font-bold text-[var(--accent)]">เหตุผลที่แนะนำสำหรับคุณ</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {evaluation.reasons.map((reason) => (
              <span
                key={reason}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
              >
                <Check className="h-3 w-3 shrink-0 text-[var(--verified-text)]" aria-hidden="true" />
                {reason}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Description */}
      <section className="mt-5">
        <h3 className="text-sm font-bold text-[var(--ink)]">รายละเอียดลักษณะงาน</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-2)]">
          {place.description}
        </p>
      </section>

      {/* Skill Match Checklist (or neutral skills list in browse-only mode) */}
      <section className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--ink)]">
            {isMatchedMode ? 'เทียบทักษะของคุณกับหน่วยงานนี้' : 'ทักษะที่หน่วยงานนี้ใช้งาน'}
          </h3>
          {isMatchedMode ? (
            <span className="text-xs font-bold text-[var(--accent)]">
              ตรงกัน {evaluation.matchedSkills.length} จาก {place.skills.length} รายการ
            </span>
          ) : (
            <Link
              href="/profile"
              className="text-xs font-bold text-[var(--accent)] hover:underline"
            >
              เทียบกับทักษะของฉัน (แก้โปรไฟล์)
            </Link>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {place.skills.map((skill) => {
            if (!isMatchedMode) {
              return (
                <span
                  key={skill}
                  className="badge-neutral inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium"
                >
                  {skill}
                </span>
              );
            }
            const matched = evaluation.matchedSkills.includes(skill);
            if (matched) {
              return (
                <span
                  key={skill}
                  className="badge-verified inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {skill}
                </span>
              );
            }
            if (isBlockedByOther) {
              return (
                <span
                  key={skill}
                  className="badge-neutral inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium"
                >
                  {skill}
                </span>
              );
            }
            return (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)]"
              >
                <span>{skill}</span>
                <button
                  type="button"
                  onClick={() => onAddSkill(skill)}
                  className="inline-flex items-center gap-0.5 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  เพิ่ม
                </button>
              </span>
            );
          })}
        </div>
      </section>

      {/* Organization Info Summary Grid (balances detail pane with real DB fields) */}
      <section className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
        <h3 className="text-xs font-bold text-[var(--ink)]">ข้อมูลหน่วยงานและเงื่อนไขการฝึก</h3>
        <dl className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
          <div><dt className="text-[11px] font-medium text-[var(--ink-3)]">แผนก / ตำแหน่ง</dt><dd className="font-semibold text-[var(--ink)]">{place.department || place.role || 'สอบถามหน่วยงาน'}</dd></div>
          <div><dt className="text-[11px] font-medium text-[var(--ink-3)]">สาขาวิชาที่รับ</dt><dd className="font-semibold text-[var(--ink)]">{place.majors.join(', ') || '-'}</dd></div>
          <div><dt className="text-[11px] font-medium text-[var(--ink-3)]">พื้นที่ / รูปแบบ</dt><dd className="font-semibold text-[var(--ink)]">{formatProvinceLabel(place.province)} · {place.mode}</dd></div>
          <div><dt className="text-[11px] font-medium text-[var(--ink-3)]">สวัสดิการ / เบี้ยเลี้ยง</dt><dd className="font-semibold text-[var(--ink)]">{place.allowance}</dd></div>
          {place.address && <div className="sm:col-span-2"><dt className="text-[11px] font-medium text-[var(--ink-3)]">ที่ตั้งหน่วยงาน</dt><dd className="font-semibold text-[var(--ink)]">{place.address}</dd></div>}
        </dl>
      </section>

      {/* Senior Reviews (Tier 1) or Deep-Link Fallback (Tier 2) */}
      {place.tier === 1 && place.reviews && place.reviews.length > 0 ? (
        <section className="mt-5">
          <h3 className="text-sm font-bold text-[var(--ink)]">
            รีวิวจากนักศึกษาที่เคยไปฝึก ({place.seniorCount ?? place.reviews.length} คน)
          </h3>
          <div className="mt-2 space-y-2.5">
            {place.reviews.map((review, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4"
              >
                <p className="text-sm leading-relaxed text-[var(--ink)]">
                  &ldquo;{review.quote}&rdquo;
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {review.tags.map((tag) => (
                    <span
                      key={tag}
                      className="badge-verified rounded-md px-2 py-0.5 text-[11px] font-semibold"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[var(--ink-3)]">
                  {review.author} (ปี {review.academicYear})
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : !isBlockedByOther ? (
        <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4">
          <div>
            <p className="text-xs font-bold text-[var(--ink)]">
              ค้นหาประกาศเพิ่มเติมจากเว็บหางานชั้นนำ
            </p>
            <p className="text-xs text-[var(--ink-2)]">
              เปิดค้นหาด้วยสาขา{profile.major}และทักษะของคุณทันที
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {externalLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline !h-8 !px-3 !text-xs"
              >
                {link.label}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

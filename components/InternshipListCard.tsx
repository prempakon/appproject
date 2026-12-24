import React from 'react';
import { Bookmark, MapPin, Wallet } from 'lucide-react';
import {
  formatProvinceLabel,
  type InternshipPlace,
  type InternshipStatus,
  type MatchEvaluation,
} from '@/lib/internshipMatching';

const STATUS_SHORT: Record<InternshipStatus, string> = {
  saved: 'สนใจ',
  applied: 'ยื่นแล้ว',
  interview: 'สัมภาษณ์',
  accepted: 'ได้แล้ว',
  rejected: 'ไม่ผ่าน',
};

interface InternshipListCardProps {
  place: InternshipPlace;
  evaluation: MatchEvaluation;
  isMatchedMode: boolean;
  selected: boolean;
  status?: InternshipStatus;
  bookmarkDisabled?: boolean;
  onSelect: () => void;
  onToggleBookmark: (event: React.MouseEvent) => void;
}

export function InternshipListCard({
  place,
  evaluation,
  isMatchedMode,
  selected,
  status,
  bookmarkDisabled = false,
  onSelect,
  onToggleBookmark,
}: InternshipListCardProps) {
  return (
    <article
      onClick={onSelect}
      className={`cursor-pointer rounded-2xl border bg-[var(--bg-surface)] p-4 transition-all ${
        selected
          ? 'border-[var(--accent)] shadow-[0_0_0_1px_var(--accent),var(--shadow-sm)]'
          : 'border-[var(--border)] shadow-[var(--shadow-xs)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)]'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
          style={{ backgroundColor: place.avatarBg, color: place.avatarFg }}
        >
          {place.mono}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold leading-snug text-[var(--ink)]">{place.name}</h2>
          <p className="mt-0.5 truncate text-xs text-[var(--ink-2)]">{place.org ?? place.role}</p>
        </div>
        {!bookmarkDisabled && (
          <button
            type="button"
            data-saved={status ? 'true' : 'false'}
            onClick={onToggleBookmark}
            className="btn-bookmark"
            aria-label={status ? 'ยกเลิกบันทึก' : 'บันทึกสนใจ'}
          >
            <Bookmark className="h-4 w-4" fill={status ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {place.tier === 1 ? (
          <span className="badge-verified rounded-md px-2 py-0.5 text-[11px] font-semibold">
            เคยรับ นศ.คณะฯ {place.seniorCount ?? 1} คน
          </span>
        ) : (
          <span className="badge-cobalt rounded-md px-2 py-0.5 text-[11px] font-semibold">
            {place.deadline ?? 'เปิดรับสมัคร'}
          </span>
        )}
        <span className="badge-neutral rounded-md px-2 py-0.5 text-[11px] font-medium">
          {isMatchedMode
            ? `ทักษะตรง ${evaluation.matchedSkills.length}/${place.skills.length} รายการ`
            : `ใช้ทักษะ ${place.skills.length} รายการ`}
        </span>
        {status && (
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
              status === 'accepted' ? 'badge-verified' : 'badge-amber'
            }`}
          >
            {STATUS_SHORT[status]}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs text-[var(--ink-2)]">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          {formatProvinceLabel(place.province, true)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Wallet className="h-3.5 w-3.5 text-[var(--ink-3)]" aria-hidden="true" />
          {place.allowance}
        </span>
      </div>
    </article>
  );
}

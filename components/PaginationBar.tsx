'use client';

import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  onPageChange,
}: PaginationBarProps) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs shadow-[var(--shadow-xs)]">
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className="btn-outline !h-8 !px-2.5 !text-xs disabled:opacity-40"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        ก่อนหน้า
      </button>
      <span className="font-semibold tabular-nums text-[var(--ink-2)]">
        หน้า {currentPage} / {totalPages} · {totalItems} แห่ง
      </span>
      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        className="btn-outline !h-8 !px-2.5 !text-xs disabled:opacity-40"
      >
        ถัดไป
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

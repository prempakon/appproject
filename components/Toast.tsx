'use client';

import React from 'react';

interface ToastProps {
  message: string | null;
  tone?: 'default' | 'success';
}

export function Toast({ message, tone = 'default' }: ToastProps) {
  if (!message) return null;
  const cls =
    tone === 'success'
      ? 'fixed bottom-6 right-6 z-50 rounded-xl border border-[var(--verified-border)] bg-[var(--verified-bg)] px-4 py-3 text-xs font-bold text-[var(--verified-text)] shadow-[var(--shadow-md)]'
      : 'fixed bottom-6 right-6 z-50 rounded-xl bg-[var(--primary-ink)] px-4 py-2.5 text-xs font-bold text-[var(--primary-ink-fg)] shadow-[var(--shadow-md)]';

  return (
    <div role="status" data-print-hide className={cls}>
      {tone === 'success' ? `✓ ${message}` : message}
    </div>
  );
}

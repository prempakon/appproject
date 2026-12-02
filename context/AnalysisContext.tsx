'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

export type AnalysisStatus = 'idle' | 'analyzing' | 'completed' | 'error';

// The /api/analyze payload shape is owned by the route; consumers already
// treat it dynamically, so keep the boundary loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnalyzeResultPayload = any;

export interface AnalysisContextValue {
  status: AnalysisStatus;
  progressLabel: string;
  latestResult: unknown;
  completedSummary: string | null;
  errorMessage: string | null;
  /**
   * POSTs FormData to /api/analyze WITHOUT an AbortController — the request
   * keeps running even if the calling page unmounts during navigation.
   * Resolves with the parsed JSON payload; rejects with an Error whose
   * message is safe to show the user.
   */
  startAnalysis: (
    formData: FormData,
    accessToken?: string | null,
    progressLabel?: string,
    options?: { autoComplete?: boolean },
  ) => Promise<AnalyzeResultPayload>;
  notifyCompleted: (summary?: string | null) => void;
  dismissBanner: () => void;
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null);

const DEFAULT_LABEL = 'กำลังวิเคราะห์เอกสารพอร์ตด้วย AI...';

export function AnalysisProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = useState<AnalysisStatus>('idle');
  const [progressLabel, setProgressLabel] = useState(DEFAULT_LABEL);
  const [latestResult, setLatestResult] = useState<unknown>(null);
  const [completedSummary, setCompletedSummary] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startAnalysis = useCallback(
    async (
      formData: FormData,
      accessToken?: string | null,
      label?: string,
      options?: { autoComplete?: boolean },
    ): Promise<AnalyzeResultPayload> => {
      setStatus('analyzing');
      setCompletedSummary(null);
      setProgressLabel(label ?? DEFAULT_LABEL);
      setErrorMessage(null);
      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
          error?: string;
          detail?: string;
        };
        if (res.status === 413) {
          throw new Error('ไฟล์รวมใหญ่เกินไป ลองลดจำนวนไฟล์ต่อรอบแล้วลองใหม่');
        }
        if (!res.ok) {
          if (data.detail) console.error('AI analyze detail:', data.detail);
          throw new Error(data.error || `AI วิเคราะห์ไม่สำเร็จ (HTTP ${res.status})`);
        }
        setLatestResult(data);
        if (options?.autoComplete !== false) {
          setStatus('completed');
          setProgressLabel(DEFAULT_LABEL);
        }
        return data;
      } catch (err) {
        const message =
          err instanceof Error && err.message ? err.message : 'AI วิเคราะห์ไม่สำเร็จ ลองใหม่อีกครั้ง';
        setErrorMessage(message);
        setStatus('error');
        throw err instanceof Error ? err : new Error(message);
      }
    },
    [],
  );

  const notifyCompleted = useCallback((summary?: string | null) => {
    setCompletedSummary(summary?.trim() ? summary.trim() : null);
    setErrorMessage(null);
    setProgressLabel(DEFAULT_LABEL);
    setStatus('completed');
  }, []);

  const dismissBanner = useCallback(() => {
    setStatus('idle');
    setCompletedSummary(null);
    setErrorMessage(null);
    setProgressLabel(DEFAULT_LABEL);
  }, []);

  const value = useMemo<AnalysisContextValue>(
    () => ({
      status,
      progressLabel,
      latestResult,
      completedSummary,
      errorMessage,
      startAnalysis,
      notifyCompleted,
      dismissBanner,
    }),
    [status, progressLabel, latestResult, completedSummary, errorMessage, startAnalysis, notifyCompleted, dismissBanner],
  );

  const onOtherRoute = pathname !== '/main';

  return (
    <AnalysisContext.Provider value={value}>
      {children}

      {/* Global floating notification toast */}
      {status !== 'idle' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 z-[80] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 sm:right-6"
        >
          {status === 'analyzing' && onOtherRoute && (
            <div className="flex items-start gap-3 rounded-2xl border border-[#EBC7B2] bg-white/95 px-4 py-3.5 shadow-[0_18px_40px_rgba(15,23,42,0.14)] backdrop-blur-md">
              <span className="mt-0.5 h-5 w-5 flex-shrink-0 animate-spin rounded-full border-2 border-rose-200 border-t-[#D91B5C]" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-zinc-900">{progressLabel}</p>
                <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
                  กำลังวิเคราะห์เบื้องหลัง — ระบบจะแจ้งเตือนทันทีเมื่อเสร็จสมบูรณ์
                </p>
                <Link
                  href="/main"
                  className="mt-1.5 inline-block text-[11px] font-extrabold text-[#BE185D] hover:underline"
                >
                  กลับไปที่หน้าวิเคราะห์ →
                </Link>
              </div>
            </div>
          )}

          {status === 'completed' && (
            <div className="rounded-2xl border border-emerald-200 bg-white/95 p-4 shadow-[0_20px_48px_rgba(6,95,70,0.18)] backdrop-blur-md">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                    <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 011.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z" clipRule="evenodd" />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-zinc-900">วิเคราะห์พอร์ตเสร็จสมบูรณ์!</p>
                  <p className="mt-0.5 truncate text-xs font-medium text-zinc-600">
                    {completedSummary
                      ? `สายงานแนะนำ: ${completedSummary}`
                      : 'AI สรุปทักษะและสายอาชีพของคุณเรียบร้อยแล้ว'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={dismissBanner}
                  aria-label="ปิดการแจ้งเตือน"
                  className="flex-shrink-0 rounded-full p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                  </svg>
                </button>
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-extrabold text-zinc-600 transition-colors hover:bg-zinc-50"
                >
                  ปิดแจ้งเตือน
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismissBanner();
                    if (pathname === '/main') {
                      window.dispatchEvent(new CustomEvent('open-latest-analysis-modal'));
                    } else {
                      router.push('/main?openResult=1');
                    }
                  }}
                  className="rounded-full bg-[#141418] px-4 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#27272F]"
                >
                  ดูผลลัพธ์ →
                </button>
              </div>
            </div>
          )}

          {status === 'error' && onOtherRoute && (
            <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-white/95 px-4 py-3.5 shadow-[0_18px_40px_rgba(185,28,28,0.15)] backdrop-blur-md">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
                !
              </span>
              <p className="min-w-0 flex-1 truncate text-xs font-extrabold text-red-700" title={errorMessage ?? ''}>
                {errorMessage ?? 'AI วิเคราะห์ไม่สำเร็จ'}
              </p>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="ปิดการแจ้งเตือน"
                className="flex-shrink-0 rounded-full border border-red-200 px-2.5 py-1 text-[11px] font-extrabold text-red-700 transition-colors hover:bg-red-50"
              >
                ปิด
              </button>
            </div>
          )}
        </div>
      )}
    </AnalysisContext.Provider>
  );
}

export function useAnalysis(): AnalysisContextValue {
  const ctx = useContext(AnalysisContext);
  if (!ctx) {
    throw new Error('useAnalysis must be used within <AnalysisProvider>');
  }
  return ctx;
}

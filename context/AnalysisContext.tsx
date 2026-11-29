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
  ) => Promise<AnalyzeResultPayload>;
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startAnalysis = useCallback(
    async (
      formData: FormData,
      accessToken?: string | null,
      label?: string,
    ): Promise<AnalyzeResultPayload> => {
      setStatus('analyzing');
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
        setStatus('completed');
        setProgressLabel(DEFAULT_LABEL);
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

  const dismissBanner = useCallback(() => {
    setStatus('idle');
    setErrorMessage(null);
    setProgressLabel(DEFAULT_LABEL);
  }, []);

  const value = useMemo<AnalysisContextValue>(
    () => ({ status, progressLabel, latestResult, errorMessage, startAnalysis, dismissBanner }),
    [status, progressLabel, latestResult, errorMessage, startAnalysis, dismissBanner],
  );

  const onOtherRoute = pathname !== '/main';

  return (
    <AnalysisContext.Provider value={value}>
      {children}

      {/* Global floating status pill — visible on every route */}
      {status !== 'idle' && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2">
          {status === 'analyzing' && (
            <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-white/95 px-4 py-3 shadow-xl shadow-blue-900/10 backdrop-blur">
              <span className="h-5 w-5 flex-shrink-0 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-800">{progressLabel}</p>
                <p className="text-[10px] font-bold text-slate-400">เปลี่ยนไปดูหน้าอื่นได้ — วิเคราะห์ต่อเนื่องเบื้องหลัง</p>
                {onOtherRoute && (
                  <Link
                    href="/main"
                    className="mt-1 inline-block text-[10px] font-extrabold text-blue-600 hover:underline"
                  >
                    กลับไปที่หน้าวิเคราะห์ →
                  </Link>
                )}
              </div>
            </div>
          )}

          {status === 'completed' && (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/95 px-4 py-3 shadow-xl shadow-emerald-900/10 backdrop-blur">
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                  <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 011.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z" clipRule="evenodd" />
                </svg>
              </span>
              <p className="min-w-0 flex-1 text-xs font-extrabold text-emerald-800">วิเคราะห์พอร์ตเสร็จสมบูรณ์!</p>
              <button
                type="button"
                onClick={() => {
                  dismissBanner();
                  router.push('/main');
                }}
                className="flex-shrink-0 rounded-full bg-emerald-600 px-3 py-1.5 text-[10px] font-extrabold text-white transition-colors hover:bg-emerald-700"
              >
                ดูผลลัพธ์ →
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="ปิด"
                className="flex-shrink-0 rounded-full px-1.5 py-0.5 text-sm font-black text-emerald-700/60 transition-colors hover:text-emerald-800"
              >
                ×
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/95 px-4 py-3 shadow-xl shadow-red-900/10 backdrop-blur">
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                  <path fillRule="evenodd" d="M8.5 2.5a1 1 0 011 0l6.5 11a1 1 0 01-.9 1.5H3.9a1 1 0 01-.9-1.5l6.5-11zM10 7a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 7zm0 7a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                </svg>
              </span>
              <p className="min-w-0 flex-1 truncate text-xs font-extrabold text-red-700" title={errorMessage ?? ''}>
                {errorMessage ?? 'AI วิเคราะห์ไม่สำเร็จ'}
              </p>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="ปิด"
                className="flex-shrink-0 rounded-full px-1.5 py-0.5 text-sm font-black text-red-700/60 transition-colors hover:text-red-800"
              >
                ×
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

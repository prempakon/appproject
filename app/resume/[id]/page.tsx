'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ResumePreview from '../../components/ResumePreview';
import { loadResumeById, publicResumeData } from '@/lib/resume';
import { downloadElementAsPdf } from '@/lib/pdf';
import type { ResumeData } from '@/lib/platform.types';

export default function ResumeByIdPage() {
  return (
    <Suspense fallback={<ResumeLoading />}>
      <ResumeByIdViewer />
    </Suspense>
  );
}

function ResumeLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-mesh p-6">
      <div className="text-center">
        <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="text-sm font-bold text-slate-500">กำลังโหลดเรซูเม่...</p>
      </div>
    </main>
  );
}

function ResumeByIdViewer() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const [data, setData] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const resume = await loadResumeById(id);
        if (!resume) {
          if (!cancelled) setError('ไม่พบเรซูเม่นี้ หรือเจ้าของโปรไฟล์ปิดการเปิดเผยข้อมูลสาธารณะไว้');
        } else if (!cancelled) {
          setData(publicResumeData(resume));
        }
      } catch {
        if (!cancelled) setError('เปิดเรซูเม่ไม่สำเร็จ กรุณาลองใหม่');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handlePdf = async () => {
    if (!previewRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadElementAsPdf(
        previewRef.current,
        `resume-${(data?.fullName || 'lru-student').replace(/\s+/g, '-')}.pdf`,
      );
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) return <ResumeLoading />;

  return (
    <div className="min-h-screen bg-mesh text-slate-800">
      <main className="mx-auto max-w-5xl px-4 py-8 md:px-8">
        {data && (
          <div data-print-hide className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-extrabold text-slate-600">แฟ้มสะสมผลงานและเรซูเม่สาธารณะ</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
              >
                พิมพ์
              </button>
              <button
                type="button"
                onClick={() => void handlePdf()}
                disabled={pdfBusy}
                className="rounded-full bg-[#141418] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#27272F] disabled:opacity-60"
              >
                {pdfBusy ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}
              </button>
            </div>
          </div>
        )}

        {error ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-black text-slate-900">ไม่สามารถเปิดเรซูเม่ได้</h1>
            <p className="mt-2 text-sm font-medium text-slate-500">{error}</p>
            <Link
              href="/resume"
              className="mt-6 inline-block rounded-full bg-[#141418] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#27272F]"
            >
              สร้างเรซูเม่ของคุณ
            </Link>
          </div>
        ) : data ? (
          <>
            <div ref={previewRef}>
              <ResumePreview data={data} />
            </div>
            <p className="mt-6 text-center text-[11px] font-bold text-slate-500">
              เรซูเม่นี้เผยแพร่ผ่าน LRU Portfolio · แสดงเฉพาะข้อมูลที่เจ้าของอนุญาตให้เปิดเผย
            </p>
          </>
        ) : null}
      </main>
    </div>
  );
}

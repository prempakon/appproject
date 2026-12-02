'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResultModal from '../components/ResultModal';
import { AcademicSummaryPanel } from '@/components/AcademicSummaryPanel';
import { PortfolioInspectModal } from '@/components/PortfolioInspectModal';
import { WARM_CARD_SURFACE } from '@/components/WarmRibbonAccent';
import { requireAdvisorSession } from '@/lib/auth';
import {
  listAdvisorDashboardData,
  type StudentAnalysisHistoryItem,
  type StudentOverviewRow,
} from '@/lib/advisorData';

export default function AdvisorPage() {
  const router = useRouter();
  const [advisorName, setAdvisorName] = useState('');
  const [advisees, setAdvisees] = useState<StudentOverviewRow[]>([]);
  const [analyzedIds, setAnalyzedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [majorFilter, setMajorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'analyzed' | 'pending'>('all');

  const [viewing, setViewing] = useState<StudentOverviewRow | null>(null);
  const [historyDetail, setHistoryDetail] = useState<StudentAnalysisHistoryItem | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const session = await requireAdvisorSession();
        if (!active) return;
        if (!session) {
          router.replace('/login');
          return;
        }
        setAdvisorName(session.profile.name || session.profile.email);

        const data = await listAdvisorDashboardData(session.userId);
        if (!active) return;
        setAdvisees(data.advisees);
        setAnalyzedIds(data.analyzedIds);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'โหลดข้อมูลอาจารย์ที่ปรึกษาไม่สำเร็จ');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [router]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return advisees.filter((row) => {
      const maj = row.major && row.major.trim() && row.major !== '-' ? row.major.trim() : 'ยังไม่ระบุสาขา/สายงาน';
      if (majorFilter !== 'all' && maj !== majorFilter) return false;
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!kw) return true;
      return (
        row.name.toLowerCase().includes(kw) ||
        row.id.toLowerCase().includes(kw) ||
        row.email.toLowerCase().includes(kw) ||
        (row.major ?? '').toLowerCase().includes(kw) ||
        row.careerTh.toLowerCase().includes(kw)
      );
    });
  }, [advisees, majorFilter, statusFilter, search]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-mesh p-6">
        <p className="animate-pulse text-sm font-bold text-slate-600">กำลังโหลดข้อมูลนักศึกษาในความรับผิดชอบ...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-mesh text-slate-900">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 md:px-8">
        <header className={`rounded-3xl p-6 sm:p-7 ${WARM_CARD_SURFACE}`}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            อาจารย์ที่ปรึกษา (Advisor)
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            สวัสดี, {advisorName}
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-600">
            ติดตามแฟ้มสะสมผลงาน ผลการวิเคราะห์ทักษะ AI สายอาชีพแนะนำ ประวัติย้อนหลัง และส่งออกรายงาน PDF ของนักศึกษาในความรับผิดชอบ
          </p>
        </header>

        {error && (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
            ⚠ {error}
          </p>
        )}

        <AcademicSummaryPanel
          title="สรุปผลงานและทักษะนักศึกษาในความรับผิดชอบ"
          subtitle="ภาพรวมความก้าวหน้า ทักษะเด่น และสายอาชีพที่ AI แนะนำ พร้อมปุ่มส่งออกรายงานสรุป PDF"
          rows={advisees}
          selectedMajor={majorFilter}
          onSelectMajor={setMajorFilter}
          pdfFilenamePrefix="advisor-advisees-report"
        />

        <section className={`space-y-4 rounded-3xl p-6 ${WARM_CARD_SURFACE}`}>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black text-slate-900">รายชื่อนักศึกษาในความรับผิดชอบ</h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                พบ {filtered.length} คน จากทั้งหมด {advisees.length} คน
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ รหัส อีเมล สาขา หรือสายอาชีพ..."
                className="w-full rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold outline-none focus:border-blue-500 sm:w-72"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'analyzed' | 'pending')}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="all">ทุกสถานะวิเคราะห์</option>
                <option value="analyzed">วิเคราะห์แล้ว</option>
                <option value="pending">รอวิเคราะห์</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
              <p className="text-sm font-extrabold text-slate-700">
                {advisees.length === 0
                  ? 'ยังไม่มีรายชื่อนักศึกษาที่ผูกกับบัญชีอาจารย์ที่ปรึกษานี้'
                  : 'ไม่พบนักศึกษาที่ตรงกับคำค้นหา'}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                ผู้ดูแลระบบสามารถกำหนดอาจารย์ที่ปรึกษาให้นักศึกษาได้ที่หน้าจัดการผู้ใช้ (/admin)
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-slate-100 bg-slate-50">
                    <tr>
                      <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">รหัส / นักศึกษา</th>
                      <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">สาขาวิชา / สายงาน</th>
                      <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">ผลงานในคลัง</th>
                      <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">สายอาชีพแนะนำ & ทักษะ</th>
                      <th className="px-5 py-3.5 text-xs font-extrabold text-slate-500">การดำเนินการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((student) => (
                      <tr key={student.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="text-sm font-extrabold text-slate-900">{student.name}</p>
                          <p className="text-xs text-slate-400">{student.id} · {student.email}</p>
                        </td>
                        <td className="px-5 py-4 text-xs font-bold text-slate-700">
                          {student.major || '-'}
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold text-slate-700">
                          {student.files} รายการ · อัปเดต {student.latestUpload}
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <p className="font-bold text-slate-800">{student.careerTh}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {student.skills.slice(0, 3).map((sk) => (
                              <span key={sk} className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                {sk}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setViewing(student)}
                            className="rounded-full bg-[#141418] px-4 py-2 text-xs font-extrabold text-white transition-all hover:bg-[#27272F] active:scale-95"
                          >
                            ดูพอร์ต / ส่งออก PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      <PortfolioInspectModal
        student={viewing}
        analyzedIds={analyzedIds}
        onClose={() => setViewing(null)}
        onSelectHistory={(item) => setHistoryDetail(item)}
      />

      {historyDetail && (
        <ResultModal
          isOpen
          onClose={() => setHistoryDetail(null)}
          files={[new File([''], historyDetail.portfolioTitle, { type: 'image/jpeg' })]}
          analyzedAt={historyDetail.analyzedLabel}
          analysis={{
            skills: historyDetail.skills,
            career: historyDetail.career,
            accuracy: historyDetail.accuracy,
            technical: historyDetail.technical,
            soft: historyDetail.soft,
            management: historyDetail.management,
            recommendations: historyDetail.recommendations,
            warnings: historyDetail.warnings,
            rawInput: historyDetail.rawInput,
            textWarning: null,
          }}
        />
      )}
    </main>
  );
}

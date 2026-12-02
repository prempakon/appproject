'use client';

import React, { useMemo, useRef, useState } from 'react';
import { downloadElementAsPdf } from '@/lib/pdf';
import type { StudentOverviewRow } from '@/lib/advisorData';
import { WARM_CARD_SURFACE } from './WarmRibbonAccent';

interface AcademicSummaryPanelProps {
  title: string;
  subtitle: string;
  rows: StudentOverviewRow[];
  selectedMajor: string;
  onSelectMajor: (major: string) => void;
  pdfFilenamePrefix?: string;
}

export function AcademicSummaryPanel({
  title,
  subtitle,
  rows,
  selectedMajor,
  onSelectMajor,
  pdfFilenamePrefix = 'lru-portfolio-summary',
}: AcademicSummaryPanelProps) {
  const reportRef = useRef<HTMLDivElement | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const memberRows = useMemo(() => rows.filter((r) => r.role === 'student'), [rows]);

  const availableMajors = useMemo(() => {
    const names = new Set<string>();
    for (const r of memberRows) {
      if (r.major && r.major.trim() && r.major !== '-') {
        names.add(r.major.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'th'));
  }, [memberRows]);

  const scopedRows = useMemo(() => {
    return memberRows.filter((r) => {
      const maj = r.major && r.major.trim() && r.major !== '-' ? r.major.trim() : 'ยังไม่ระบุสาขา/สายงาน';
      if (selectedMajor !== 'all' && maj !== selectedMajor) return false;
      return true;
    });
  }, [memberRows, selectedMajor]);

  const stats = useMemo(() => {
    const totalMembers = scopedRows.length;
    const totalPortfolios = scopedRows.reduce((sum, r) => sum + r.files, 0);
    const analyzedRows = scopedRows.filter((r) => r.status === 'analyzed' && r.latestAnalysis);
    const avgTech =
      analyzedRows.length > 0
        ? Math.round(
            analyzedRows.reduce((s, r) => s + (r.latestAnalysis?.technical ?? 0), 0) /
              analyzedRows.length,
          )
        : 0;
    const avgSoft =
      analyzedRows.length > 0
        ? Math.round(
            analyzedRows.reduce((s, r) => s + (r.latestAnalysis?.soft ?? 0), 0) /
              analyzedRows.length,
          )
        : 0;
    const avgMgmt =
      analyzedRows.length > 0
        ? Math.round(
            analyzedRows.reduce((s, r) => s + (r.latestAnalysis?.management ?? 0), 0) /
              analyzedRows.length,
          )
        : 0;

    const byMajorMap = new Map<string, { count: number; files: number; analyzed: number }>();
    const byStatusMap = new Map<string, number>();
    const careerMap = new Map<string, number>();
    const skillMap = new Map<string, number>();

    for (const r of scopedRows) {
      const maj = r.major && r.major.trim() && r.major !== '-' ? r.major.trim() : 'ยังไม่ระบุสาขา/สายงาน';
      const mEntry = byMajorMap.get(maj) ?? { count: 0, files: 0, analyzed: 0 };
      mEntry.count += 1;
      mEntry.files += r.files;
      if (r.status === 'analyzed') mEntry.analyzed += 1;
      byMajorMap.set(maj, mEntry);

      const uStatus = r.userStatus || 'ไม่ระบุกลุ่มผู้ใช้';
      byStatusMap.set(uStatus, (byStatusMap.get(uStatus) ?? 0) + 1);

      if (r.careerTh && r.careerTh !== '-') {
        careerMap.set(r.careerTh, (careerMap.get(r.careerTh) ?? 0) + 1);
      }
      for (const sk of r.skills) {
        if (sk) skillMap.set(sk, (skillMap.get(sk) ?? 0) + 1);
      }
    }

    return {
      totalMembers,
      totalPortfolios,
      analyzedCount: analyzedRows.length,
      avgTech,
      avgSoft,
      avgMgmt,
      byMajor: Array.from(byMajorMap.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      byStatus: Array.from(byStatusMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      topCareers: Array.from(careerMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
      topSkills: Array.from(skillMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    };
  }, [scopedRows]);

  const handleExportPdf = async () => {
    if (!reportRef.current || pdfBusy) return;
    setPdfBusy(true);
    setPdfError(null);
    try {
      const dateTag = new Date().toISOString().slice(0, 10);
      await downloadElementAsPdf(reportRef.current, `${pdfFilenamePrefix}-${dateTag}.pdf`);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'ส่งออกไฟล์ PDF ไม่สำเร็จ');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <section ref={reportRef} className={`rounded-3xl p-6 sm:p-7 ${WARM_CARD_SURFACE}`}>
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            รายงานสรุปแดชบอร์ด
          </span>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900">{title}</h2>
          <p className="mt-1 text-xs font-medium text-slate-500">{subtitle}</p>
        </div>

        <div data-pdf-hide className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMajor}
            onChange={(e) => onSelectMajor(e.target.value)}
            aria-label="กรองตามสาขาวิชาหรือสายงาน"
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="all">ทุกสาขาวิชา / สายงาน</option>
            {availableMajors.map((maj) => (
              <option key={maj} value={maj}>
                {maj}
              </option>
            ))}
            <option value="ยังไม่ระบุสาขา/สายงาน">ยังไม่ระบุสาขา/สายงาน</option>
          </select>

          <button
            type="button"
            onClick={() => {
              void handleExportPdf();
            }}
            disabled={pdfBusy || stats.totalMembers === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#141418] px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition-all hover:bg-[#27272F] active:scale-95 disabled:opacity-50"
          >
            {pdfBusy ? 'กำลังสร้างไฟล์ PDF...' : 'ส่งออกรายงานสรุป PDF'}
          </button>
        </div>
      </div>

      {pdfError && (
        <p data-pdf-hide className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
          {pdfError}
        </p>
      )}

      {/* KPI Summary Cards */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
          <p className="text-[11px] font-bold text-slate-500">ผู้ใช้งานในขอบเขต</p>
          <p className="mt-1 text-2xl font-black text-slate-900">{stats.totalMembers} คน</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400">
            {selectedMajor === 'all' ? 'รวมทุกสาขาวิชา / สายงาน' : selectedMajor}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
          <p className="text-[11px] font-bold text-slate-500">ผลงานในแฟ้มสะสม</p>
          <p className="mt-1 text-2xl font-black text-slate-900">{stats.totalPortfolios} ชิ้น</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400">เอกสาร รูปภาพ และลิงก์</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
          <p className="text-[11px] font-bold text-slate-500">วิเคราะห์ด้วย AI แล้ว</p>
          <p className="mt-1 text-2xl font-black text-emerald-700">{stats.analyzedCount} คน</p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400">
            รอวิเคราะห์ {Math.max(0, stats.totalMembers - stats.analyzedCount)} คน
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
          <p className="text-[11px] font-bold text-slate-500">คะแนนทักษะเฉลี่ย</p>
          <p className="mt-1 text-lg font-black text-blue-600">
            เทคนิค {stats.avgTech}% · ทั่วไป {stats.avgSoft}%
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400">บริหารจัดการเฉลี่ย {stats.avgMgmt}%</p>
        </div>
      </div>

      {/* Breakdown Grid: Major/Specialization + Careers & Skills */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5">
          <h3 className="text-sm font-black text-slate-900">จำแนกตามสาขาวิชา / สายงาน</h3>
          {stats.byMajor.length === 0 ? (
            <p className="mt-3 text-xs font-medium text-slate-400">ยังไม่มีข้อมูลผู้ใช้งานในเงื่อนไขที่เลือก</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {stats.byMajor.map((maj) => {
                const pct = stats.totalMembers > 0 ? Math.round((maj.count / stats.totalMembers) * 100) : 0;
                return (
                  <div key={maj.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{maj.name}</span>
                      <span className="font-semibold text-slate-500">
                        {maj.count} คน · {maj.files} ผลงาน · วิเคราะห์ {maj.analyzed} คน
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#7E22CE] via-[#E11D48] to-[#F97316]"
                        style={{ width: `${Math.max(pct, 6)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {stats.byStatus.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[11px] font-extrabold text-slate-500">จำแนกตามกลุ่มสถานะผู้ใช้</p>
                  <div className="flex flex-wrap gap-1.5">
                    {stats.byStatus.map((s) => (
                      <span
                        key={s.name}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                      >
                        {s.name} ({s.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5">
          <h3 className="text-sm font-black text-slate-900">ผลการแนะนำสายอาชีพและทักษะเด่น</h3>
          {stats.topCareers.length === 0 ? (
            <p className="mt-3 text-xs font-medium text-slate-400">ยังไม่มีผลการวิเคราะห์สายอาชีพจาก AI</p>
          ) : (
            <div className="mt-3 space-y-2">
              {stats.topCareers.map((c) => (
                <div key={c.name} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-bold text-slate-800">{c.name}</span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-extrabold text-blue-700">
                    {c.count} คน
                  </span>
                </div>
              ))}
            </div>
          )}

          {stats.topSkills.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-extrabold text-slate-500">ทักษะที่ตรวจพบมากที่สุด</p>
              <div className="flex flex-wrap gap-1.5">
                {stats.topSkills.map((sk) => (
                  <span
                    key={sk.name}
                    className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700"
                  >
                    {sk.name} · {sk.count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

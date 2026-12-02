'use client';

import React, { useRef, useState } from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { downloadElementAsPdf } from '@/lib/pdf';
import { PORTFOLIO_CATEGORY_OPTIONS, type PortfolioCategory } from '@/lib/portfolio';
import {
  deletePortfolioItemAny,
  updatePortfolioMetadata,
  type StudentAnalysisHistoryItem,
  type StudentOverviewRow,
  type StudentPortfolioFile,
} from '@/lib/advisorData';

const PRIVATE_DOC_RE =
  /กยศ|student\s*loan|บัตรประชาชน|citizen\s*id|\bid\s*card\b|ใบขับขี่|passport|หนังสือเดินทาง/i;

const isSensitiveDoc = (title: string, category = '', fileType = '') =>
  PRIVATE_DOC_RE.test(`${title} ${category} ${fileType}`);

interface PortfolioInspectModalProps {
  student: StudentOverviewRow | null;
  analyzedIds: string[];
  canManagePortfolio?: boolean;
  canEditProfile?: boolean;
  onClose: () => void;
  onEditProfile?: (student: StudentOverviewRow) => void;
  onSelectHistory?: (item: StudentAnalysisHistoryItem) => void;
  onPortfolioChanged?: (
    studentUserId: string,
    updater: (files: StudentPortfolioFile[]) => StudentPortfolioFile[],
  ) => void;
}

export function PortfolioInspectModal({
  student,
  analyzedIds,
  canManagePortfolio = false,
  canEditProfile = false,
  onClose,
  onEditProfile,
  onSelectHistory,
  onPortfolioChanged,
}: PortfolioInspectModalProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fileFilter, setFileFilter] = useState<'all' | 'analyzed' | 'pending'>('all');
  const [previewImage, setPreviewImage] = useState<StudentPortfolioFile | null>(null);
  const [editingFile, setEditingFile] = useState<StudentPortfolioFile | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<PortfolioCategory>(PORTFOLIO_CATEGORY_OPTIONS[0]);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!student) return null;

  const visibleFiles = student.realFiles.filter((f) => !isSensitiveDoc(f.title, f.category, f.file_type));
  const filteredFiles = visibleFiles.filter((f) => {
    const analyzed = analyzedIds.includes(f.id);
    return fileFilter === 'all' ? true : fileFilter === 'analyzed' ? analyzed : !analyzed;
  });
  const visibleHistory = student.history.filter((h) => !isSensitiveDoc(h.portfolioTitle));

  const handleExportStudentPdf = async () => {
    if (!sheetRef.current || pdfBusy) return;
    setPdfBusy(true);
    setError(null);
    try {
      const safeName = (student.name || student.id).replace(/\s+/g, '-');
      await downloadElementAsPdf(sheetRef.current, `student-report-${safeName}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งออกรายงาน PDF ไม่สำเร็จ');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleSaveFileEdit = async () => {
    if (!editingFile || !editTitle.trim()) return;
    setBusyFileId(editingFile.id);
    setError(null);
    try {
      await updatePortfolioMetadata(editingFile.id, { title: editTitle.trim(), category: editCategory });
      onPortfolioChanged?.(student.userId, (prev) =>
        prev.map((f) => (f.id === editingFile.id ? { ...f, title: editTitle.trim(), category: editCategory } : f)),
      );
      setEditingFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'แก้ไขข้อมูลผลงานไม่สำเร็จ');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleDeleteFile = async (file: StudentPortfolioFile) => {
    if (!window.confirm(`ต้องการลบผลงาน "${file.title}" ของ ${student.name} ใช่หรือไม่?`)) return;
    setBusyFileId(file.id);
    setError(null);
    try {
      await deletePortfolioItemAny(file.id, file.file_url);
      onPortfolioChanged?.(student.userId, (prev) => prev.filter((f) => f.id !== file.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบผลงานไม่สำเร็จ');
    } finally {
      setBusyFileId(null);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#831843] via-[#E11D48] to-[#F97316] font-black text-white">
              {student.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-xl font-black text-slate-900">{student.name}</h3>
              <p className="truncate text-xs font-medium text-slate-500">{student.id} · {student.email}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportStudentPdf()}
              disabled={pdfBusy}
              className="rounded-full bg-[#141418] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#27272F] disabled:opacity-50"
            >
              {pdfBusy ? 'กำลังสร้าง PDF...' : 'ส่งออกรายงาน PDF'}
            </button>
            <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label="ปิด">
              ✕
            </button>
          </div>
        </div>

        <div ref={sheetRef} className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <p data-pdf-hide className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
              ⚠ {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2">
            <InfoCell label="สถานศึกษา / องค์กร" value={student.institution || '-'} />
            <InfoCell label="สาขาวิชา / สายงาน" value={student.major || '-'} />
            <InfoCell label="อาจารย์ที่ปรึกษา" value={student.advisorName || 'ยังไม่ได้กำหนด'} />
            <InfoCell label="สายอาชีพที่ AI แนะนำ" value={student.careerTh} />
          </div>

          {student.latestAnalysis && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-slate-700">ผลการประเมินสมรรถนะล่าสุดจาก AI</p>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                  ความเชื่อมั่น {student.latestAnalysis.accuracy}%
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <ScorePill label="ทักษะเทคนิค" score={student.latestAnalysis.technical} />
                <ScorePill label="ทักษะทั่วไป" score={student.latestAnalysis.soft} />
                <ScorePill label="บริหารจัดการ" score={student.latestAnalysis.management} />
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-extrabold text-slate-600">ทักษะที่ตรวจพบในแฟ้มสะสมผลงาน</p>
            {student.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {student.skills.map((sk) => (
                  <span key={sk} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{sk}</span>
                ))}
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-400">ยังไม่มีผลการวิเคราะห์ทักษะ</p>
            )}
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-600">หลักฐานและลิงก์ผลงาน ({visibleFiles.length} รายการ)</p>
              <div data-pdf-hide className="flex gap-1.5">
                {([['all', 'ทั้งหมด'], ['analyzed', 'วิเคราะห์แล้ว'], ['pending', 'ยังไม่วิเคราะห์']] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFileFilter(k)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${fileFilter === k ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {editingFile && canManagePortfolio && (
              <div data-pdf-hide className="mb-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
                <p className="text-xs font-extrabold text-slate-800">แก้ไขข้อมูลผลงาน</p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold"
                  />
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as PortfolioCategory)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold"
                  >
                    {PORTFOLIO_CATEGORY_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setEditingFile(null)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">ยกเลิก</button>
                  <button type="button" disabled={busyFileId === editingFile.id} onClick={() => void handleSaveFileEdit()} className="rounded-full bg-blue-600 px-3.5 py-1 text-xs font-extrabold text-white">บันทึก</button>
                </div>
              </div>
            )}

            {filteredFiles.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {filteredFiles.map((file) => {
                  const isImage = /^(JPG|JPEG|PNG|GIF|WEBP)$/i.test(file.file_type);
                  const isLink = file.file_type.toUpperCase() === 'LINK';
                  return (
                    <div key={file.id} className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-600">
                            {isLink ? 'ลิงก์ภายนอก' : file.file_type}
                          </span>
                          <span className="truncate text-[10px] font-bold text-slate-400">{file.category}</span>
                        </div>
                        <p className="mt-1 truncate text-xs font-extrabold text-slate-800" title={file.title}>{file.title}</p>
                      </div>
                      <div data-pdf-hide className="flex shrink-0 items-center gap-1">
                        {isImage ? (
                          <button type="button" onClick={() => setPreviewImage(file)} className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold text-slate-700 hover:bg-slate-200">
                            ดูภาพ
                          </button>
                        ) : (
                          <a href={file.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold text-slate-700 hover:bg-slate-200">
                            เปิด <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {canManagePortfolio && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingFile(file);
                                setEditTitle(file.title);
                                setEditCategory((PORTFOLIO_CATEGORY_OPTIONS.includes(file.category as PortfolioCategory) ? file.category : PORTFOLIO_CATEGORY_OPTIONS[0]) as PortfolioCategory);
                              }}
                              aria-label={`แก้ไข ${file.title}`}
                              className="rounded-full p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyFileId === file.id}
                              onClick={() => void handleDeleteFile(file)}
                              aria-label={`ลบ ${file.title}`}
                              className="rounded-full p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-400">ยังไม่มีรายการผลงานในหมวดนี้</p>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-extrabold text-slate-600">ประวัติผลการวิเคราะห์ทักษะย้อนหลัง ({visibleHistory.length} ครั้ง)</p>
            {visibleHistory.length > 0 ? (
              <div className="space-y-2">
                {visibleHistory.map((h, idx) => (
                  <button
                    key={`${h.portfolioTitle}-${h.analyzedAt}-${idx}`}
                    type="button"
                    onClick={() => onSelectHistory?.(h)}
                    className="w-full rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-left transition-all hover:border-blue-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-extrabold text-slate-800">{h.portfolioTitle}</p>
                      <span className="shrink-0 text-[10px] font-medium text-slate-400">{h.analyzedAt}</span>
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-blue-700">
                      สายอาชีพแนะนำ: {h.career || '-'} · เทคนิค {h.technical}% · ทั่วไป {h.soft}% · บริหาร {h.management}%
                    </p>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-400">ยังไม่มีประวัติผลการวิเคราะห์</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 bg-white px-6 py-4">
          {canEditProfile && onEditProfile && (
            <button type="button" onClick={() => onEditProfile(student)} className="rounded-full bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-blue-700">
              แก้ไขข้อมูลผู้ใช้ / ที่ปรึกษา
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-5 py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200">
            ปิด
          </button>
        </div>
      </div>

      {previewImage && (
        <div onClick={() => setPreviewImage(null)} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/75 p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <p className="truncate text-sm font-black text-slate-800">{previewImage.title}</p>
              <button type="button" onClick={() => setPreviewImage(null)} className="p-1.5 text-slate-400">✕</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewImage.file_url} alt={previewImage.title} className="max-h-[70vh] w-full bg-slate-950 object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-bold text-slate-400">{label}</p>
      <p className="text-sm font-extrabold text-slate-800">{value}</p>
    </div>
  );
}

function ScorePill({ label, score }: { label: string; score: number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2.5">
      <p className="text-[10px] font-bold text-slate-500">{label}</p>
      <p className="mt-0.5 text-base font-black text-slate-900">{score}%</p>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { Check, Download, FileSpreadsheet, MapPin, Pencil, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { AdminManualPostingForm } from '@/components/AdminManualPostingForm';
import { AdminPlaceEditModal } from '@/components/AdminPlaceEditModal';
import { Toast } from '@/components/Toast';
import { saveEditedInternshipPlace } from '@/lib/internshipOverrides';
import {
  REVIEWS_CHANGE_EVENT,
  fetchPendingReviewsFromDb,
  updateReviewApprovalInDb,
} from '@/lib/internshipAdmin';
import type { InternshipPlace, PendingReviewItem } from '@/lib/internshipMatching';
import type { ParsedSeniorCsvRow } from '@/lib/internshipCsv';
import {
  DATA_CHANGE_EVENT, DEFAULT_PENDING_REVIEWS, analyzeCsvDuplicates, deleteInternshipPlace,
  downloadSeniorCsvTemplate, importSeniorOrganizations, loadInternshipPlaces,
  loadPendingReviews, parseSeniorCsv, saveCustomTier2Postings, savePendingReviews,
} from '@/lib/internships';

interface AdminInternshipPanelProps {
  mode?: 'places' | 'reviews';
  onDataChange?: () => void;
}

export function AdminInternshipPanel({
  mode = 'places',
  onDataChange,
}: AdminInternshipPanelProps) {
  const [places, setPlaces] = useState<InternshipPlace[]>([]);
  const [tierFilter, setTierFilter] = useState<'all' | 1 | 2>('all');
  const [placeSearch, setPlaceSearch] = useState('');

  const [reviews, setReviews] = useState<PendingReviewItem[]>(DEFAULT_PENDING_REVIEWS);
  const [reviewFilter, setReviewFilter] = useState<'all' | PendingReviewItem['status']>('pending');

  const [parsedRows, setParsedRows] = useState<ParsedSeniorCsvRow[]>([]);
  const [csvMessage, setCsvMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const [showManualForm, setShowManualForm] = useState(false);
  const [editingPlace, setEditingPlace] = useState<InternshipPlace | null>(null);
  const [deletingPlace, setDeletingPlace] = useState<InternshipPlace | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const reloadPlaces = () => {
    void loadInternshipPlaces().then((loaded) => setPlaces(loaded));
  };

  useEffect(() => {
    let active = true;
    const t = window.setTimeout(() => {
      setReviews(loadPendingReviews());
      reloadPlaces();
    }, 0);
    if (mode === 'reviews') {
      void fetchPendingReviewsFromDb().then((dbReviews) => {
        if (active && dbReviews) setReviews(dbReviews);
      });
    }
    const onData = () => reloadPlaces();
    const onReviews = () => setReviews(loadPendingReviews());
    window.addEventListener(DATA_CHANGE_EVENT, onData);
    window.addEventListener(REVIEWS_CHANGE_EVENT, onReviews);
    return () => {
      active = false;
      window.clearTimeout(t);
      window.removeEventListener(DATA_CHANGE_EVENT, onData);
      window.removeEventListener(REVIEWS_CHANGE_EVENT, onReviews);
    };
  }, [mode]);

  const flashToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((prev) => (prev === message ? null : prev)), 2600);
  };

  const handleCsvFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseSeniorCsv(await file.text());
      if (parsed.error) {
        setParsedRows([]);
        setCsvMessage({ text: parsed.error, isError: true });
      } else {
        const summary = analyzeCsvDuplicates(parsed.rows, places);
        setParsedRows(parsed.rows);
        setCsvMessage({
          text: `อ่านไฟล์ ${file.name} สำเร็จ (${summary.collapsedFromRows} แถว → ${summary.mergedRows.length} หน่วยงาน: เพิ่มใหม่ ${summary.newCount} แห่ง · ซ้ำกับในระบบจะอัปเดตรวมข้อมูล ${summary.duplicateCount} แห่ง)`,
        });
      }
    } catch {
      setParsedRows([]);
      setCsvMessage({ text: 'ไม่สามารถอ่านไฟล์ CSV ได้ กรุณาบันทึกเป็น UTF-8', isError: true });
    }
  };

  const handleConfirmCsvImport = async () => {
    if (parsedRows.length === 0) return;
    setImportingCsv(true);
    try {
      const res = await importSeniorOrganizations(parsedRows);
      setParsedRows([]);
      const summaryText = `เพิ่มใหม่ ${res.imported} แห่ง · อัปเดตรวมข้อมูลที่ซ้ำ ${res.merged} แห่ง (รวม ${res.totalUnique} หน่วยงาน)`;
      setCsvMessage({
        text: res.persistedInDb
          ? `${summaryText} ลง Supabase และหน้าสำรวจเรียบร้อยแล้ว`
          : `${summaryText} ขึ้นหน้าสำรวจแล้ว (บันทึกไว้ในเครื่อง — รัน SQL migration เพื่อเก็บถาวร)`,
      });
      reloadPlaces();
      onDataChange?.();
      flashToast(summaryText);
    } finally {
      setImportingCsv(false);
    }
  };

  const handleAddManualPosting = async (posting: InternshipPlace) => {
    await saveCustomTier2Postings([posting]);
    setShowManualForm(false);
    reloadPlaces();
    onDataChange?.();
    flashToast('เพิ่มประกาศรับฝึกงานเรียบร้อยแล้ว');
  };

  useEffect(() => {
    if (!deletingPlace) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !deletingBusy) setDeletingPlace(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [deletingPlace, deletingBusy]);

  const handleConfirmDeletePlace = async () => {
    if (!deletingPlace) return;
    const target = deletingPlace;
    setDeletingBusy(true);
    try {
      await deleteInternshipPlace(target);
      setDeletingPlace(null);
      reloadPlaces();
      onDataChange?.();
      flashToast(`ลบ "${target.name}" เรียบร้อยแล้ว`);
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleSaveEditedPlace = (updated: InternshipPlace) => {
    saveEditedInternshipPlace(updated);
    setEditingPlace(null);
    reloadPlaces();
    onDataChange?.();
    flashToast(`บันทึกการแก้ไข "${updated.name}" เรียบร้อยแล้ว`);
  };

  const updateReviewStatus = (id: string, status: PendingReviewItem['status']) => {
    const next = reviews.map((item) => (item.id === id ? { ...item, status } : item));
    setReviews(next);
    savePendingReviews(next);
    void updateReviewApprovalInDb(id, status === 'approved');
    onDataChange?.();
    flashToast(status === 'approved' ? 'อนุมัติรีวิวขึ้น Tier 1 แล้ว' : status === 'hidden' ? 'ซ่อนรีวิวเรียบร้อยแล้ว' : 'ย้ายกลับเป็นรออนุมัติแล้ว');
  };

  const tier1Count = places.filter((p) => p.tier === 1).length;
  const tier2Count = places.filter((p) => p.tier === 2).length;
  const filteredPlaces = places.filter((p) => {
    if (tierFilter !== 'all' && p.tier !== tierFilter) return false;
    const kw = placeSearch.trim().toLowerCase();
    return !kw || p.name.toLowerCase().includes(kw) || p.province.toLowerCase().includes(kw) || p.majors.some((m) => m.toLowerCase().includes(kw));
  });

  const filteredReviews = reviews.filter((r) => reviewFilter === 'all' || r.status === reviewFilter);

  if (mode === 'reviews') {
    return (
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink)]">คิวอนุมัติรีวิวหลังฝึกงาน</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-2)]">ตรวจสอบความเหมาะสมและแท็กรีวิวก่อนเผยแพร่ขึ้นฐานข้อมูล Tier 1</p>
          </div>
          <div className="seg-control">
            {([['pending', 'รออนุมัติ'], ['approved', 'อนุมัติแล้ว'], ['hidden', 'ซ่อนไว้'], ['all', 'ทั้งหมด']] as const).map(([key, label]) => (
              <button key={key} type="button" data-active={reviewFilter === key ? 'true' : 'false'} onClick={() => setReviewFilter(key)} className="seg-btn !h-8 !px-3 !text-xs">
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredReviews.length === 0 ? (
            <p className="col-span-full rounded-xl border border-dashed border-[var(--border-strong)] py-10 text-center text-sm text-[var(--ink-3)]">ไม่มีรีวิวในสถานะนี้</p>
          ) : (
            filteredReviews.map((item) => (
              <div key={item.id} className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[var(--ink)]">{item.organizationName}</p>
                      <p className="text-xs text-[var(--ink-3)]">{item.major} · {item.cohort}</p>
                    </div>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${item.status === 'approved' ? 'badge-verified' : item.status === 'hidden' ? 'badge-neutral' : 'badge-amber'}`}>
                      {item.status === 'approved' ? 'อนุมัติแล้ว' : item.status === 'hidden' ? 'ซ่อนไว้' : 'รออนุมัติ'}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink)]">&ldquo;{item.quote}&rdquo;</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => <span key={tag} className="badge-verified rounded-md px-2 py-0.5 text-[11px] font-semibold">{tag}</span>)}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {item.status !== 'approved' && (
                    <button type="button" onClick={() => updateReviewStatus(item.id, 'approved')} className="btn-brand !h-8 flex-1 !text-xs">
                      <Check className="h-3.5 w-3.5" />อนุมัติขึ้น Tier 1
                    </button>
                  )}
                  {item.status !== 'hidden' && (
                    <button type="button" onClick={() => updateReviewStatus(item.id, 'hidden')} className="btn-outline !h-8 !px-3 !text-xs">ซ่อน</button>
                  )}
                  {item.status !== 'pending' && (
                    <button type="button" onClick={() => updateReviewStatus(item.id, 'pending')} className="btn-outline !h-8 !px-3 !text-xs">
                      <RotateCcw className="h-3.5 w-3.5" />คืนค่า
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <Toast message={toast} />
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)]">ฐานข้อมูลคณะฯ (Tier 1 — นำเข้า CSV)</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-2)]">มี {tier1Count} หน่วยงานในระบบ · อัปโหลดไฟล์ประจำปีเพื่อเพิ่มข้อมูล</p>
            </div>
            <button type="button" onClick={downloadSeniorCsvTemplate} className="btn-outline !h-8 !px-3 !text-xs">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />ดาวน์โหลด CSV ตัวอย่าง
            </button>
          </div>
          <label className="mt-3.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-5 text-center transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]">
            <Upload className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span className="mt-1.5 text-sm font-bold text-[var(--ink)]">คลิกเลือกไฟล์ CSV ประวัติสถานที่ฝึกงาน</span>
            <span className="mt-0.5 text-xs text-[var(--ink-2)]">คอลัมน์: name, province, major, year, skills (คั่นด้วย |), allowance, mode</span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
          </label>
          {csvMessage && (
            <div className={`mt-3 rounded-xl border p-3 text-xs ${csvMessage.isError ? 'badge-danger' : 'badge-verified'}`}>
              <p className="flex items-center gap-1.5 font-bold"><FileSpreadsheet className="h-4 w-4 shrink-0" />{csvMessage.text}</p>
              {parsedRows.length > 0 && (
                <>
                  <ul className="mt-2 space-y-1 text-[var(--ink)]">
                    {parsedRows.slice(0, 5).map((row, idx) => <li key={idx}>• {row.name} ({row.province}) — {row.major} ปี {row.year}</li>)}
                  </ul>
                  <button type="button" onClick={handleConfirmCsvImport} disabled={importingCsv} className="btn-brand mt-3 !h-8 !px-3.5 !text-xs">
                    <Check className="h-3.5 w-3.5" />{importingCsv ? 'กำลังนำเข้า...' : `ยืนยันนำเข้า (${parsedRows.length} แห่ง)`}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)]">ประกาศรับฝึกงานใหม่ (Tier 2)</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-2)]">มี {tier2Count} ประกาศในระบบ · เจ้าหน้าที่เพิ่มประกาศบริษัทที่ติดต่อคณะฯ ได้โดยตรง</p>
            </div>
            <button type="button" onClick={() => setShowManualForm((v) => !v)} className="btn-brand !h-9 !px-3.5 !text-xs">
              {showManualForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}เพิ่มประกาศเอง
            </button>
          </div>
          {showManualForm && <AdminManualPostingForm onSubmitPosting={handleAddManualPosting} />}
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div><p className="text-[var(--ink-3)]">ฐานข้อมูลคณะฯ (Tier 1)</p><p className="mt-0.5 text-lg font-extrabold text-[var(--ink)]">{tier1Count} แห่ง</p></div>
            <div><p className="text-[var(--ink-3)]">ประกาศเปิดรับใหม่ (Tier 2)</p><p className="mt-0.5 text-lg font-extrabold text-[var(--ink)]">{tier2Count} ตำแหน่ง</p></div>
          </div>
        </div>
      </div>

      {/* Live Place Directory */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--ink)]">รายการสถานที่ฝึกงานและประกาศทั้งหมด ({filteredPlaces.length})</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-2)]">ตรวจสอบรายการที่นำเข้าแล้ว หรือลบประกาศที่ปิดรับ/ซ้ำออกได้ทันที</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input value={placeSearch} onChange={(e) => setPlaceSearch(e.target.value)} placeholder="ค้นหาชื่อหน่วยงาน จังหวัด หรือสาขา..." className="h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none" />
            <div className="seg-control">
              {([['all', 'ทั้งหมด'], [1, 'Tier 1'], [2, 'Tier 2']] as const).map(([key, label]) => (
                <button key={String(key)} type="button" data-active={tierFilter === key ? 'true' : 'false'} onClick={() => setTierFilter(key)} className="seg-btn !h-8 !px-3 !text-xs">{label}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] tracking-wide text-[var(--ink-2)]">
              <tr>
                <th className="px-4 py-2.5 font-bold">หน่วยงาน / ตำแหน่ง</th>
                <th className="px-4 py-2.5 font-bold">ประเภท</th>
                <th className="px-4 py-2.5 font-bold">จังหวัด</th>
                <th className="px-4 py-2.5 font-bold">สาขาที่รับ</th>
                <th className="px-4 py-2.5 text-right font-bold">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredPlaces.map((place) => (
                <tr key={place.id} className="hover:bg-[var(--bg-subtle)]">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--ink)]">{place.name}</p>
                    <p className="text-[var(--ink-3)]">{place.org || place.role || place.mode}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${place.tier === 1 ? 'badge-verified' : 'badge-cobalt'}`}>
                      {place.tier === 1 ? 'Tier 1 · คณะฯ' : 'Tier 2 · ประกาศ'}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[var(--ink-2)]"><span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[var(--ink-3)]" />{place.province}</span></td>
                  <td className="px-4 py-3 text-[var(--ink-2)]">{place.majors.join(', ') || '-'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => setEditingPlace(place)} className="btn-outline !h-7 !px-2 !text-[11px]">
                        <Pencil className="h-3 w-3" />แก้ไข
                      </button>
                      <button type="button" onClick={() => setDeletingPlace(place)} className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 text-[11px] font-bold text-[var(--danger-text)] hover:opacity-85">
                        <Trash2 className="h-3 w-3" />ลบ
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editingPlace && <AdminPlaceEditModal place={editingPlace} onClose={() => setEditingPlace(null)} onSave={handleSaveEditedPlace} />}
      {deletingPlace && (
        <div role="dialog" aria-modal="true" aria-labelledby="delete-place-title" onClick={() => !deletingBusy && setDeletingPlace(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)]">
            <h3 id="delete-place-title" className="text-base font-extrabold text-[var(--ink)]">ยืนยันลบสถานที่ฝึกงาน</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-2)]">
              ต้องการลบ <strong className="text-[var(--ink)]">&ldquo;{deletingPlace.name}&rdquo;</strong> ({deletingPlace.tier === 1 ? 'Tier 1 · ฐานข้อมูลคณะฯ' : 'Tier 2 · ประกาศเปิดรับ'}) ออกจากรายการหรือไม่? รายการนี้จะถูกนำออกจากหน้าค้นหาของนักศึกษาทันที
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={deletingBusy} onClick={() => setDeletingPlace(null)} className="btn-outline !h-9 !px-4 !text-xs">ยกเลิก</button>
              <button type="button" disabled={deletingBusy} onClick={() => void handleConfirmDeletePlace()} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--danger-border)] bg-red-600 px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60">
                <Trash2 className="h-3.5 w-3.5" />{deletingBusy ? 'กำลังลบ...' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        </div>
      )}
      <Toast message={toast} />
    </div>
  );
}

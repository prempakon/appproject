'use client';

import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Lock, MessageSquarePlus, Send } from 'lucide-react';
import {
  REVIEW_TAGS,
  hasSubmittedReviewForApp,
  submitStudentReview,
} from '@/lib/internshipAdmin';
import type { PendingReviewItem } from '@/lib/internshipMatching';
import type { DocumentApplication } from '@/lib/internshipWorkflow';

interface PostInternshipReviewCardProps {
  app: DocumentApplication;
  userId?: string | null;
  onSubmitted: (review: PendingReviewItem) => void;
}

const MIN_QUOTE_LEN = 15;
const MAX_QUOTE_LEN = 300;
const MAX_TAGS = 4;

export function PostInternshipReviewCard({
  app,
  userId,
  onSubmitted,
}: PostInternshipReviewCardProps) {
  const [alreadySent, setAlreadySent] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [quote, setQuote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setAlreadySent(hasSubmittedReviewForApp(app.id)), 0);
    return () => window.clearTimeout(t);
  }, [app.id]);

  const toggleTag = (tag: string) => {
    setError('');
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= MAX_TAGS) {
        setError(`เลือกแท็กจุดเด่นได้สูงสุด ${MAX_TAGS} ข้อ`);
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedTags.length === 0) {
      setError('กรุณาเลือกแท็กจุดเด่นอย่างน้อย 1 ข้อ');
      return;
    }
    const cleanQuote = quote.trim();
    if (cleanQuote.length < MIN_QUOTE_LEN) {
      setError(`กรุณาเขียนแนะนำประสบการณ์อย่างน้อย ${MIN_QUOTE_LEN} ตัวอักษร`);
      return;
    }
    setSubmitting(true);
    try {
      const review = await submitStudentReview({
        appId: app.id,
        organizationId: app.organizationId,
        organizationName: app.organizationName,
        major: app.major,
        quote: cleanQuote,
        tags: selectedTags,
        userId,
      });
      setAlreadySent(true);
      onSubmitted(review);
    } finally {
      setSubmitting(false);
    }
  };

  if (alreadySent) {
    return (
      <section className="rounded-2xl border border-[var(--verified-border)] bg-[var(--verified-bg)]/60 p-5 md:p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--verified-text)]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-[var(--verified-text)]">
              ส่งรีวิวสถานประกอบการเรียบร้อยแล้ว
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-2)]">
              ขอบคุณสำหรับประสบการณ์ของคุณ รีวิวของ <strong>{app.organizationName}</strong> อยู่ในคิวรอเจ้าหน้าที่ตรวจสอบก่อนเผยแพร่ขึ้นฐานข้อมูลคณะฯ (ไม่เปิดเผยชื่อจริง)
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] md:p-6"
    >
      <div className="border-b border-[var(--border)] pb-3.5">
        <h3 className="flex items-center gap-2 text-base font-bold text-[var(--ink)]">
          <MessageSquarePlus className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          เขียนรีวิวสถานประกอบการหลังฝึกจบ
        </h3>
        <p className="mt-1 text-xs text-[var(--ink-2)]">
          {app.organizationName} · สาขา{app.major}
        </p>
        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[var(--ink-3)]">
          <Lock className="h-3 w-3 text-[var(--verified-text)]" aria-hidden="true" />
          ระบบจะไม่แสดงชื่อจริงของคุณต่อสาธารณะ (แสดงเฉพาะสาขาและปีการศึกษา)
        </p>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold text-[var(--ink-2)]">
          เลือกจุดเด่นของหน่วยงานนี้ (เลือกได้ 1–{MAX_TAGS} ข้อ)
        </p>
        <div className="flex flex-wrap gap-2">
          {REVIEW_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {active && <Check className="h-3 w-3" aria-hidden="true" />}
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <label htmlFor="post-review-quote" className="font-bold text-[var(--ink-2)]">
            ประสบการณ์และคำแนะนำสำหรับรุ่นถัดไป *
          </label>
          <span className="tabular-nums text-[11px] text-[var(--ink-3)]">
            {quote.trim().length}/{MAX_QUOTE_LEN}
          </span>
        </div>
        <textarea
          id="post-review-quote"
          rows={3}
          maxLength={MAX_QUOTE_LEN}
          value={quote}
          onChange={(e) => {
            setError('');
            setQuote(e.target.value);
          }}
          placeholder="เล่าประสบการณ์งานที่ทำจริง พี่เลี้ยงดูแลอย่างไร และแนะนำทักษะที่ควรเตรียมตัวก่อนมาฝึก..."
          className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
        />
      </div>

      {error && (
        <p className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--danger-text)]">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting} className="btn-brand !h-10 !px-5 !text-xs disabled:opacity-60">
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        {submitting ? 'กำลังส่งรีวิว...' : 'ส่งรีวิวให้เจ้าหน้าที่ตรวจสอบ'}
      </button>
    </form>
  );
}

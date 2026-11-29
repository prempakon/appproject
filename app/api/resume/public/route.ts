import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { normalizeResume, publicResumeData } from '@/lib/resume';
import type { ResumeData, ResumeSupportingDocument } from '@/lib/platform.types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Private document categories are NEVER exposed through this endpoint —
// belt-and-suspenders on top of publicResumeData's consent filtering.
const PRIVATE_DOC_RE =
  /กยศ|student\s*loan|บัตรประชาชน|citizen\s*id|\bid\s*card\b|passport|หนังสือเดินทาง|เอกสารอื่นๆ/i;

const ANALYSIS_SAFE_KEYS = [
  'technical',
  'soft',
  'management',
  'accuracy',
  'communication',
  'creativity',
  'radar_scores',
  'scores',
  'skills',
  'detected_skills',
  'skill_notes',
  'skillNotes',
  'notes',
  'recommended_role',
  'career',
  'career_en',
  'analyzed_at',
] as const;

function sanitizeAnalysisRow(row: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!row) return null;
  const out: Record<string, unknown> = {};
  for (const key of ANALYSIS_SAFE_KEYS) {
    if (row[key] !== undefined) out[key] = row[key];
  }
  return out;
}

function sanitizePublicDocuments(resume: ResumeData): ResumeData {
  const documents = (resume.documents ?? []).filter(
    (doc: ResumeSupportingDocument) => !PRIVATE_DOC_RE.test(`${doc.category} ${doc.title}`),
  );
  return { ...resume, documents };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId =
      (searchParams.get('userId') ?? searchParams.get('id') ?? searchParams.get('uid') ?? '').trim();
    if (!userId) {
      return NextResponse.json({ error: 'missing userId' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || (!serviceKey && !anonKey)) {
      return NextResponse.json({ error: 'supabase not configured' }, { status: 500 });
    }

    // Service role bypasses RLS for this read-only public endpoint; falls back
    // to the anon key so the route still works if only public policies exist.
    const supabase = createClient(supabaseUrl, serviceKey || anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { data: resumeRow, error: resumeError } = await supabase
      .from('resumes')
      .select('*')
      .eq('user_id', userId)
      .eq('is_public', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (resumeError) {
      return NextResponse.json({ error: 'resume lookup failed' }, { status: 500 });
    }
    if (!resumeRow) {
      return NextResponse.json({ resume: null, analysis: null, portfolioItems: [] });
    }

    // Public resume: owner-approved documents only + private categories stripped.
    const resume = sanitizePublicDocuments(
      publicResumeData(normalizeResume((resumeRow as { data?: unknown }).data)),
    );

    // Latest AI analysis — sanitized to score/skill/note fields only.
    let analysis: Record<string, unknown> | null = null;
    try {
      const { data: analysisRow, error: analysisError } = await supabase
        .from('analysis_results')
        .select('*')
        .eq('user_id', userId)
        .order('analyzed_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!analysisError && analysisRow) {
        analysis = sanitizeAnalysisRow(analysisRow as Record<string, unknown>);
      }
    } catch {
      // analysis_results unavailable — resume still renders without AI section.
    }

    // Public portfolio/gallery items — only those already consented into the
    // public resume's documents list, private categories always excluded.
    const allowedUrls = new Set((resume.documents ?? []).map((d) => d.url));
    let portfolioItems: { id: string; title: string; url: string; fileType: string; category: string }[] = [];
    try {
      const { data: portfolioRows } = await supabase
        .from('portfolios')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);
      portfolioItems = (portfolioRows ?? [])
        .map((row) => row as { id?: string; title?: string; file_url?: string; file_type?: string })
        .filter(
          (p) =>
            typeof p.file_url === 'string' &&
            allowedUrls.has(p.file_url) &&
            !PRIVATE_DOC_RE.test(`${p.title ?? ''} ${p.file_type ?? ''}`),
        )
        .map((p) => ({
          id: String(p.id ?? ''),
          title: String(p.title ?? 'เอกสาร'),
          url: String(p.file_url),
          fileType: String(p.file_type ?? ''),
          category: '',
        }));
    } catch {
      // portfolios table unavailable — documents embedded in resume suffice.
    }

    return NextResponse.json({ resume, analysis, portfolioItems });
  } catch (err) {
    console.error('resume/public API error:', err instanceof Error ? err.message.slice(0, 200) : err);
    return NextResponse.json({ error: 'internal error' }, { status: 500 });
  }
}

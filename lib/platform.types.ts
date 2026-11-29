// Shared types for the career platform features (jobs, resumes, analytics).
// These are intentionally additive and do not change the existing portfolio types.

export type WorkMode = 'onsite' | 'hybrid' | 'remote';

export interface Company {
  id: string;
  name: string;
  industry: string;
  location: string;
  website: string | null;
  description: string;
  logo_url?: string | null;
  created_at?: string;
  isDemo?: boolean;
}

export interface Job {
  id: string;
  company_id: string;
  title: string;
  description: string;
  responsibilities?: string[];
  location: string;
  work_mode: WorkMode;
  employment_type: string;
  required_skills: string[];
  nice_to_have?: string[];
  career_en: string | null;
  career_category?: string | null;
  salary_range: string | null;
  apply_url: string | null;
  is_active: boolean;
  created_at?: string;
  company?: Company | null;
  isDemo?: boolean;
  /** 'live-api' for postings fetched live from SerpApi Google Jobs Thailand. */
  source?: string;
}

export interface ResumeExperience {
  id: string;
  role: string;
  company: string;
  start: string;
  end: string;
  details: string;
}

export interface ResumeEducation {
  id: string;
  degree: string;
  institution: string;
  year: string;
  gpa: string;
}

export interface ResumeProject {
  id: string;
  name: string;
  detail: string;
  link: string;
}

/** A4 accent theme ids (never plain white — always a subtle tinted sheet). */
export type ResumeAccent = 'ocean' | 'emerald' | 'violet' | 'amber' | 'rose' | 'graphite';

/** Structured certificate — optional, mapped back into `certifications` for compatibility. */
export interface ResumeCertificate {
  id: string;
  name: string;
  issuer: string;
  date: string;
  /** false = self-declared skill/course with no uploaded document yet. */
  documented: boolean;
}

/** A portfolio document the owner can expose on the public QR resume. */
export interface ResumeSupportingDocument {
  id: string;
  title: string;
  url: string;
  category: string;
  fileType: string;
}

export interface ResumeDocumentSharing {
  certificates: boolean;
  projects: boolean;
  militaryExemption: boolean;
}

export interface ResumeData {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  github: string;
  summary: string;
  skills: string[];
  experiences: ResumeExperience[];
  education: ResumeEducation[];
  projects: ResumeProject[];
  certifications: string[];
  /** A4 accent colour theme. */
  accent?: ResumeAccent;
  /** Structured certificate list (name/issuer/date/documented). */
  certificateItems?: ResumeCertificate[];
  /** Owner-approved supporting documents embedded for the public viewer. */
  documents?: ResumeSupportingDocument[];
  /** Which supporting-document groups the owner allows employers to see. */
  documentSharing?: ResumeDocumentSharing;
}

export interface MatchResult {
  score: number;
  skillScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  matchedNiceToHave: string[];
  reasons: string[];
}

export interface JobMatch extends MatchResult {
  job: Job;
}

// 6-dimension career skill profile (expanded from 4 dimensions)
export interface ScoreDimensions {
  technical: number;
  soft: number;
  management: number;
  accuracy: number;
  communication: number;
  creativity: number;
}

export interface ScoreSnapshot {
  technical: number;
  soft: number;
  management: number;
  accuracy: number;
  communication: number;
  creativity: number;
  career: string | null;
  careerEn: string | null;
  source: 'analysis' | 'resume';
}

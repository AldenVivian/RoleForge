export interface Job {
  id: string;
  title: string;
  company_name: string;
  company_normalized: string | null;
  location: string | null;
  is_remote: boolean;
  salary_min_lpa: number | null;
  salary_max_lpa: number | null;
  ctc_breakup: Record<string, number> | null;
  description: string | null;
  requirements: string[];
  skills_required: string[];
  experience_min: number | null;
  experience_max: number | null;
  source: string;
  source_url: string | null;
  posted_at: string | null;
  scraped_at: string | null;
  is_active: boolean;
  created_at: string | null;
}

export interface JobFilters {
  search?: string;
  location?: string;
  salary_min_lpa?: number;
  salary_max_lpa?: number;
  experience_min?: number;
  experience_max?: number;
  is_remote?: boolean;
  is_fresher?: boolean;
}

export interface PaginatedJobs {
  items: Job[];
  total: number;
  skip: number;
  limit: number;
}

// --- Match score types ---

export interface CategoryScores {
  skills: number;
  experience: number;
  location: number;
  salary: number;
}

export interface MatchDetails {
  overall_score: number;
  category_scores: CategoryScores;
  strengths: string[];
  gaps: string[];
  summary: string;
}

export interface MatchedJob extends Job {
  match_score: number;
  match_details: MatchDetails | null;
}

export interface PaginatedMatchedJobs {
  items: MatchedJob[];
  total: number;
  skip: number;
  limit: number;
}

// --- ATS score types ---

export interface ATSSuggestion {
  priority: "high" | "medium" | "low";
  action: string;
}

export interface SectionScores {
  skills_match: number;
  experience_relevance: number;
  education_fit: number;
  keyword_optimization: number;
}

export interface ATSScore {
  ats_score: number;
  keyword_coverage: number;
  section_scores: SectionScores;
  missing_keywords: string[];
  suggestions: ATSSuggestion[];
  summary: string;
}

// --- Hiring probability types ---

export interface ProbabilitySignals {
  match_score: number;
  referral_warmth: number;
  company_responsiveness: number;
  role_competitiveness: number;
}

export interface HiringProbability {
  probability: number;
  signals: ProbabilitySignals;
  referral_tier: "hot" | "warm" | "cool" | "none";
  summary: string;
  recommendation: string;
}

export interface PrioritizedJob extends Job {
  hiring_probability: number;
  probability_signals: ProbabilitySignals | null;
  referral_tier: "hot" | "warm" | "cool" | "none";
  probability_summary: string;
  probability_recommendation: string;
}

export interface PrioritizedJobsList {
  items: PrioritizedJob[];
  total: number;
}

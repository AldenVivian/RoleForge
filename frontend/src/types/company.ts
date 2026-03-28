export interface InterviewExperience {
  role: string;
  difficulty: string;
  questions: string[];
  experience: string;
  outcome: string | null;
  date: string | null;
}

export interface SalaryInsight {
  role: string;
  min_lpa: number | null;
  max_lpa: number | null;
  median_lpa: number | null;
  sample_size: number;
}

export interface Company {
  id: string;
  name: string;
  name_normalized: string;
  slug: string | null;
  logo_url: string | null;
  glassdoor_rating: number | null;
  glassdoor_url: string | null;
  interview_experiences: InterviewExperience[];
  salary_insights: SalaryInsight[];
  pros: string[];
  cons: string[];
  employee_count_range: string | null;
  industry: string | null;
  hiring_activity: string | null;
  last_scraped_at: string | null;
  created_at: string | null;
}

export interface CompanySummary {
  id: string;
  name: string;
  name_normalized: string;
  slug: string | null;
  logo_url: string | null;
  glassdoor_rating: number | null;
  industry: string | null;
  hiring_activity: string | null;
  employee_count_range: string | null;
}

export interface PaginatedCompanies {
  items: CompanySummary[];
  total: number;
  skip: number;
  limit: number;
}

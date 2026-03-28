export type ApplicationStatus =
  | "saved"
  | "applied"
  | "referred"
  | "in_review"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

export interface StatusEntry {
  status: string;
  changed_at: string;
  note: string | null;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string | null;
  referral_request_id: string | null;
  status: ApplicationStatus;
  match_score: number | null;
  ats_score: number | null;
  hiring_probability: number | null;
  applied_at: string | null;
  applied_via: string | null;
  notes: string | null;
  status_history: StatusEntry[];
  next_follow_up: string | null;
  created_at: string | null;
  updated_at: string | null;

  // Joined job fields
  job_title: string | null;
  company_name: string | null;
  company_normalized: string | null;
  location: string | null;
  salary_min_lpa: number | null;
  salary_max_lpa: number | null;
}

export interface PaginatedApplications {
  items: Application[];
  total: number;
  skip: number;
  limit: number;
}

export interface ApplicationStats {
  total: number;
  by_status: Record<string, number>;
  applied_this_week: number;
  interviews_scheduled: number;
  response_rate: number | null;
}

export interface CTCBreakup {
  ctc_annual: number;
  ctc_lpa: number;
  city: string;
  tax_regime: string;
  is_metro: boolean;
  breakup: {
    basic_monthly: number;
    basic_annual: number;
    hra_monthly: number;
    hra_annual: number;
    special_allowance_monthly: number;
    special_allowance_annual: number;
    pf_employer_monthly: number;
    pf_employer_annual: number;
    gratuity_monthly: number;
    gratuity_annual: number;
  };
  deductions: {
    pf_employee_monthly: number;
    pf_employee_annual: number;
    professional_tax_monthly: number;
    professional_tax_annual: number;
    income_tax_monthly: number;
    income_tax_annual: number;
  };
  summary: {
    gross_monthly: number;
    in_hand_monthly: number;
    in_hand_annual: number;
    effective_tax_rate: number;
  };
}

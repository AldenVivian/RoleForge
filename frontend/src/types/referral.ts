// --- Connections ---

export interface ReferralConnection {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  linkedin_profile_url?: string;
  current_company?: string;
  company_normalized?: string;
  current_title?: string;
  connected_on?: string;
  education: Record<string, unknown>[];
  past_companies: string[];
  location?: string;
  import_source: string;
  last_synced_at?: string;
  created_at?: string;
}

export interface PaginatedConnections {
  items: ReferralConnection[];
  total: number;
  skip: number;
  limit: number;
}

export interface ImportStats {
  total_parsed: number;
  imported: number;
  skipped_duplicates: number;
  companies_matched: number;
}

// --- Warmth Scoring ---

export interface WarmthFactor {
  key: string;
  label: string;
  points: number;
}

export interface WarmthResult {
  score: number;
  tier: "hot" | "warm" | "cool";
  factors: WarmthFactor[];
}

// --- Discovery ---

export interface ReferralPath {
  channel: "linkedin_1st" | "linkedin_2nd" | "community";
  contact_name: string;
  contact_title?: string;
  contact_company?: string;
  connection_id?: string;
  referrer_profile_id?: string;
  intermediary_name?: string;
  warmth: WarmthResult;
  shared_signals: string[];
}

export interface DiscoveryResponse {
  company: string;
  company_normalized: string;
  total_paths: number;
  paths: ReferralPath[];
}

// --- Referral Requests ---

export interface StatusEntry {
  status: string;
  changed_at: string;
  note?: string;
}

export type ReferralStatus =
  | "identified"
  | "message_drafted"
  | "message_sent"
  | "response_received"
  | "referral_submitted"
  | "interview_secured"
  | "hired"
  | "expired"
  | "declined"
  | "rejected";

export interface ReferralRequestCreate {
  target_company: string;
  target_company_normalized?: string;
  target_job_id?: string;
  target_role_title?: string;
  connection_id?: string;
  referrer_profile_id?: string;
  referral_channel: string;
  warmth_score?: number;
  warmth_factors?: Record<string, unknown>;
  intermediary_name?: string;
}

export interface ReferralRequest {
  id: string;
  user_id: string;
  target_company: string;
  target_company_normalized: string;
  target_job_id?: string;
  target_role_title?: string;
  connection_id?: string;
  referrer_profile_id?: string;
  referral_channel: string;
  warmth_score?: number;
  warmth_factors: Record<string, unknown>;
  intermediary_name?: string;
  status: ReferralStatus;
  status_history: StatusEntry[];
  message_sent_at?: string;
  message_channel?: string;
  last_followed_up_at?: string;
  follow_up_count: number;
  next_follow_up_at?: string;
  response_received_at?: string;
  response_type?: string;
  referral_submitted_at?: string;
  interview_date?: string;
  outcome_notes?: string;
  decline_reason?: string;
  created_at?: string;
  updated_at?: string;
  // Joined fields
  contact_name?: string;
  contact_title?: string;
}

export interface PaginatedReferralRequests {
  items: ReferralRequest[];
  total: number;
  skip: number;
  limit: number;
}

// --- Bulk Operations ---

export interface BulkStatusUpdate {
  request_ids: string[];
  status: ReferralStatus;
  note?: string;
}

export interface BulkStatusResult {
  updated: number;
  failed: number;
  errors: string[];
}

// --- Dashboard ---

export interface ReferralDashboardStats {
  total_requests: number;
  by_status: Record<string, number>;
  total_connections: number;
  companies_with_connections: number;
  avg_warmth_score?: number;
  follow_ups_due: number;
}

// --- Analytics ---

export interface ChannelConversion {
  channel: string;
  total: number;
  responded: number;
  referred: number;
  interviewed: number;
  hired: number;
  conversion_rate: number;
}

export interface CompanyResponsiveness {
  company: string;
  company_normalized: string;
  total_requests: number;
  responses: number;
  avg_response_days?: number;
  response_rate: number;
}

export interface WarmthTierStats {
  tier: string;
  total: number;
  success_count: number;
  success_rate: number;
}

export interface WeeklyActivity {
  week: string;
  sent: number;
  responses: number;
  referrals: number;
}

export interface ReferralAnalytics {
  total_requests: number;
  total_sent: number;
  total_responses: number;
  total_referrals: number;
  total_interviews: number;
  total_hired: number;
  send_rate: number;
  response_rate: number;
  referral_rate: number;
  overall_conversion: number;
  by_channel: ChannelConversion[];
  by_warmth_tier: WarmthTierStats[];
  top_companies: CompanyResponsiveness[];
  weekly_activity: WeeklyActivity[];
  avg_warmth_score?: number;
  avg_days_to_response?: number;
}

// --- Follow-ups ---

export interface FollowUpItem {
  request_id: string;
  target_company: string;
  target_role_title?: string;
  contact_name?: string;
  status: string;
  next_follow_up_at: string;
  follow_up_count: number;
  days_overdue: number;
}

// --- Message Drafts ---

export interface MessageDraftGenerate {
  referral_request_id: string;
  channel?: "linkedin_dm" | "email" | "whatsapp";
  template_type?: string;
  is_follow_up?: boolean;
}

export interface MessageDraftUpdate {
  message_body_edited: string;
}

export interface MessageDraftRegenerate {
  feedback?: string;
}

export interface MessageDraftFinalize {
  sent_via: "linkedin_dm" | "email" | "whatsapp";
}

export interface MessageDraft {
  id: string;
  referral_request_id: string;
  user_id: string;
  template_type: string;
  subject_line?: string;
  message_body: string;
  message_body_edited?: string;
  generation_context: Record<string, unknown>;
  ai_provider?: string;
  ai_model?: string;
  is_finalized: boolean;
  sent_via?: string;
  version: number;
  created_at?: string;
}

// --- Incoming Referral Requests (for referrers) ---

export interface IncomingReferralRequest {
  id: string;
  user_id: string;
  target_company: string;
  target_role_title?: string;
  referral_channel: string;
  warmth_score?: number;
  status: string;
  decline_reason?: string;
  created_at?: string;
  requester_name?: string;
  requester_headline?: string;
  requester_skills: string[];
  requester_experience?: number;
  requester_is_fresher: boolean;
}

export type DeclineReason =
  | "not_hiring"
  | "not_qualified"
  | "at_capacity"
  | "dont_know_role"
  | "other";

export interface ReferrerRequestAction {
  action: "accept" | "decline";
  note?: string;
  decline_reason?: DeclineReason;
}

// --- Referrer Profiles ---

export interface ReferrerProfileCreate {
  company_name: string;
  job_title?: string;
  department?: string;
  display_name: string;
  bio?: string;
  alma_mater?: string;
  max_referrals_per_month?: number;
  preferred_roles?: string[];
  preferred_experience_min?: number;
  preferred_experience_max?: number;
}

export interface ReferrerProfile {
  id: string;
  user_id: string;
  company_name: string;
  company_normalized: string;
  job_title?: string;
  department?: string;
  display_name: string;
  bio?: string;
  alma_mater?: string;
  is_active: boolean;
  max_referrals_per_month: number;
  referrals_this_month: number;
  preferred_roles: string[];
  preferred_experience_min: number;
  preferred_experience_max: number;
  total_referrals_given: number;
  successful_referrals: number;
  created_at?: string;
  updated_at?: string;
}

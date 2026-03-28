export interface Education {
  degree: string;
  college: string;
  year?: number;
  gpa?: number;
}

export interface WorkExperience {
  title: string;
  company: string;
  from_date?: string;
  to_date?: string;
  description?: string;
}

export interface Preferences {
  desired_role?: string;
  min_salary_lpa?: number;
  locations: string[];
  remote_ok: boolean;
  company_types: string[];
}

export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  phone?: string;
  location_city?: string;
  years_experience: number;
  is_fresher: boolean;
  skills: string[];
  education: Education[];
  work_experience: WorkExperience[];
  resume_url?: string;
  resume_parsed?: Record<string, unknown>;
  preferences?: Preferences;
  linkedin_profile_url?: string;
  linkedin_connected: boolean;
  connections_count: number;
  is_referrer: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProfileCreate {
  full_name: string;
  phone?: string;
  location_city?: string;
  years_experience?: number;
  is_fresher?: boolean;
  skills?: string[];
  education?: Education[];
  work_experience?: WorkExperience[];
  preferences?: Preferences;
  linkedin_profile_url?: string;
}

export interface ProfileUpdate extends Partial<ProfileCreate> {}

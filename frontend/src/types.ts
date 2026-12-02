export type Category = "it_jobs" | "internships" | "government" | "banking";
export type Eligibility =
  | "eligible"
  | "possibly_eligible"
  | "not_eligible"
  | "insufficient_information";

export interface User {
  id: string;
  email: string | null;
  name: string | null;
  is_demo: boolean;
  onboarding_completed?: boolean;
  profile_completion?: number;
}

export interface Match {
  opportunity_id: string;
  eligibility: Eligibility;
  relevance_score: number;
  score_breakdown: Record<string, number>;
  matching_skills: string[];
  missing_skills: string[];
  explanation: string;
  next_steps: string[];
  computed_at?: string | null;
}

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  category: Category;
  role_family: string | null;
  description: string;
  location: string | null;
  state: string | null;
  work_mode: string | null;
  employment_type: string | null;
  qualification: string | null;
  degree_specializations: string[];
  min_graduation_year: number | null;
  max_graduation_year: number | null;
  min_cgpa: number | null;
  experience_min_years: number | null;
  required_skills: string[];
  preferred_skills: string[];
  salary_min: number | null;
  salary_max: number | null;
  salary_text: string | null;
  application_url: string | null;
  source_url: string | null;
  published_at: string | null;
  deadline: string | null;
  last_verified_at: string | null;
  verification_status: string;
  is_demo: boolean;
  government_level: string | null;
  exam_name: string | null;
  is_saved: boolean;
  match: Match | null;
  eligibility_rules?: EligibilityRule[];
  source?: OpportunitySource | null;
}

export interface EligibilityRule {
  id: string;
  rule_type: string;
  field: string;
  operator: string;
  value: string | null;
  description: string | null;
  is_mandatory: boolean;
}

export interface OpportunitySource {
  id: string;
  name: string;
  organization: string;
  base_url: string;
  source_type: string;
  is_authorized: boolean;
  last_synced_at: string | null;
  opportunity_count?: number;
}

export interface Project {
  id?: string;
  title: string;
  description?: string | null;
  tech_stack: string[];
  link?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface Experience {
  id?: string;
  company: string;
  role: string;
  description?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_internship: boolean;
}

export interface Certification {
  id?: string;
  name: string;
  issuer?: string | null;
  issue_date?: string | null;
  credential_url?: string | null;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  education_qualification: string | null;
  degree: string | null;
  specialization: string | null;
  college_name: string | null;
  graduation_year: number | null;
  cgpa: number | null;
  backlog_status: string | null;
  skills: string[];
  programming_languages: string[];
  tools: string[];
  internship_experience: string | null;
  preferred_roles: string[];
  preferred_industries: string[];
  preferred_locations: string[];
  work_mode: string | null;
  expected_salary: string | null;
  government_jobs: boolean;
  banking_jobs: boolean;
  category: string | null;
  reservation: string | null;
  onboarding_completed: boolean;
  profile_completion: number;
  projects: Project[];
  experiences: Experience[];
  certifications: Certification[];
}

export type ApplicationStatus =
  | "interested"
  | "saved"
  | "preparing"
  | "applied"
  | "assessment"
  | "interview"
  | "selected"
  | "rejected"
  | "withdrawn";

export interface Application {
  id: string;
  opportunity_id: string | null;
  company: string;
  role: string;
  application_url: string | null;
  applied_on: string | null;
  deadline: string | null;
  status: ApplicationStatus;
  notes: string | null;
  interview_date: string | null;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ChatMessage {
  id?: string;
  conversation_id?: string;
  role: "user" | "assistant";
  content: string;
  created_at?: string;
}

export interface ChatSource {
  title: string;
  organization: string;
  url: string | null;
  verification_status: string;
  is_demo: boolean;
}

export interface ResumeRecord {
  id: string;
  filename: string;
  file_type: string;
  file_size: number;
  created_at: string;
}

export interface ResumeAnalysis {
  id: string;
  resume_id: string;
  opportunity_id: string | null;
  score: number;
  strengths: string[];
  issues: string[];
  recommendations: string[];
  missing_skills: string[];
  ats_tips: string[];
  summary_suggestion: string | null;
  score_breakdown: Record<string, number>;
  provider: string;
  created_at: string;
}

export interface RoadmapItem {
  id: string;
  title: string;
  description?: string;
  duration?: string;
  resource?: { title?: string; url?: string; type?: string } | null;
  [key: string]: unknown;
}

export interface Roadmap {
  id: string;
  target_role: string;
  daily_minutes: number;
  plan: {
    target_role?: string;
    phases: Array<{
      title: string;
      weeks?: string;
      description?: string;
      items: RoadmapItem[];
    }>;
    [key: string]: unknown;
  };
  progress_percent: number;
  completed_item_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface DashboardData {
  greeting_name: string;
  stats: {
    matched_opportunities: number;
    eligible_opportunities: number;
    possibly_eligible: number;
    saved_jobs: number;
    applications: number;
    interviews: number;
    profile_completion: number;
    skills_identified: number;
  };
  charts: {
    applications_over_time: Array<{ month: string; count: number }>;
    categories: Array<{ name: string; key: string; value: number }>;
    skills_analysis: Array<{ name: string; level: number; source: string }>;
    application_status: Array<{ name: string; key: string; value: number }>;
    weekly_activity: Array<{
      day: string;
      date: string;
      applications: number;
      matches: number;
    }>;
  };
  recommended: Opportunity[];
  latest: Opportunity[];
  internships: Opportunity[];
  government: Opportunity[];
  banking: Opportunity[];
  deadlines: Opportunity[];
  notifications: NotificationItem[];
  unread_notifications: number;
  ai_suggestions: string[];
  weights: Record<string, number>;
  demo_data_present: boolean;
  integrations: { gemini_configured: boolean };
  generated_at: string;
}

export interface RuntimeConfig {
  app: string;
  tagline: string;
  environment: string;
  integrations: {
    supabase: boolean;
    gemini: boolean;
    demo_auth: boolean;
    database: string;
    storage: string;
  };
  limits: { max_upload_mb: number; rate_limit_per_minute: number };
  scoring_weights: Record<string, number>;
  weight_labels: Record<string, string>;
  required_setup: string[];
  notices: string[];
}

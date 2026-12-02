import type {
  Application,
  ApplicationStatus,
  ChatMessage,
  ChatSource,
  DashboardData,
  NotificationItem,
  Opportunity,
  OpportunitySource,
  Profile,
  ResumeAnalysis,
  ResumeRecord,
  Roadmap,
  RuntimeConfig,
  User,
} from "@/types";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");
const TOKEN_KEY = "careerpilot.access_token";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api<T>(
  path: string,
  options: RequestInit & { rawBody?: boolean } = {},
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !options.rawBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError("Cannot reach the CareerPilot API. Check that the backend is running.", 0);
  }

  if (response.status === 401) {
    setToken(null);
    if (!path.startsWith("/auth/") && window.location.pathname !== "/login") {
      window.dispatchEvent(new CustomEvent("careerpilot:unauthorized"));
    }
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  if (!response.ok) {
    const body = payload as { detail?: string | Array<{ msg?: string }> } | undefined;
    let message = `Request failed (${response.status}).`;
    if (typeof body?.detail === "string") message = body.detail;
    else if (Array.isArray(body?.detail)) message = body.detail.map((item) => item.msg || "Invalid value").join("; ");
    else if (typeof payload === "string") message = payload.slice(0, 300);
    throw new ApiError(message, response.status, payload);
  }
  return payload as T;
}

export const apiClient = {
  health: () => api<{ status: string; version: string; database: string }>("/health"),
  config: () => api<RuntimeConfig>("/config/status"),

  demoLogin: (email: string, name: string) =>
    api<{ access_token: string; user: User; demo: boolean }>("/auth/demo-session", {
      method: "POST",
      body: JSON.stringify({ email, name }),
    }).then((result) => {
      setToken(result.access_token);
      return result;
    }),
  me: () => api<User>("/auth/me"),
  logout: () => setToken(null),

  profile: () => api<Profile>("/profile"),
  updateProfile: (payload: Partial<Profile>) =>
    api<Profile>("/profile", { method: "PUT", body: JSON.stringify(payload) }),
  preferences: () =>
    api<{
      weights: Record<string, number>;
      defaults: Record<string, number>;
      email_notifications: boolean;
      reminder_days: number;
    }>("/preferences"),
  updatePreferences: (payload: {
    weights?: Record<string, number>;
    email_notifications?: boolean;
    reminder_days?: number;
  }) =>
    api<{
      weights: Record<string, number>;
      defaults: Record<string, number>;
      email_notifications: boolean;
      reminder_days: number;
    }>("/preferences", { method: "PUT", body: JSON.stringify(payload) }),

  categories: () =>
    api<{
      categories: Array<{ key: string; count: number }>;
      roles: Array<{ name: string; count: number }>;
      states: Array<{ name: string; count: number }>;
      organizations: Array<{ name: string; count: number }>;
      demo_data_present: boolean;
    }>("/opportunities/categories"),
  sources: () => api<OpportunitySource[]>("/opportunities/sources"),
  opportunities: (params: Record<string, string | number | boolean | undefined>) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
    });
    return api<{
      items: Opportunity[];
      total: number;
      page: number;
      page_size: number;
      pages: number;
      demo_data_present: boolean;
      weights: Record<string, number>;
    }>(`/opportunities?${query.toString()}`);
  },
  recommended: (limit = 8) =>
    api<{
      items: Opportunity[];
      demo_data_present: boolean;
      weights: Record<string, number>;
    }>(`/opportunities/recommended?limit=${limit}`),
  opportunity: (id: string) => api<Opportunity>(`/opportunities/${encodeURIComponent(id)}`),

  saved: () => api<{ items: Array<{ id: string; opportunity: Opportunity; created_at: string }> }>("/saved-jobs"),
  save: (opportunityId: string) =>
    api<{ saved: boolean; id: string }>(`/saved-jobs/${encodeURIComponent(opportunityId)}`, { method: "POST" }),
  unsave: (opportunityId: string) =>
    api<{ saved: boolean }>(`/saved-jobs/${encodeURIComponent(opportunityId)}`, { method: "DELETE" }),

  analyzeMatches: (opportunityIds?: string[]) =>
    api<{
      items: Array<{ opportunity: Opportunity; match: { eligibility: string; relevance_score: number; explanation: string; missing_skills: string[]; next_steps: string[] } }>;
      summary: Record<string, number>;
      demo_data_present: boolean;
    }>("/matching/analyze", {
      method: "POST",
      body: JSON.stringify(opportunityIds ? { opportunity_ids: opportunityIds } : {}),
    }),
  matchHistory: () =>
    api<{
      items: Array<{ opportunity: Opportunity; match: Record<string, unknown> }>;
      summary: Record<string, number>;
      demo_data_present: boolean;
    }>("/matching/results"),

  applications: () =>
    api<{
      items: Application[];
      total: number;
      statuses: Record<string, string>;
    }>("/applications"),
  createApplication: (payload: Partial<Application>) =>
    api<Application>("/applications", { method: "POST", body: JSON.stringify(payload) }),
  updateApplication: (id: string, payload: Partial<Application>) =>
    api<Application>(`/applications/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteApplication: (id: string) => api<void>(`/applications/${id}`, { method: "DELETE" }),
  applicationSummary: () => api<Record<string, number | Record<string, number>>>("/applications/summary"),

  uploadResume: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{
      resume: ResumeRecord;
      extracted_characters: number;
      privacy_note: string;
    }>("/resume/upload", { method: "POST", body: form, rawBody: true });
  },
  analyzeResume: (resumeId: string, opportunityId?: string) =>
    api<{
      analysis: ResumeAnalysis;
      meta: Record<string, unknown>;
      disclaimer: string | null;
      privacy_note: string;
    }>("/resume/analyze", {
      method: "POST",
      body: JSON.stringify({ resume_id: resumeId, opportunity_id: opportunityId || null }),
    }),
  resumeHistory: () =>
    api<{
      items: Array<{ resume: ResumeRecord; latest_analysis: ResumeAnalysis | null }>;
    }>("/resume/history"),
  deleteResume: (id: string) => api<void>(`/resume/${id}`, { method: "DELETE" }),

  chat: (message: string, conversationId?: string) =>
    api<{
      conversation_id: string;
      message: string;
      provider: string;
      degraded: boolean;
      sources: ChatSource[];
      disclaimer: string | null;
      message_id: string;
    }>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ message, conversation_id: conversationId || null }),
    }),
  conversations: () =>
    api<{
      items: Array<{ id: string; title: string; created_at: string; updated_at: string }>;
    }>("/assistant/conversations"),
  messages: (conversationId: string) =>
    api<{ conversation: { id: string; title: string }; items: ChatMessage[] }>(
      `/assistant/conversations/${conversationId}/messages`,
    ),
  deleteConversation: (conversationId: string) =>
    api<{ deleted: boolean }>(`/assistant/conversations/${conversationId}`, { method: "DELETE" }),

  skills: (targetRole?: string) =>
    api<{
      catalog: Array<{ id: string; name: string; category: string; description: string | null }>;
      user_skills: Array<{
        id: string;
        skill_id: string;
        proficiency: number;
        target_proficiency: number;
        skill: { id: string; name: string; category: string; description: string | null } | null;
      }>;
      target_role: string | null;
      required_skills: string[];
      gaps: string[];
      roadmap: Roadmap | null;
      daily_options: number[];
      role_skill_map: string[];
    }>(`/skills${targetRole ? `?target_role=${encodeURIComponent(targetRole)}` : ""}`),
  addSkill: (payload: { skill_id?: string; name?: string; proficiency: number; target_proficiency: number }) =>
    api<Record<string, unknown>>("/skills", { method: "POST", body: JSON.stringify(payload) }),
  removeSkill: (id: string) => api<void>(`/skills/${id}`, { method: "DELETE" }),
  getRoadmap: (targetRole?: string, dailyMinutes = 60, refresh = false) =>
    api<Roadmap>(
      `/skills/roadmap?${new URLSearchParams({
        ...(targetRole ? { target_role: targetRole } : {}),
        daily_minutes: String(dailyMinutes),
        refresh: String(refresh),
      }).toString()}`,
    ),
  createRoadmap: (targetRole: string | null, dailyMinutes: number) =>
    api<Roadmap>("/skills/roadmap", {
      method: "POST",
      body: JSON.stringify({ target_role: targetRole, daily_minutes: dailyMinutes }),
    }),
  updateProgress: (itemId: string, completed: boolean) =>
    api<Roadmap>("/skills/roadmap/progress", {
      method: "PUT",
      body: JSON.stringify({ item_id: itemId, completed }),
    }),

  notifications: (unreadOnly = false) =>
    api<{ items: NotificationItem[]; unread_count: number; total: number }>(
      `/notifications?unread_only=${unreadOnly}`,
    ),
  markAllRead: () => api<{ updated: number; unread_count: number }>("/notifications/read-all", { method: "PUT" }),
  markRead: (id: string) => api<NotificationItem>(`/notifications/${id}/read`, { method: "PUT" }),
  deleteNotification: (id: string) => api<void>(`/notifications/${id}`, { method: "DELETE" }),

  dashboard: () => api<DashboardData>("/dashboard"),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);
}

export function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

export const STATUS_COLORS: Record<string, string> = {
  eligible: "border-success/30 bg-success/10 text-success",
  possibly_eligible: "border-warning/30 bg-warning/10 text-warning",
  not_eligible: "border-danger/30 bg-danger/10 text-danger",
  insufficient_information: "border-white/15 bg-white/5 text-muted",
  interested: "border-primary/30 bg-primary/10 text-primary",
  saved: "border-white/15 bg-white/5 text-muted",
  preparing: "border-accent/30 bg-accent/10 text-accent",
  applied: "border-primary/30 bg-primary/10 text-primary",
  assessment: "border-warning/30 bg-warning/10 text-warning",
  interview: "border-secondary/30 bg-secondary/10 text-secondary",
  selected: "border-success/30 bg-success/10 text-success",
  rejected: "border-danger/30 bg-danger/10 text-danger",
  withdrawn: "border-white/15 bg-white/5 text-muted",
};

export const STATUS_LABELS: Record<string, string> = {
  eligible: "Eligible",
  possibly_eligible: "Possibly eligible",
  not_eligible: "Not eligible",
  insufficient_information: "Need more info",
  interested: "Interested",
  saved: "Saved",
  preparing: "Preparing",
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
  selected: "Selected",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "interested",
  "saved",
  "preparing",
  "applied",
  "assessment",
  "interview",
  "selected",
  "rejected",
  "withdrawn",
];

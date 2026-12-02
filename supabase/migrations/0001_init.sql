-- CareerPilot AI initial schema for Supabase / PostgreSQL.
--
-- Design notes:
--   * IDs are text (UUID strings) so the same SQLAlchemy models work on SQLite
--     for local evaluation and PostgreSQL in production.
--   * profiles.id mirrors auth.users.id through a trigger; RLS compares
--     user_id with auth.uid()::text.
--   * Public read-only catalogue tables: skills, opportunity_sources,
--     opportunities, eligibility_rules.
--   * Every user-owned table has RLS enabled and ownership policies.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles & user-owned profile data
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id text primary key,
  email text,
  full_name text,
  phone text,
  education_qualification text,
  degree text,
  specialization text,
  college_name text,
  graduation_year integer,
  cgpa double precision,
  backlog_status text,
  skills jsonb not null default '[]'::jsonb,
  programming_languages jsonb not null default '[]'::jsonb,
  tools jsonb not null default '[]'::jsonb,
  internship_experience text,
  preferred_roles jsonb not null default '[]'::jsonb,
  preferred_industries jsonb not null default '[]'::jsonb,
  preferred_locations jsonb not null default '[]'::jsonb,
  work_mode text,
  expected_salary text,
  government_jobs boolean not null default false,
  banking_jobs boolean not null default false,
  category text,
  reservation text,
  onboarding_completed boolean not null default false,
  profile_completion integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ix_profiles_email on public.profiles (email);

create table if not exists public.projects (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  tech_stack jsonb not null default '[]'::jsonb,
  link text,
  start_date text,
  end_date text,
  created_at timestamptz not null default now()
);
create index if not exists ix_projects_user_id on public.projects (user_id);

create table if not exists public.experiences (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  company text not null,
  role text not null,
  description text,
  start_date text,
  end_date text,
  is_internship boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ix_experiences_user_id on public.experiences (user_id);

create table if not exists public.certifications (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  name text not null,
  issuer text,
  issue_date text,
  credential_url text,
  created_at timestamptz not null default now()
);
create index if not exists ix_certifications_user_id on public.certifications (user_id);

-- ---------------------------------------------------------------------------
-- Public skill catalogue
-- ---------------------------------------------------------------------------
create table if not exists public.skills (
  id text primary key default gen_random_uuid()::text,
  name text not null unique,
  category text not null default 'general',
  description text
);
create index if not exists ix_skills_name on public.skills (name);

create table if not exists public.user_skills (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  skill_id text not null references public.skills(id) on delete cascade,
  proficiency integer not null default 2 check (proficiency between 1 and 5),
  target_proficiency integer not null default 4 check (target_proficiency between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_user_skill unique (user_id, skill_id)
);
create index if not exists ix_user_skills_user_id on public.user_skills (user_id);

-- ---------------------------------------------------------------------------
-- Opportunity catalogue
-- ---------------------------------------------------------------------------
create table if not exists public.opportunity_sources (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  organization text not null,
  base_url text not null,
  source_type text not null default 'official_website',
  is_authorized boolean not null default true,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.opportunities (
  id text primary key default gen_random_uuid()::text,
  source_id text references public.opportunity_sources(id) on delete set null,
  title text not null,
  organization text not null,
  category text not null,
  role_family text,
  description text not null default '',
  location text,
  state text,
  work_mode text,
  employment_type text,
  qualification text,
  degree_specializations jsonb not null default '[]'::jsonb,
  min_graduation_year integer,
  max_graduation_year integer,
  min_cgpa double precision,
  experience_min_years double precision not null default 0,
  required_skills jsonb not null default '[]'::jsonb,
  preferred_skills jsonb not null default '[]'::jsonb,
  salary_min double precision,
  salary_max double precision,
  salary_text text,
  application_url text,
  source_url text,
  published_at timestamptz,
  deadline date,
  last_verified_at timestamptz,
  verification_status text not null default 'unverified',
  is_demo boolean not null default false,
  government_level text,
  exam_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_opportunities_title on public.opportunities (title);
create index if not exists ix_opportunities_organization on public.opportunities (organization);
create index if not exists ix_opportunities_category on public.opportunities (category);
create index if not exists ix_opportunities_role_family on public.opportunities (role_family);
create index if not exists ix_opportunities_state on public.opportunities (state);
create index if not exists ix_opportunities_deadline on public.opportunities (deadline);
create index if not exists ix_opportunities_verification_status on public.opportunities (verification_status);
create index if not exists ix_opportunities_is_demo on public.opportunities (is_demo);
create index if not exists ix_opportunities_category_deadline on public.opportunities (category, deadline);

create table if not exists public.eligibility_rules (
  id text primary key default gen_random_uuid()::text,
  opportunity_id text not null references public.opportunities(id) on delete cascade,
  rule_type text not null,
  field text not null,
  operator text not null default 'gte',
  value text not null,
  description text,
  is_mandatory boolean not null default true
);
create index if not exists ix_eligibility_rules_opportunity_id on public.eligibility_rules (opportunity_id);

-- ---------------------------------------------------------------------------
-- Personalisation, tracking and AI records
-- ---------------------------------------------------------------------------
create table if not exists public.job_matches (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  opportunity_id text not null references public.opportunities(id) on delete cascade,
  eligibility text not null default 'insufficient_information',
  relevance_score integer not null default 0,
  score_breakdown jsonb not null default '{}'::jsonb,
  matching_skills jsonb not null default '[]'::jsonb,
  missing_skills jsonb not null default '[]'::jsonb,
  explanation text not null default '',
  next_steps jsonb not null default '[]'::jsonb,
  computed_at timestamptz not null default now(),
  constraint uq_user_opportunity_match unique (user_id, opportunity_id)
);
create index if not exists ix_job_matches_user_id on public.job_matches (user_id);

create table if not exists public.saved_jobs (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  opportunity_id text not null references public.opportunities(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uq_saved_job unique (user_id, opportunity_id)
);
create index if not exists ix_saved_jobs_user_id on public.saved_jobs (user_id);

create table if not exists public.applications (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  opportunity_id text references public.opportunities(id) on delete set null,
  company text not null,
  role text not null,
  application_url text,
  applied_on date,
  deadline date,
  status text not null default 'interested',
  notes text,
  interview_date timestamptz,
  follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_applications_user_id on public.applications (user_id);
create index if not exists ix_applications_status on public.applications (status);
create index if not exists ix_applications_user_status on public.applications (user_id, status);

create table if not exists public.resumes (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  filename text not null,
  storage_path text,
  file_type text not null,
  file_size integer not null,
  extracted_text text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists ix_resumes_user_id on public.resumes (user_id);

create table if not exists public.resume_analyses (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  resume_id text not null references public.resumes(id) on delete cascade,
  opportunity_id text references public.opportunities(id) on delete set null,
  score integer not null default 0,
  strengths jsonb not null default '[]'::jsonb,
  issues jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  missing_skills jsonb not null default '[]'::jsonb,
  ats_tips jsonb not null default '[]'::jsonb,
  summary_suggestion text,
  score_breakdown jsonb not null default '{}'::jsonb,
  provider text not null default 'rules_engine',
  created_at timestamptz not null default now()
);
create index if not exists ix_resume_analyses_user_id on public.resume_analyses (user_id);
create index if not exists ix_resume_analyses_resume_id on public.resume_analyses (resume_id);

create table if not exists public.learning_roadmaps (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  target_role text not null,
  daily_minutes integer not null default 60,
  plan jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_learning_roadmaps_user_id on public.learning_roadmaps (user_id);

create table if not exists public.learning_progress (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  roadmap_id text not null references public.learning_roadmaps(id) on delete cascade,
  item_id text not null,
  completed boolean not null default false,
  completed_at timestamptz,
  constraint uq_learning_item unique (user_id, roadmap_id, item_id)
);
create index if not exists ix_learning_progress_user_id on public.learning_progress (user_id);

create table if not exists public.conversations (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_conversations_user_id on public.conversations (user_id);

create table if not exists public.messages (
  id text primary key default gen_random_uuid()::text,
  conversation_id text not null references public.conversations(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  role text not null,
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists ix_messages_conversation_id on public.messages (conversation_id);
create index if not exists ix_messages_user_id on public.messages (user_id);

create table if not exists public.notifications (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  type text not null default 'system',
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ix_notifications_user_id on public.notifications (user_id);

create table if not exists public.user_preferences (
  id text primary key default gen_random_uuid()::text,
  user_id text not null unique references public.profiles(id) on delete cascade,
  weights jsonb not null default '{}'::jsonb,
  email_notifications boolean not null default false,
  reminder_days integer not null default 3 check (reminder_days between 1 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ix_user_preferences_user_id on public.user_preferences (user_id);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_user_skills_updated_at on public.user_skills;
create trigger trg_user_skills_updated_at before update on public.user_skills
for each row execute function public.set_updated_at();

drop trigger if exists trg_opportunities_updated_at on public.opportunities;
create trigger trg_opportunities_updated_at before update on public.opportunities
for each row execute function public.set_updated_at();

drop trigger if exists trg_applications_updated_at on public.applications;
create trigger trg_applications_updated_at before update on public.applications
for each row execute function public.set_updated_at();

drop trigger if exists trg_learning_roadmaps_updated_at on public.learning_roadmaps;
create trigger trg_learning_roadmaps_updated_at before update on public.learning_roadmaps
for each row execute function public.set_updated_at();

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at before update on public.conversations
for each row execute function public.set_updated_at();

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at before update on public.user_preferences
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create a profile for each Supabase Auth user
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id::text,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do update
    set email = excluded.email
  ;
  insert into public.user_preferences (user_id)
  values (new.id::text)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.experiences enable row level security;
alter table public.certifications enable row level security;
alter table public.user_skills enable row level security;
alter table public.job_matches enable row level security;
alter table public.saved_jobs enable row level security;
alter table public.applications enable row level security;
alter table public.resumes enable row level security;
alter table public.resume_analyses enable row level security;
alter table public.learning_roadmaps enable row level security;
alter table public.learning_progress enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.user_preferences enable row level security;

alter table public.skills enable row level security;
alter table public.opportunity_sources enable row level security;
alter table public.opportunities enable row level security;
alter table public.eligibility_rules enable row level security;

-- Public catalogue is readable by authenticated and anonymous clients.
drop policy if exists "catalogue_read_skills" on public.skills;
create policy "catalogue_read_skills" on public.skills for select using (true);
drop policy if exists "catalogue_read_sources" on public.opportunity_sources;
create policy "catalogue_read_sources" on public.opportunity_sources for select using (true);
drop policy if exists "catalogue_read_opportunities" on public.opportunities;
create policy "catalogue_read_opportunities" on public.opportunities for select using (true);
drop policy if exists "catalogue_read_eligibility" on public.eligibility_rules;
create policy "catalogue_read_eligibility" on public.eligibility_rules for select using (true);

-- Profiles: owner read/update/insert. The auth trigger uses security definer.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid()::text);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (id = auth.uid()::text);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()::text) with check (id = auth.uid()::text);

-- Generic owner policies for user-owned tables.
drop policy if exists "projects_owner_all" on public.projects;
create policy "projects_owner_all" on public.projects for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "experiences_owner_all" on public.experiences;
create policy "experiences_owner_all" on public.experiences for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "certifications_owner_all" on public.certifications;
create policy "certifications_owner_all" on public.certifications for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "user_skills_owner_all" on public.user_skills;
create policy "user_skills_owner_all" on public.user_skills for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "job_matches_owner_all" on public.job_matches;
create policy "job_matches_owner_all" on public.job_matches for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "saved_jobs_owner_all" on public.saved_jobs;
create policy "saved_jobs_owner_all" on public.saved_jobs for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "applications_owner_all" on public.applications;
create policy "applications_owner_all" on public.applications for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "resumes_owner_all" on public.resumes;
create policy "resumes_owner_all" on public.resumes for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "resume_analyses_owner_all" on public.resume_analyses;
create policy "resume_analyses_owner_all" on public.resume_analyses for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "learning_roadmaps_owner_all" on public.learning_roadmaps;
create policy "learning_roadmaps_owner_all" on public.learning_roadmaps for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "learning_progress_owner_all" on public.learning_progress;
create policy "learning_progress_owner_all" on public.learning_progress for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "conversations_owner_all" on public.conversations;
create policy "conversations_owner_all" on public.conversations for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "messages_owner_all" on public.messages;
create policy "messages_owner_all" on public.messages for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "notifications_owner_all" on public.notifications;
create policy "notifications_owner_all" on public.notifications for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);
drop policy if exists "user_preferences_owner_all" on public.user_preferences;
create policy "user_preferences_owner_all" on public.user_preferences for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Storage bucket for resumes (private).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', false)
on conflict (id) do nothing;

drop policy if exists "resume_files_select_own" on storage.objects;
create policy "resume_files_select_own" on storage.objects
for select using (bucket_id = 'resumes' and owner = auth.uid());

drop policy if exists "resume_files_insert_own" on storage.objects;
create policy "resume_files_insert_own" on storage.objects
for insert with check (bucket_id = 'resumes' and owner = auth.uid());

drop policy if exists "resume_files_update_own" on storage.objects;
create policy "resume_files_update_own" on storage.objects
for update using (bucket_id = 'resumes' and owner = auth.uid());

drop policy if exists "resume_files_delete_own" on storage.objects;
create policy "resume_files_delete_own" on storage.objects
for delete using (bucket_id = 'resumes' and owner = auth.uid());

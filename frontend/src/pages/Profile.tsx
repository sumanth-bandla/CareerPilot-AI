import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BriefcaseBusiness,
  CheckCircle2,
  FolderGit2,
  GraduationCap,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { apiClient, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, ErrorState, Field, Input, PageHeader, ProgressBar, Select, Spinner, Textarea, cn } from "@/components/ui";
import type { Profile } from "@/types";

function Chips({ values, onChange, placeholder }: { values: string[]; onChange: (values: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  return (
    <div className="flex flex-wrap gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      {values.map((value) => (
        <span key={value} className="badge border-primary/25 bg-primary/10 text-primary">
          {value}
          <button type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((item) => item !== value))}>
            <Trash2 className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            const clean = draft.trim();
            if (clean && !values.some((item) => item.toLowerCase() === clean.toLowerCase())) onChange([...values, clean]);
            setDraft("");
          }
        }}
        placeholder={values.length ? "Add another…" : placeholder}
        className="min-w-[140px] flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted/60"
      />
    </div>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: apiClient.profile });
  const [draft, setDraft] = useState<Profile | null>(null);
  const [tab, setTab] = useState<"basics" | "education" | "skills" | "projects">("basics");

  useEffect(() => {
    if (profileQuery.data) setDraft(profileQuery.data);
  }, [profileQuery.data]);

  const save = useMutation({
    mutationFn: (payload: Partial<Profile>) => apiClient.updateProfile(payload),
    onSuccess: () => {
      toast("Profile saved", "success");
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  if (profileQuery.isLoading || !draft) return <Spinner label="Loading your profile…" />;
  if (profileQuery.isError) return <ErrorState message={errorMessage(profileQuery.error)} retry={() => void profileQuery.refetch()} />;

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => setDraft({ ...draft, [key]: value });
  const completion = draft.profile_completion || 0;

  const tabs = [
    { key: "basics", label: "Basics", icon: UserRound },
    { key: "education", label: "Education", icon: GraduationCap },
    { key: "skills", label: "Skills & goals", icon: Sparkles },
    { key: "projects", label: "Projects & experience", icon: FolderGit2 },
  ] as const;

  return (
    <>
      <PageHeader
        eyebrow="Your profile"
        title="Profile & career identity"
        description="The more accurate your profile, the more trustworthy your eligibility assessments and match scores."
        actions={<Button loading={save.isPending} onClick={() => save.mutate(draft)}><Save className="h-4 w-4" /> Save changes</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/40 to-secondary/40 text-xl font-bold">
              {(draft.full_name || user?.email || "C").slice(0, 2).toUpperCase()}
            </div>
            <h2 className="mt-4 text-lg font-bold">{draft.full_name || "Complete your name"}</h2>
            <p className="text-xs text-muted">{draft.email}</p>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-muted">Profile completion</span>
                <span className="font-semibold text-primary">{completion}%</span>
              </div>
              <ProgressBar value={completion} />
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {draft.onboarding_completed ? <Badge tone="success"><CheckCircle2 className="h-3 w-3" /> Onboarding complete</Badge> : <Badge tone="warning">Onboarding incomplete</Badge>}
              {user?.is_demo && <Badge tone="warning">Demo account</Badge>}
            </div>
          </Card>

          <Card className="p-2">
            {tabs.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition",
                  tab === key ? "bg-primary/10 font-semibold text-text" : "text-muted hover:bg-white/[0.04] hover:text-text",
                )}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </Card>
        </div>

        <Card className="p-5 sm:p-7">
          {tab === "basics" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold">Basic information</h2>
                <p className="mt-1 text-sm text-muted">Used to personalise your workspace and greet you.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name"><Input value={draft.full_name || ""} onChange={(event) => update("full_name", event.target.value)} /></Field>
                <Field label="Email"><Input value={draft.email || ""} disabled /></Field>
                <Field label="Phone"><Input value={draft.phone || ""} onChange={(event) => update("phone", event.target.value)} /></Field>
                <Field label="Work mode preference">
                  <Select value={draft.work_mode || ""} onChange={(event) => update("work_mode", event.target.value)}>
                    <option value="">No preference</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </Select>
                </Field>
              </div>
              <Field label="Internship / project experience summary">
                <Textarea value={draft.internship_experience || ""} onChange={(event) => update("internship_experience", event.target.value)} placeholder="Describe relevant experience using truthful details only…" />
              </Field>
              <div className="flex flex-wrap gap-5 rounded-xl border border-white/[0.06] p-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
                  <input type="checkbox" checked={draft.government_jobs} onChange={(event) => update("government_jobs", event.target.checked)} className="h-4 w-4 accent-[#7788FF]" />
                  Include government opportunities
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
                  <input type="checkbox" checked={draft.banking_jobs} onChange={(event) => update("banking_jobs", event.target.checked)} className="h-4 w-4 accent-[#7788FF]" />
                  Include banking opportunities
                </label>
              </div>
            </div>
          )}

          {tab === "education" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold">Education</h2>
                <p className="mt-1 text-sm text-muted">Required for honest eligibility assessment against qualification rules.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Highest qualification">
                  <Select value={draft.education_qualification || ""} onChange={(event) => update("education_qualification", event.target.value)}>
                    <option value="">Select qualification</option>
                    <option>High School</option>
                    <option>Diploma</option>
                    <option>Bachelor's degree</option>
                    <option>Master's degree</option>
                    <option>PhD / Doctorate</option>
                    <option>Other</option>
                  </Select>
                </Field>
                <Field label="Degree / course"><Input value={draft.degree || ""} onChange={(event) => update("degree", event.target.value)} /></Field>
                <Field label="Specialization"><Input value={draft.specialization || ""} onChange={(event) => update("specialization", event.target.value)} /></Field>
                <Field label="College / university"><Input value={draft.college_name || ""} onChange={(event) => update("college_name", event.target.value)} /></Field>
                <Field label="Graduation year"><Input type="number" min={1950} max={2040} value={draft.graduation_year || ""} onChange={(event) => update("graduation_year", event.target.value ? Number(event.target.value) : null)} /></Field>
                <Field label="CGPA"><Input type="number" step="0.01" min={0} max={10} value={draft.cgpa ?? ""} onChange={(event) => update("cgpa", event.target.value ? Number(event.target.value) : null)} /></Field>
                <Field label="Backlog status"><Input value={draft.backlog_status || ""} onChange={(event) => update("backlog_status", event.target.value)} placeholder="None / 1 active" /></Field>
                <Field label="Reservation category (optional)"><Input value={draft.reservation || ""} onChange={(event) => update("reservation", event.target.value)} placeholder="Only if you choose to share" /></Field>
              </div>
            </div>
          )}

          {tab === "skills" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold">Skills & career goals</h2>
                <p className="mt-1 text-sm text-muted">Press Enter after each entry. These power matching and gap analysis.</p>
              </div>
              <Field label="Skills"><Chips values={draft.skills} onChange={(values) => update("skills", values)} placeholder="Python, SQL, Excel…" /></Field>
              <Field label="Programming languages"><Chips values={draft.programming_languages} onChange={(values) => update("programming_languages", values)} placeholder="Python, JavaScript…" /></Field>
              <Field label="Tools"><Chips values={draft.tools} onChange={(values) => update("tools", values)} placeholder="Git, Power BI, Figma…" /></Field>
              <Field label="Preferred roles"><Chips values={draft.preferred_roles} onChange={(values) => update("preferred_roles", values)} placeholder="Data Analyst…" /></Field>
              <Field label="Preferred locations"><Chips values={draft.preferred_locations} onChange={(values) => update("preferred_locations", values)} placeholder="Hyderabad, Remote…" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Preferred industries"><Chips values={draft.preferred_industries} onChange={(values) => update("preferred_industries", values)} placeholder="Technology, Finance…" /></Field>
                <Field label="Expected salary"><Input value={draft.expected_salary || ""} onChange={(event) => update("expected_salary", event.target.value)} placeholder="₹6–9 LPA" /></Field>
              </div>
            </div>
          )}

          {tab === "projects" && (
            <div className="space-y-7">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">Projects</h2>
                    <p className="mt-1 text-sm text-muted">Real work only — these feed resume feedback and match scores.</p>
                  </div>
                  <Button variant="secondary" onClick={() => update("projects", [...draft.projects, { title: "", description: "", tech_stack: [] }])}>
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {draft.projects.length === 0 && <p className="text-sm text-muted">No projects added yet.</p>}
                  {draft.projects.map((project, index) => (
                    <div key={project.id || index} className="rounded-xl border border-white/[0.07] p-4">
                      <div className="flex items-center justify-between">
                        <Badge tone="primary"><FolderGit2 className="h-3 w-3" /> Project {index + 1}</Badge>
                        <button aria-label="Remove project" onClick={() => update("projects", draft.projects.filter((_item, i) => i !== index))} className="rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Title"><Input value={project.title} onChange={(event) => update("projects", draft.projects.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} /></Field>
                        <Field label="Link"><Input value={project.link || ""} onChange={(event) => update("projects", draft.projects.map((item, i) => i === index ? { ...item, link: event.target.value } : item))} placeholder="https://github.com/…" /></Field>
                      </div>
                      <Field label="Description" className="mt-3"><Textarea value={project.description || ""} onChange={(event) => update("projects", draft.projects.map((item, i) => i === index ? { ...item, description: event.target.value } : item))} /></Field>
                      <Field label="Tech stack" className="mt-3"><Chips values={project.tech_stack} onChange={(values) => update("projects", draft.projects.map((item, i) => i === index ? { ...item, tech_stack: values } : item))} placeholder="React, Python…" /></Field>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">Experience</h2>
                    <p className="mt-1 text-sm text-muted">Internships, part-time or full-time roles.</p>
                  </div>
                  <Button variant="secondary" onClick={() => update("experiences", [...draft.experiences, { company: "", role: "", description: "", is_internship: true }])}>
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {draft.experiences.length === 0 && <p className="text-sm text-muted">No experience added yet.</p>}
                  {draft.experiences.map((experience, index) => (
                    <div key={experience.id || index} className="rounded-xl border border-white/[0.07] p-4">
                      <div className="flex items-center justify-between">
                        <Badge tone="primary"><BriefcaseBusiness className="h-3 w-3" /> Experience {index + 1}</Badge>
                        <button aria-label="Remove experience" onClick={() => update("experiences", draft.experiences.filter((_item, i) => i !== index))} className="rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Company"><Input value={experience.company} onChange={(event) => update("experiences", draft.experiences.map((item, i) => i === index ? { ...item, company: event.target.value } : item))} /></Field>
                        <Field label="Role"><Input value={experience.role} onChange={(event) => update("experiences", draft.experiences.map((item, i) => i === index ? { ...item, role: event.target.value } : item))} /></Field>
                        <Field label="Start (YYYY-MM)"><Input value={experience.start_date || ""} onChange={(event) => update("experiences", draft.experiences.map((item, i) => i === index ? { ...item, start_date: event.target.value } : item))} placeholder="2024-06" /></Field>
                        <Field label="End (YYYY-MM)"><Input value={experience.end_date || ""} onChange={(event) => update("experiences", draft.experiences.map((item, i) => i === index ? { ...item, end_date: event.target.value } : item))} placeholder="2024-08" /></Field>
                      </div>
                      <Field label="Description" className="mt-3"><Textarea value={experience.description || ""} onChange={(event) => update("experiences", draft.experiences.map((item, i) => i === index ? { ...item, description: event.target.value } : item))} /></Field>
                      <label className="mt-3 flex items-center gap-2 text-xs text-muted">
                        <input type="checkbox" checked={experience.is_internship} onChange={(event) => update("experiences", draft.experiences.map((item, i) => i === index ? { ...item, is_internship: event.target.checked } : item))} className="h-4 w-4 accent-[#7788FF]" />
                        This was an internship
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">Certifications</h2>
                    <p className="mt-1 text-sm text-muted">Only add credentials you have actually earned.</p>
                  </div>
                  <Button variant="secondary" onClick={() => update("certifications", [...draft.certifications, { name: "", issuer: "" }])}>
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {draft.certifications.length === 0 && <p className="text-sm text-muted">No certifications added yet.</p>}
                  {draft.certifications.map((certification, index) => (
                    <div key={certification.id || index} className="rounded-xl border border-white/[0.07] p-4">
                      <div className="flex items-center justify-between">
                        <Badge tone="primary"><Award className="h-3 w-3" /> Certification {index + 1}</Badge>
                        <button aria-label="Remove certification" onClick={() => update("certifications", draft.certifications.filter((_item, i) => i !== index))} className="rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Name"><Input value={certification.name} onChange={(event) => update("certifications", draft.certifications.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></Field>
                        <Field label="Issuer"><Input value={certification.issuer || ""} onChange={(event) => update("certifications", draft.certifications.map((item, i) => i === index ? { ...item, issuer: event.target.value } : item))} /></Field>
                        <Field label="Issue date"><Input value={certification.issue_date || ""} onChange={(event) => update("certifications", draft.certifications.map((item, i) => i === index ? { ...item, issue_date: event.target.value } : item))} placeholder="2025-01" /></Field>
                        <Field label="Credential URL"><Input value={certification.credential_url || ""} onChange={(event) => update("certifications", draft.certifications.map((item, i) => i === index ? { ...item, credential_url: event.target.value } : item))} /></Field>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mt-7 flex justify-end border-t border-white/[0.06] pt-5">
            <Button loading={save.isPending} onClick={() => save.mutate(draft)}><Save className="h-4 w-4" /> Save changes</Button>
          </div>
        </Card>
      </div>
    </>
  );
}

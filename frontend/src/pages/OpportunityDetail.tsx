import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  MapPin,
  ShieldAlert,
  Sparkles,
  Wallet,
  XCircle,
} from "lucide-react";
import { apiClient, daysUntil, errorMessage, formatDate, STATUS_COLORS, STATUS_LABELS } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, ErrorState, Field, Input, Select, Spinner, Textarea, cn } from "@/components/ui";
import { DemoBadge, EligibilityBadge } from "@/components/OpportunityCard";
import { APPLICATION_STATUSES } from "@/lib/api";
import type { ApplicationStatus } from "@/types";

const WEIGHT_LABELS: Record<string, string> = {
  skills: "Skills match",
  education: "Education match",
  projects_experience: "Projects & experience",
  role_relevance: "Role relevance",
  location: "Location preference",
  graduation_year: "Graduation year fit",
};

export function OpportunityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tracking, setTracking] = useState(false);
  const [status, setStatus] = useState<ApplicationStatus>("interested");
  const [notes, setNotes] = useState("");

  const opportunityQuery = useQuery({
    queryKey: ["opportunity", id],
    queryFn: () => apiClient.opportunity(id!),
    enabled: Boolean(id),
  });
  const opportunity = opportunityQuery.data;

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!opportunity) return;
      if (opportunity.is_saved) await apiClient.unsave(opportunity.id);
      else await apiClient.save(opportunity.id);
    },
    onSuccess: () => {
      toast(opportunity?.is_saved ? "Removed from saved jobs" : "Saved to your list", "success");
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const trackMutation = useMutation({
    mutationFn: () =>
      apiClient.createApplication({
        opportunity_id: opportunity?.id,
        company: opportunity?.organization || "",
        role: opportunity?.title || "",
        application_url: opportunity?.application_url || opportunity?.source_url || undefined,
        deadline: opportunity?.deadline || undefined,
        status,
        notes: notes || undefined,
      }),
    onSuccess: () => {
      toast("Added to your application tracker", "success");
      setTracking(false);
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  if (opportunityQuery.isLoading) return <Spinner label="Loading opportunity…" />;
  if (opportunityQuery.isError || !opportunity) {
    return <ErrorState message={errorMessage(opportunityQuery.error)} retry={() => void opportunityQuery.refetch()} />;
  }

  const deadlineDays = daysUntil(opportunity.deadline);
  const score = opportunity.match?.relevance_score || 0;

  return (
    <>
      <button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-2 text-sm text-muted transition hover:text-text">
        <ArrowLeft className="h-4 w-4" /> Back to opportunities
      </button>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <DemoBadge isDemo={opportunity.is_demo} />
              <EligibilityBadge opportunity={opportunity} />
              <Badge className="border-white/10 bg-white/5 text-muted">{opportunity.category.replace("_", " ")}</Badge>
              {opportunity.work_mode && <Badge className="border-white/10 bg-white/5 text-muted">{opportunity.work_mode}</Badge>}
            </div>
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{opportunity.title}</h1>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <Building2 className="h-4 w-4" /> {opportunity.organization}
              {opportunity.exam_name && <span className="text-muted/60">· {opportunity.exam_name}</span>}
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                { icon: MapPin, label: "Location", value: [opportunity.location, opportunity.state].filter(Boolean).join(", ") || "Not specified" },
                { icon: GraduationCap, label: "Qualification", value: opportunity.qualification || "See official notification" },
                { icon: Wallet, label: "Compensation", value: opportunity.salary_text || (opportunity.salary_min ? `₹${opportunity.salary_min.toLocaleString("en-IN")}+` : "Not disclosed") },
                { icon: CalendarDays, label: "Deadline", value: opportunity.deadline ? formatDate(opportunity.deadline) : "Not specified" },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                    <Icon className="h-3 w-3" /> {label}
                  </p>
                  <p className="mt-1.5 text-sm text-text">{value}</p>
                </div>
              ))}
            </div>

            {deadlineDays !== null && deadlineDays >= 0 && deadlineDays <= 14 && (
              <div className="mt-4 rounded-xl border border-warning/25 bg-warning/[0.06] px-4 py-3 text-sm text-warning">
                {deadlineDays === 0 ? "The stated deadline is today." : `Only ${deadlineDays} days remain before the stated deadline.`} Confirm on the official source.
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() => {
                  if (opportunity.application_url || opportunity.source_url) {
                    window.open(opportunity.application_url || opportunity.source_url || "", "_blank", "noopener,noreferrer");
                  } else {
                    toast("No application link is available. Use the official notification.", "info");
                  }
                }}
              >
                Open official source <ExternalLink className="h-4 w-4" />
              </Button>
              <Button variant="secondary" loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                <Bookmark className={cn("h-4 w-4", opportunity.is_saved && "fill-current")} />
                {opportunity.is_saved ? "Saved" : "Save role"}
              </Button>
              <Button variant="ghost" onClick={() => setTracking(true)}>
                <CheckCircle2 className="h-4 w-4" /> Track application
              </Button>
            </div>

            {opportunity.is_demo && (
              <div className="mt-5 flex gap-3 rounded-xl border border-warning/20 bg-warning/[0.05] p-4 text-sm leading-relaxed text-muted">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                <div>
                  <p className="font-semibold text-warning">This is a clearly-labelled demo record</p>
                  <p className="mt-1">
                    It is sample data for evaluating CareerPilot. It is not a live verified vacancy. Always confirm the
                    role, dates, salary and eligibility on the official organisation source.
                  </p>
                </div>
              </div>
            )}
          </Card>

          {tracking && (
            <Card className="p-6">
              <h2 className="mb-4 font-semibold">Add to application tracker</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Status">
                  <Select value={status} onChange={(event) => setStatus(event.target.value as ApplicationStatus)}>
                    {APPLICATION_STATUSES.slice(0, 6).map((item) => (
                      <option key={item} value={item}>{STATUS_LABELS[item]}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Role">
                  <Input value={opportunity.title} readOnly />
                </Field>
              </div>
              <Field label="Notes" className="mt-4">
                <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Materials prepared, referral contact, next step…" />
              </Field>
              <div className="mt-4 flex gap-2">
                <Button loading={trackMutation.isPending} onClick={() => trackMutation.mutate()}>Add to tracker</Button>
                <Button variant="ghost" onClick={() => setTracking(false)}>Cancel</Button>
              </div>
            </Card>
          )}

          <Card className="p-6 sm:p-7">
            <h2 className="font-semibold">Role overview</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{opportunity.description}</p>
          </Card>

          {(opportunity.required_skills.length > 0 || opportunity.preferred_skills.length > 0) && (
            <Card className="p-6 sm:p-7">
              <h2 className="font-semibold">Skills</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="label">Required</p>
                  <div className="flex flex-wrap gap-2">
                    {opportunity.required_skills.length ? opportunity.required_skills.map((skill) => (
                      <span key={skill} className="rounded-lg border border-primary/20 bg-primary/[0.06] px-2.5 py-1 text-xs text-primary">{skill}</span>
                    )) : <span className="text-sm text-muted">Not specified</span>}
                  </div>
                </div>
                <div>
                  <p className="label">Preferred</p>
                  <div className="flex flex-wrap gap-2">
                    {opportunity.preferred_skills.length ? opportunity.preferred_skills.map((skill) => (
                      <span key={skill} className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-muted">{skill}</span>
                    )) : <span className="text-sm text-muted">Not specified</span>}
                  </div>
                </div>
              </div>
            </Card>
          )}

          <Card className="p-6 sm:p-7">
            <h2 className="font-semibold">Eligibility criteria</h2>
            <p className="mt-1 text-xs text-muted">Extracted from the notification text. Always verify with the official source.</p>
            <div className="mt-4 space-y-2">
              {opportunity.eligibility_rules && opportunity.eligibility_rules.length ? opportunity.eligibility_rules.map((rule) => (
                <div key={rule.id} className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.06] p-3 text-sm">
                  <div>
                    <p className="font-medium text-text">{rule.description || `${rule.field} ${rule.operator} ${rule.value || ""}`}</p>
                    <p className="mt-0.5 text-xs text-muted">{rule.rule_type.replace("_", " ")} · {rule.field}</p>
                  </div>
                  <Badge tone={rule.is_mandatory ? "danger" : "neutral"}>{rule.is_mandatory ? "Mandatory" : "Preferred"}</Badge>
                </div>
              )) : (
                <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-muted">
                  No structured criteria are stored for this record. Read the official notification before applying.
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Match analysis</p>
                <p className="mt-2 text-4xl font-bold text-gradient">{score}%</p>
              </div>
              <div className={cn("flex h-14 w-14 items-center justify-center rounded-full border-4", score >= 70 ? "border-success/40 text-success" : score >= 45 ? "border-warning/40 text-warning" : "border-white/10 text-muted")}>
                <Sparkles className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4">
              <EligibilityBadge opportunity={opportunity} />
            </div>
            {opportunity.match && (
              <>
                <p className="mt-4 text-sm leading-relaxed text-muted">{opportunity.match.explanation}</p>
                <div className="mt-5 space-y-3">
                  {Object.entries(opportunity.match.score_breakdown).map(([key, value]) => (
                    <div key={key}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-muted">{WEIGHT_LABELS[key] || key.replace("_", " ")}</span>
                        <span className="font-semibold">{Math.round(value)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 grid gap-4">
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Matching skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {opportunity.match.matching_skills.length ? opportunity.match.matching_skills.map((skill) => (
                        <span key={skill} className="rounded-md bg-success/10 px-2 py-1 text-[11px] text-success">{skill}</span>
                      )) : <span className="text-xs text-muted">None detected yet</span>}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-warning"><XCircle className="h-3.5 w-3.5" /> Gaps to close</p>
                    <div className="flex flex-wrap gap-1.5">
                      {opportunity.match.missing_skills.length ? opportunity.match.missing_skills.map((skill) => (
                        <Link key={skill} to="/skills" className="rounded-md bg-warning/10 px-2 py-1 text-[11px] text-warning hover:underline">{skill}</Link>
                      )) : <span className="text-xs text-muted">No skill gaps detected</span>}
                    </div>
                  </div>
                </div>
                {opportunity.match.next_steps.length > 0 && (
                  <div className="mt-5">
                    <p className="mb-2 text-xs font-semibold text-text">Suggested next steps</p>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-muted">
                      {opportunity.match.next_steps.map((step, index) => <li key={index} className="flex gap-2"><span className="text-primary">›</span>{step}</li>)}
                    </ul>
                  </div>
                )}
              </>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="font-semibold">Source & verification</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Verification</span>
                <Badge tone={opportunity.verification_status === "verified" ? "success" : "warning"}>
                  {opportunity.verification_status.replace("_", " ")}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Last checked</span>
                <span className="text-right text-xs">{formatDate(opportunity.last_verified_at, true)}</span>
              </div>
              {opportunity.source && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">Catalogue</span>
                  <span className="text-right text-xs">{opportunity.source.organization}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Demo record</span>
                <Badge tone={opportunity.is_demo ? "warning" : "success"}>{opportunity.is_demo ? "Yes" : "No"}</Badge>
              </div>
            </div>
            {opportunity.source_url && (
              <a href={opportunity.source_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                Official notification <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="font-semibold">Responsible AI notice</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Eligibility is inferred only from the details you provided and the stored notification text. It is not an
              official decision. CareerPilot never submits applications and never guarantees selection or salary.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

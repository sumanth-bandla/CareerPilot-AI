import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { apiClient, errorMessage, STATUS_COLORS, STATUS_LABELS } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { DemoBadge } from "@/components/OpportunityCard";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner, cn } from "@/components/ui";
import type { Eligibility, Opportunity } from "@/types";

const ELIGIBILITY_ICONS: Record<Eligibility, typeof CheckCircle2> = {
  eligible: CheckCircle2,
  possibly_eligible: CircleHelp,
  insufficient_information: AlertTriangle,
  not_eligible: XCircle,
};

const WEIGHT_LABELS: Record<string, string> = {
  skills: "Skills",
  education: "Education",
  projects_experience: "Projects & experience",
  role_relevance: "Role relevance",
  location: "Location",
  graduation_year: "Graduation year",
};

function MatchRow({ opportunity }: { opportunity: Opportunity }) {
  const [open, setOpen] = useState(false);
  const match = opportunity.match;
  const eligibility = (match?.eligibility || "insufficient_information") as Eligibility;
  const Icon = ELIGIBILITY_ICONS[eligibility];

  return (
    <Card className="overflow-hidden">
      <button className="flex w-full items-start gap-4 p-5 text-left" onClick={() => setOpen(!open)}>
        <div className={cn("mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border", STATUS_COLORS[eligibility])}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <DemoBadge isDemo={opportunity.is_demo} />
            <Badge className={STATUS_COLORS[eligibility]}>{STATUS_LABELS[eligibility]}</Badge>
            <span className="text-xs text-muted">{opportunity.organization}</span>
          </div>
          <h3 className="mt-1.5 font-semibold leading-snug">{opportunity.title}</h3>
          <p className="mt-1 line-clamp-1 text-xs text-muted">{match?.explanation}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <p className="text-lg font-bold text-gradient">{match?.relevance_score ?? 0}%</p>
            <p className="text-[10px] uppercase tracking-wider text-muted">relevance</p>
          </div>
          {open ? <ChevronDown className="h-4 w-4 text-muted" /> : <ChevronRight className="h-4 w-4 text-muted" />}
        </div>
      </button>

      {open && match && (
        <div className="border-t border-white/[0.06] bg-white/[0.01] p-5">
          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="label">Score breakdown</p>
              <div className="space-y-3">
                {Object.entries(match.score_breakdown).map(([key, value]) => (
                  <div key={key}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-muted">{WEIGHT_LABELS[key] || key}</span>
                      <span className="font-medium">{Math.round(value)}/100</span>
                    </div>
                    <ProgressBar value={value} />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Matching skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {match.matching_skills.length ? match.matching_skills.map((skill) => (
                    <span key={skill} className="rounded-md bg-success/10 px-2 py-1 text-[11px] text-success">{skill}</span>
                  )) : <span className="text-xs text-muted">None detected</span>}
                </div>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-warning"><AlertTriangle className="h-3.5 w-3.5" /> Skill gaps</p>
                <div className="flex flex-wrap gap-1.5">
                  {match.missing_skills.length ? match.missing_skills.map((skill) => (
                    <span key={skill} className="rounded-md bg-warning/10 px-2 py-1 text-[11px] text-warning">{skill}</span>
                  )) : <span className="text-xs text-muted">No gaps detected</span>}
                </div>
              </div>
            </div>
          </div>
          {match.next_steps.length > 0 && (
            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <p className="mb-2 text-xs font-semibold">Next steps</p>
              <ul className="grid gap-1.5 text-xs leading-relaxed text-muted sm:grid-cols-2">
                {match.next_steps.map((step, index) => (
                  <li key={index} className="flex gap-2"><span className="text-primary">›</span>{step}</li>
                ))}
              </ul>
            </div>
          )}
          <Link to={`/opportunities/${opportunity.id}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            Open full opportunity <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </Card>
  );
}

export function MatchingPage() {
  const [eligibility, setEligibility] = useState<string>("all");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const recommended = useQuery({ queryKey: ["recommended", 30], queryFn: () => apiClient.recommended(30) });
  const analyze = useMutation({
    mutationFn: () => apiClient.analyzeMatches(),
    onSuccess: (result) => {
      toast(`Fresh analysis saved for ${result.summary?.scored ?? result.items.length} opportunities`, "success");
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const items = recommended.data?.items || [];
  const counts = useMemo(() => {
    const base: Record<string, number> = {
      all: items.length,
      eligible: 0,
      possibly_eligible: 0,
      insufficient_information: 0,
      not_eligible: 0,
    };
    items.forEach((item) => {
      const status = item.match?.eligibility || "insufficient_information";
      base[status] = (base[status] || 0) + 1;
    });
    return base;
  }, [items]);
  const filtered = eligibility === "all" ? items : items.filter((item) => (item.match?.eligibility || "insufficient_information") === eligibility);

  return (
    <>
      <PageHeader
        eyebrow="Explainable matching"
        title="AI match analysis"
        description="Eligibility is assessed separately from relevance. Scores never override an official eligibility criterion."
        actions={
          <Button loading={analyze.isPending} onClick={() => analyze.mutate()}>
            <RotateCw className="h-4 w-4" /> Run fresh analysis
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { key: "eligible", label: "Eligible", icon: CheckCircle2, color: "text-success", note: "Meets every stored mandatory criterion" },
          { key: "possibly_eligible", label: "Possibly eligible", icon: CircleHelp, color: "text-warning", note: "Some criteria need verification" },
          { key: "insufficient_information", label: "Need more info", icon: AlertTriangle, color: "text-muted", note: "Profile details are missing" },
          { key: "not_eligible", label: "Not eligible", icon: XCircle, color: "text-danger", note: "At least one mandatory criterion fails" },
        ].map(({ key, label, icon: Icon, color, note }) => (
          <button
            key={key}
            onClick={() => setEligibility(eligibility === key ? "all" : key)}
            className={cn("surface p-5 text-left transition hover:border-primary/25", eligibility === key && "border-primary/40 shadow-glow")}
          >
            <div className="flex items-center justify-between">
              <Icon className={cn("h-5 w-5", color)} />
              <span className="text-2xl font-bold">{counts[key] || 0}</span>
            </div>
            <p className="mt-3 text-sm font-semibold">{label}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{note}</p>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setEligibility("all")}
            className={cn("rounded-lg border px-3 py-1.5 text-xs", eligibility === "all" ? "border-primary/40 bg-primary/10 text-text" : "border-white/10 text-muted")}
          >
            All matches ({counts.all})
          </button>
          {Object.entries(counts).filter(([key]) => key !== "all").map(([key, count]) => (
            <button
              key={key}
              onClick={() => setEligibility(key)}
              className={cn("rounded-lg border px-3 py-1.5 text-xs", eligibility === key ? "border-primary/40 bg-primary/10 text-text" : "border-white/10 text-muted")}
            >
              {STATUS_LABELS[key]} ({count})
            </button>
          ))}
        </div>
        <Link to="/settings" className="inline-flex items-center gap-1.5 text-xs text-muted transition hover:text-text">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Tune scoring weights
        </Link>
      </div>

      {recommended.isLoading ? (
        <Spinner label="Scoring opportunities against your profile…" />
      ) : recommended.isError ? (
        <ErrorState message={errorMessage(recommended.error)} retry={() => void recommended.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="h-5 w-5" />}
          title="No matches in this view"
          description={items.length ? "Try another eligibility filter or run a fresh analysis." : "Complete your profile and add skills so we can score opportunities."}
          action={<Link to="/profile" className="btn-primary">Update profile</Link>}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((opportunity) => <MatchRow key={opportunity.id} opportunity={opportunity} />)}
        </div>
      )}

      <Card className="mt-6 p-5">
        <div className="flex gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">How scoring works</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Relevance blends skills, education, projects/experience, role relevance, location and graduation-year fit.
              Eligibility is a separate rules check against the notification's mandatory criteria. A high relevance score
              does not make you eligible, and a low score does not make you ineligible.
            </p>
            {recommended.data && (
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.entries(recommended.data.weights).map(([key, value]) => (
                  <span key={key} className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-muted">
                    {WEIGHT_LABELS[key] || key}: {Math.round(value)}%
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}

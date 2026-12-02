import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  MapPin,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { apiClient, daysUntil, errorMessage, formatDate, STATUS_COLORS, STATUS_LABELS } from "@/lib/api";
import type { Opportunity } from "@/types";
import { useToast } from "@/hooks/useToast";
import { Badge, cn } from "./ui";

export function EligibilityBadge({ opportunity }: { opportunity: Opportunity }) {
  const status = opportunity.match?.eligibility || "insufficient_information";
  const color = STATUS_COLORS[status] || STATUS_COLORS.insufficient_information;
  return (
    <Badge className={cn("gap-1.5", color)}>
      {status === "eligible" && <CheckCircle2 className="h-3 w-3" />}
      {status === "possibly_eligible" && <ShieldAlert className="h-3 w-3" />}
      {STATUS_LABELS[status] || "Need more info"}
    </Badge>
  );
}

export function DemoBadge({ isDemo }: { isDemo: boolean }) {
  if (!isDemo) return null;
  return (
    <Badge className="border-warning/30 bg-warning/10 text-warning" title="Sample data — not a verified live vacancy">
      DEMO
    </Badge>
  );
}

export function DeadlinePill({ deadline }: { deadline: string | null }) {
  const days = daysUntil(deadline);
  if (!deadline || days === null) return null;
  const urgent = days >= 0 && days <= 7;
  const passed = days < 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs",
        passed ? "text-muted" : urgent ? "text-warning" : "text-muted",
      )}
    >
      <CalendarDays className="h-3.5 w-3.5" />
      {passed ? `Closed ${formatDate(deadline)}` : days === 0 ? "Closes today" : `${days} days left`}
    </span>
  );
}

export function OpportunityCard({ opportunity }: { opportunity: Opportunity }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (opportunity.is_saved) await apiClient.unsave(opportunity.id);
      else await apiClient.save(opportunity.id);
    },
    onSuccess: () => {
      toast(opportunity.is_saved ? "Removed from saved jobs" : "Saved to your list", "success");
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  return (
    <article
      className="surface surface-hover group flex cursor-pointer flex-col p-5"
      onClick={() => navigate(`/opportunities/${opportunity.id}`)}
      role="link"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") navigate(`/opportunities/${opportunity.id}`);
      }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DemoBadge isDemo={opportunity.is_demo} />
        <EligibilityBadge opportunity={opportunity} />
        {opportunity.work_mode && <Badge className="border-white/10 bg-white/5 text-muted">{opportunity.work_mode}</Badge>}
        {opportunity.match && (
          <span className="ml-auto text-xs font-bold text-accent">{opportunity.match.relevance_score}% match</span>
        )}
      </div>

      <h3 className="text-base font-semibold leading-snug text-text transition group-hover:text-primary">
        {opportunity.title}
      </h3>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <Building2 className="h-3.5 w-3.5" /> {opportunity.organization}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        {opportunity.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" /> {opportunity.location}
          </span>
        )}
        {opportunity.qualification && (
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap className="h-3.5 w-3.5" /> {opportunity.qualification}
          </span>
        )}
        {opportunity.salary_text && (
          <span className="inline-flex items-center gap-1.5">
            <Wallet className="h-3.5 w-3.5" /> {opportunity.salary_text}
          </span>
        )}
        {opportunity.published_at && (
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5" /> {formatDate(opportunity.published_at)}
          </span>
        )}
      </div>

      {opportunity.required_skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {opportunity.required_skills.slice(0, 4).map((skill) => (
            <span key={skill} className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-muted">
              {skill}
            </span>
          ))}
          {opportunity.required_skills.length > 4 && (
            <span className="px-1 py-1 text-[11px] text-muted">+{opportunity.required_skills.length - 4}</span>
          )}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4">
        <DeadlinePill deadline={opportunity.deadline} />
        <div className="flex items-center gap-2">
          <button
            aria-label={opportunity.is_saved ? "Remove from saved" : "Save opportunity"}
            className={cn(
              "rounded-lg p-2 transition hover:bg-white/10",
              opportunity.is_saved ? "text-primary" : "text-muted hover:text-text",
            )}
            disabled={saveMutation.isPending}
            onClick={(event) => {
              event.stopPropagation();
              saveMutation.mutate();
            }}
          >
            <Bookmark className={cn("h-4 w-4", opportunity.is_saved && "fill-current")} />
          </button>
          <ArrowUpRight className="h-4 w-4 text-muted transition group-hover:text-primary" />
        </div>
      </div>
    </article>
  );
}

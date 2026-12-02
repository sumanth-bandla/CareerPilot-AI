import { useQuery } from "@tanstack/react-query";
import { Building2, Database, ExternalLink, Globe2, ShieldAlert, ShieldCheck } from "lucide-react";
import { apiClient, errorMessage, formatDate } from "@/lib/api";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";

export function SourcesPage() {
  const sources = useQuery({ queryKey: ["sources"], queryFn: apiClient.sources });
  const categories = useQuery({ queryKey: ["opportunity-categories"], queryFn: apiClient.categories });

  return (
    <>
      <PageHeader
        eyebrow="Official sources"
        title="Where opportunities come from"
        description="CareerPilot links to official recruitment portals. We do not scrape authenticated or prohibited sources and we never fabricate vacancies."
      />

      {categories.data?.demo_data_present && (
        <div className="mb-6 flex gap-3 rounded-xl border border-warning/25 bg-warning/[0.05] p-4 text-sm text-muted">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="font-semibold text-warning">Demo catalogue active</p>
            <p className="mt-1 leading-relaxed">
              The sample opportunities in this workspace are labelled DEMO and are linked to official organisation
              portals for reference. They are not live verified vacancies and must not be treated as current openings.
            </p>
          </div>
        </div>
      )}

      {sources.isLoading ? (
        <Spinner label="Loading official sources…" />
      ) : sources.isError ? (
        <ErrorState message={errorMessage(sources.error)} retry={() => void sources.refetch()} />
      ) : !sources.data?.length ? (
        <EmptyState icon={<Globe2 className="h-5 w-5" />} title="No sources configured" description="Add official recruitment sources in the backend seed or catalogue." />
      ) : (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Official organisations", value: sources.data.length, icon: Building2 },
              { label: "Linked opportunities", value: sources.data.reduce((sum, source) => sum + (source.opportunity_count || 0), 0), icon: Database },
              { label: "Authorised sources", value: sources.data.filter((source) => source.is_authorized).length, icon: ShieldCheck },
            ].map(({ label, value, icon: Icon }) => (
              <Card key={label} className="p-5">
                <Icon className="mb-3 h-5 w-5 text-primary" />
                <p className="text-2xl font-bold">{value}</p>
                <p className="mt-1 text-xs text-muted">{label}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sources.data.map((source) => (
              <Card key={source.id} className="flex flex-col p-5" hover>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Globe2 className="h-5 w-5" />
                  </div>
                  <Badge tone={source.is_authorized ? "success" : "neutral"}>
                    {source.is_authorized ? "Authorised" : "Reference"}
                  </Badge>
                </div>
                <h2 className="mt-4 font-semibold leading-snug">{source.organization}</h2>
                <p className="mt-1 text-xs text-muted">{source.name}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  <span className="rounded-md border border-white/10 px-2 py-0.5 capitalize">{source.source_type.replace("_", " ")}</span>
                  <span>{source.opportunity_count || 0} linked records</span>
                </div>
                <p className="mt-3 text-[10px] text-muted/70">
                  Last synced: {source.last_synced_at ? formatDate(source.last_synced_at, true) : "Not synced"}
                </p>
                <a href={source.base_url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-primary hover:underline">
                  Visit official portal <ExternalLink className="h-3 w-3" />
                </a>
              </Card>
            ))}
          </div>
        </>
      )}

      <Card className="mt-6 p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-success" /> Verification policy</h2>
        <div className="mt-3 grid gap-4 text-xs leading-relaxed text-muted md:grid-cols-3">
          <p><strong className="text-text">No invented data.</strong> We never generate roles, salaries, deadlines or eligibility that are not present in source material.</p>
          <p><strong className="text-text">Always linked.</strong> Every opportunity points back to an official organisation portal for confirmation.</p>
          <p><strong className="text-text">Labelled honestly.</strong> Demo and unverified records carry visible labels wherever they appear.</p>
        </div>
      </Card>
    </>
  );
}

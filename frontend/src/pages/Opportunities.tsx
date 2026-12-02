import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { apiClient, errorMessage } from "@/lib/api";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Select, Spinner } from "@/components/ui";

type Params = {
  q: string;
  category: string;
  role: string;
  location: string;
  state: string;
  work_mode: string;
  employment_type: string;
  qualification: string;
  graduation_year: string;
  experience_max: string;
  salary_min: string;
  deadline_before: string;
  skills: string;
  eligibility: string;
  min_score: string;
  sort: string;
  include_expired: boolean;
  include_demo: boolean;
};

const EMPTY_PARAMS: Params = {
  q: "",
  category: "",
  role: "",
  location: "",
  state: "",
  work_mode: "",
  employment_type: "",
  qualification: "",
  graduation_year: "",
  experience_max: "",
  salary_min: "",
  deadline_before: "",
  skills: "",
  eligibility: "",
  min_score: "",
  sort: "latest",
  include_expired: false,
  include_demo: true,
};

const CATEGORY_TABS = [
  { key: "", label: "All opportunities" },
  { key: "it_jobs", label: "IT & Software" },
  { key: "internships", label: "Internships" },
  { key: "government", label: "Government" },
  { key: "banking", label: "Banking" },
];

export function OpportunitiesPage() {
  const [draft, setDraft] = useState<Params>(EMPTY_PARAMS);
  const [applied, setApplied] = useState<Params>(EMPTY_PARAMS);
  const [page, setPage] = useState(1);
  const [advanced, setAdvanced] = useState(false);

  const categoriesQuery = useQuery({ queryKey: ["opportunity-categories"], queryFn: apiClient.categories });
  const results = useQuery({
    queryKey: ["opportunities", applied, page],
    queryFn: () =>
      apiClient.opportunities({
        ...applied,
        graduation_year: applied.graduation_year ? Number(applied.graduation_year) : undefined,
        experience_max: applied.experience_max ? Number(applied.experience_max) : undefined,
        salary_min: applied.salary_min ? Number(applied.salary_min) : undefined,
        min_score: applied.min_score ? Number(applied.min_score) : undefined,
        page,
        page_size: 12,
      }),
  });

  const submit = (overrides: Partial<Params> = {}) => {
    setApplied({ ...draft, ...overrides });
    setPage(1);
  };

  const reset = () => {
    setDraft(EMPTY_PARAMS);
    setApplied(EMPTY_PARAMS);
    setPage(1);
  };

  const activeFilters = Object.entries(applied).filter(
    ([key, value]) => !["sort", "include_expired", "include_demo"].includes(key) && value !== "" && value !== false,
  ).length;

  return (
    <>
      <PageHeader
        eyebrow="Opportunity discovery"
        title="Explore opportunities"
        description="Search and filter transparently. Demo records are always clearly marked and never presented as verified live vacancies."
        actions={
          <Badge tone={results.data?.demo_data_present ? "warning" : "success"}>
            {results.data?.demo_data_present ? "Demo records included" : "No demo records"}
          </Badge>
        }
      />

      <Card className="mb-6 p-4 sm:p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                className="pl-10"
                value={draft.q}
                onChange={(event) => setDraft({ ...draft, q: event.target.value })}
                placeholder="Search by title, organisation, skill or location…"
                aria-label="Search opportunities"
              />
            </div>
            <Select
              value={draft.sort}
              onChange={(event) => submit({ sort: event.target.value })}
              className="sm:w-48"
              aria-label="Sort results"
            >
              <option value="latest">Newest first</option>
              <option value="best_match">Best match</option>
              <option value="eligibility">Eligibility first</option>
              <option value="deadline">Deadline soonest</option>
              <option value="location">Location</option>
              <option value="salary">Highest salary</option>
            </Select>
            <Button type="submit"><Search className="h-4 w-4" /> Search</Button>
            <Button type="button" variant="secondary" onClick={() => setAdvanced(!advanced)}>
              <SlidersHorizontal className="h-4 w-4" /> Filters
              {activeFilters > 0 && <span className="rounded-full bg-primary px-1.5 text-[10px] text-white">{activeFilters}</span>}
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => submit({ category: tab.key })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  draft.category === tab.key
                    ? "border-primary/40 bg-primary/15 text-text"
                    : "border-white/[0.07] text-muted hover:border-white/20 hover:text-text"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {advanced && (
            <div className="mt-5 grid gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Role / stream">
                <Input value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })} placeholder="Data Analyst" />
              </Field>
              <Field label="Location">
                <Input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} placeholder="Hyderabad" />
              </Field>
              <Field label="State">
                <Select value={draft.state} onChange={(event) => setDraft({ ...draft, state: event.target.value })}>
                  <option value="">Any state</option>
                  {(categoriesQuery.data?.states || []).map((item) => (
                    <option key={item.name} value={item.name}>{item.name} ({item.count})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Work mode">
                <Select value={draft.work_mode} onChange={(event) => setDraft({ ...draft, work_mode: event.target.value })}>
                  <option value="">Any work mode</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </Select>
              </Field>
              <Field label="Qualification">
                <Input value={draft.qualification} onChange={(event) => setDraft({ ...draft, qualification: event.target.value })} placeholder="Bachelor" />
              </Field>
              <Field label="Graduation year">
                <Input type="number" value={draft.graduation_year} onChange={(event) => setDraft({ ...draft, graduation_year: event.target.value })} placeholder="2026" />
              </Field>
              <Field label="Max years experience">
                <Input type="number" step="0.5" value={draft.experience_max} onChange={(event) => setDraft({ ...draft, experience_max: event.target.value })} placeholder="2" />
              </Field>
              <Field label="Minimum salary (₹)">
                <Input type="number" value={draft.salary_min} onChange={(event) => setDraft({ ...draft, salary_min: event.target.value })} placeholder="300000" />
              </Field>
              <Field label="Deadline before">
                <Input type="date" value={draft.deadline_before} onChange={(event) => setDraft({ ...draft, deadline_before: event.target.value })} />
              </Field>
              <Field label="Skills (comma separated)">
                <Input value={draft.skills} onChange={(event) => setDraft({ ...draft, skills: event.target.value })} placeholder="SQL, Python" />
              </Field>
              <Field label="Eligibility">
                <Select value={draft.eligibility} onChange={(event) => setDraft({ ...draft, eligibility: event.target.value })}>
                  <option value="">Any eligibility</option>
                  <option value="eligible">Eligible</option>
                  <option value="possibly_eligible">Possibly eligible</option>
                  <option value="insufficient_information">Need more info</option>
                  <option value="not_eligible">Not eligible</option>
                </Select>
              </Field>
              <Field label="Minimum match score">
                <Input type="number" min={0} max={100} value={draft.min_score} onChange={(event) => setDraft({ ...draft, min_score: event.target.value })} placeholder="60" />
              </Field>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input type="checkbox" checked={draft.include_demo} onChange={(event) => setDraft({ ...draft, include_demo: event.target.checked })} className="h-4 w-4 accent-[#7788FF]" />
                  Include demo records
                </label>
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input type="checkbox" checked={draft.include_expired} onChange={(event) => setDraft({ ...draft, include_expired: event.target.checked })} className="h-4 w-4 accent-[#7788FF]" />
                  Include closed deadlines
                </label>
              </div>
              <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
                <Button type="submit" className="flex-1 sm:flex-none"><Filter className="h-4 w-4" /> Apply filters</Button>
                <Button type="button" variant="secondary" onClick={reset}><RotateCcw className="h-4 w-4" /> Reset</Button>
              </div>
            </div>
          )}
        </form>
      </Card>

      {results.isLoading ? (
        <Spinner label="Searching opportunities…" />
      ) : results.isError ? (
        <ErrorState message={errorMessage(results.error)} retry={() => void results.refetch()} />
      ) : results.data!.items.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching opportunities"
          description="Try broader filters or clear the search. If no verified catalogue is connected, demo records are shown with clear labels."
          action={<Button variant="secondary" onClick={reset}><X className="h-4 w-4" /> Clear all filters</Button>}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Showing <span className="font-semibold text-text">{results.data!.items.length}</span> of{" "}
              <span className="font-semibold text-text">{results.data!.total}</span> opportunities
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> Scores explain relevance, not eligibility
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {results.data!.items.map((opportunity) => (
              <OpportunityCard key={opportunity.id} opportunity={opportunity} />
            ))}
          </div>
          {results.data!.pages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <span className="px-3 text-sm text-muted">Page {page} of {results.data!.pages}</span>
              <Button variant="secondary" disabled={page >= results.data!.pages} onClick={() => setPage((value) => value + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

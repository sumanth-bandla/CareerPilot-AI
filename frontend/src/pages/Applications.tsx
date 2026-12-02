import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Filter,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { apiClient, APPLICATION_STATUSES, errorMessage, formatDate, STATUS_COLORS, STATUS_LABELS } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Select, Spinner, Textarea, cn } from "@/components/ui";
import type { Application, ApplicationStatus } from "@/types";

const NEW_APPLICATION = {
  company: "",
  role: "",
  status: "interested" as ApplicationStatus,
  application_url: "",
  applied_on: "",
  deadline: "",
  notes: "",
};

export function ApplicationsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(NEW_APPLICATION);
  const [editing, setEditing] = useState<Application | null>(null);

  const applications = useQuery({ queryKey: ["applications"], queryFn: apiClient.applications });
  const summary = useQuery({ queryKey: ["application-summary"], queryFn: apiClient.applicationSummary });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["applications"] });
    void queryClient.invalidateQueries({ queryKey: ["application-summary"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const create = useMutation({
    mutationFn: () =>
      apiClient.createApplication({
        company: form.company,
        role: form.role,
        status: form.status,
        application_url: form.application_url || undefined,
        applied_on: form.applied_on || undefined,
        deadline: form.deadline || undefined,
        notes: form.notes || undefined,
      }),
    onSuccess: () => {
      toast("Application added", "success");
      setForm(NEW_APPLICATION);
      setShowForm(false);
      refresh();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Application> }) => apiClient.updateApplication(id, payload),
    onSuccess: () => {
      toast("Application updated", "success");
      refresh();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.deleteApplication(id),
    onSuccess: () => {
      toast("Application removed", "success");
      refresh();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const items = (applications.data?.items || []).filter((item) => {
    const matchesFilter = filter === "all" || item.status === filter;
    const matchesSearch =
      !search ||
      item.company.toLowerCase().includes(search.toLowerCase()) ||
      item.role.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });
  const counts = summary.data as Record<string, number> | undefined;

  return (
    <>
      <PageHeader
        eyebrow="Application tracker"
        title="Your application pipeline"
        description="Track every target role, deadline and interview in one place. CareerPilot never submits applications for you."
        actions={
          <Button onClick={() => { setEditing(null); setForm(NEW_APPLICATION); setShowForm(true); }}>
            <Plus className="h-4 w-4" /> Add application
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total applications", value: counts?.total ?? 0, icon: BriefcaseBusiness, color: "text-primary" },
          { label: "Active pipeline", value: counts?.active ?? 0, icon: Filter, color: "text-accent" },
          { label: "Interviews", value: counts?.interviews ?? 0, icon: CalendarDays, color: "text-secondary" },
          { label: "Offers / selected", value: counts?.offers ?? 0, icon: CheckCircle2, color: "text-success" },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-5">
            <Icon className={cn("mb-3 h-5 w-5", color)} />
            <p className="text-2xl font-bold">{value}</p>
            <p className="mt-1 text-xs text-muted">{label}</p>
          </Card>
        ))}
      </div>

      {showForm && (
        <Card className="mb-6 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">{editing ? "Edit application" : "Add an application"}</h2>
            <button onClick={() => setShowForm(false)} className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-text"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company">
              <Input value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="Organisation name" />
            </Field>
            <Field label="Role">
              <Input value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} placeholder="Role title" />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ApplicationStatus })}>
                {APPLICATION_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
              </Select>
            </Field>
            <Field label="Application URL">
              <Input value={form.application_url} onChange={(event) => setForm({ ...form, application_url: event.target.value })} placeholder="https://…" />
            </Field>
            <Field label="Applied on">
              <Input type="date" value={form.applied_on} onChange={(event) => setForm({ ...form, applied_on: event.target.value })} />
            </Field>
            <Field label="Deadline">
              <Input type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} />
            </Field>
          </div>
          <Field label="Notes" className="mt-4">
            <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Referral, documents, interview prep…" />
          </Field>
          <div className="mt-4 flex gap-2">
            <Button
              loading={editing ? update.isPending : create.isPending}
              disabled={!form.company.trim() || !form.role.trim()}
              onClick={() => {
                if (editing) {
                  update.mutate({
                    id: editing.id,
                    payload: {
                      company: form.company,
                      role: form.role,
                      status: form.status,
                      application_url: form.application_url || null,
                      applied_on: form.applied_on || null,
                      deadline: form.deadline || null,
                      notes: form.notes || null,
                    },
                  });
                  setShowForm(false);
                  setEditing(null);
                } else {
                  create.mutate();
                }
              }}
            >
              {editing ? "Save changes" : "Add application"}
            </Button>
            <Button variant="ghost" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</Button>
          </div>
        </Card>
      )}

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-10" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search company or role…" />
          </div>
          <Select value={filter} onChange={(event) => setFilter(event.target.value)} className="sm:w-56">
            <option value="all">All statuses</option>
            {APPLICATION_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
          </Select>
        </div>
      </Card>

      {applications.isLoading ? (
        <Spinner label="Loading your pipeline…" />
      ) : applications.isError ? (
        <ErrorState message={errorMessage(applications.error)} retry={() => void applications.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BriefcaseBusiness className="h-5 w-5" />}
          title={applications.data?.items.length ? "No applications match this view" : "Your pipeline is empty"}
          description="Add a target role manually or open any opportunity and choose “Track application”."
          action={<Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4" /> Add your first application</Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/[0.07]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Applied</th>
                  <th className="px-4 py-3 font-semibold">Deadline</th>
                  <th className="px-4 py-3 font-semibold">Updated</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-text">{item.role}</p>
                      <p className="text-xs text-muted">{item.company}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={item.status}
                        onChange={(event) => update.mutate({ id: item.id, payload: { status: event.target.value as ApplicationStatus } })}
                        className={cn("rounded-lg border bg-transparent px-2 py-1 text-xs font-semibold outline-none", STATUS_COLORS[item.status])}
                      >
                        {APPLICATION_STATUSES.map((status) => <option key={status} value={status} className="bg-card text-text">{STATUS_LABELS[status]}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">{formatDate(item.applied_on)}</td>
                    <td className="px-4 py-3.5 text-xs text-muted">{formatDate(item.deadline)}</td>
                    <td className="px-4 py-3.5 text-xs text-muted">{formatDate(item.updated_at)}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {item.application_url && (
                          <a href={item.application_url} target="_blank" rel="noopener noreferrer" aria-label="Open application link" className="rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-primary">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {item.opportunity_id && (
                          <Link to={`/opportunities/${item.opportunity_id}`} aria-label="Open opportunity" className="rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-primary">
                            <BriefcaseBusiness className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <button
                          aria-label="Edit application"
                          onClick={() => {
                            setEditing(item);
                            setForm({
                              company: item.company,
                              role: item.role,
                              status: item.status,
                              application_url: item.application_url || "",
                              applied_on: item.applied_on || "",
                              deadline: item.deadline || "",
                              notes: item.notes || "",
                            });
                            setShowForm(true);
                          }}
                          className="rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-text"
                        >
                          <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                        </button>
                        <button aria-label="Delete application" onClick={() => remove.mutate(item.id)} className="rounded-lg p-2 text-muted transition hover:bg-danger/10 hover:text-danger">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-4 text-xs text-muted">
        Tip: update statuses as you progress so deadline reminders and dashboard insights stay accurate.
      </p>
    </>
  );
}

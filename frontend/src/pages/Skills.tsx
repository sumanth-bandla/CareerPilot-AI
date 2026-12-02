import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock3,
  ExternalLink,
  GraduationCap,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { apiClient, errorMessage } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, ProgressBar, Select, Spinner } from "@/components/ui";
import type { Roadmap } from "@/types";

export function SkillsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [targetRole, setTargetRole] = useState("");
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [customSkill, setCustomSkill] = useState("");
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);

  const skills = useQuery({
    queryKey: ["skills", targetRole],
    queryFn: () => apiClient.skills(targetRole || undefined),
  });
  const catalog = skills.data?.catalog || [];

  useEffect(() => {
    if (skills.data?.roadmap) setRoadmap(skills.data.roadmap);
  }, [skills.data?.roadmap]);

  const addSkill = useMutation({
    mutationFn: (payload: { skill_id?: string; name?: string }) =>
      apiClient.addSkill({ ...payload, proficiency: 2, target_proficiency: 4 }),
    onSuccess: () => {
      toast("Skill added to your profile", "success");
      setCustomSkill("");
      void queryClient.invalidateQueries({ queryKey: ["skills"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const removeSkill = useMutation({
    mutationFn: (id: string) => apiClient.removeSkill(id),
    onSuccess: () => {
      toast("Skill removed", "success");
      void queryClient.invalidateQueries({ queryKey: ["skills"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const createRoadmap = useMutation({
    mutationFn: () => apiClient.createRoadmap(targetRole || skills.data?.target_role || null, dailyMinutes),
    onSuccess: (result) => {
      setRoadmap(result);
      toast("Learning roadmap generated", "success");
      void queryClient.invalidateQueries({ queryKey: ["skills"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const updateProgress = useMutation({
    mutationFn: ({ itemId, completed }: { itemId: string; completed: boolean }) => apiClient.updateProgress(itemId, completed),
    onSuccess: (result) => {
      setRoadmap(result);
      void queryClient.invalidateQueries({ queryKey: ["skills"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  if (skills.isLoading) return <Spinner label="Analyzing your skills and gaps…" />;
  if (skills.isError) return <ErrorState message={errorMessage(skills.error)} retry={() => void skills.refetch()} />;

  const userSkills = skills.data!.user_skills;
  const gaps = skills.data!.gaps;
  const roleOptions = skills.data!.role_skill_map.length
    ? skills.data!.role_skill_map
    : ["Data Analyst", "Software Developer", "Frontend Developer", "ML Engineer"];

  return (
    <>
      <PageHeader
        eyebrow="Skill intelligence"
        title="Build the skills that unlock your next role"
        description="Compare your profile with target-role requirements, close gaps with a free-first roadmap and track real progress."
        actions={
          <Button loading={createRoadmap.isPending} onClick={() => createRoadmap.mutate()}>
            <RefreshCw className="h-4 w-4" /> {roadmap ? "Regenerate roadmap" : "Generate roadmap"}
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <Target className="mb-3 h-5 w-5 text-primary" />
          <p className="text-xs uppercase tracking-wider text-muted">Target role</p>
          <p className="mt-1 truncate text-lg font-bold">{skills.data!.target_role || "Not set"}</p>
        </Card>
        <Card className="p-5">
          <CheckCircle2 className="mb-3 h-5 w-5 text-success" />
          <p className="text-xs uppercase tracking-wider text-muted">Skills on profile</p>
          <p className="mt-1 text-lg font-bold">{userSkills.length}</p>
        </Card>
        <Card className="p-5">
          <Sparkles className="mb-3 h-5 w-5 text-warning" />
          <p className="text-xs uppercase tracking-wider text-muted">Gaps identified</p>
          <p className="mt-1 text-lg font-bold">{gaps.length}</p>
        </Card>
        <Card className="p-5">
          <GraduationCap className="mb-3 h-5 w-5 text-accent" />
          <p className="text-xs uppercase tracking-wider text-muted">Roadmap progress</p>
          <p className="mt-1 text-lg font-bold">{roadmap?.progress_percent ?? 0}%</p>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.5fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold">Target role & study time</h2>
            <div className="mt-4 space-y-4">
              <Field label="Target role">
                <Select value={targetRole || skills.data!.target_role || ""} onChange={(event) => setTargetRole(event.target.value)}>
                  <option value="">Choose a role</option>
                  {roleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                </Select>
              </Field>
              <Field label="Daily study time">
                <div className="grid grid-cols-3 gap-2">
                  {[30, 60, 90].map((minutes) => (
                    <button
                      key={minutes}
                      onClick={() => setDailyMinutes(minutes)}
                      className={`rounded-xl border px-3 py-2.5 text-sm transition ${dailyMinutes === minutes ? "border-primary/40 bg-primary/10 text-text" : "border-white/10 text-muted hover:text-text"}`}
                    >
                      {minutes} min
                    </button>
                  ))}
                </div>
              </Field>
              <Button className="w-full" loading={createRoadmap.isPending} onClick={() => createRoadmap.mutate()}>
                <Sparkles className="h-4 w-4" /> Build my roadmap
              </Button>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Your skills</h2>
              <Badge>{userSkills.length}</Badge>
            </div>
            <div className="mt-4 space-y-2">
              {userSkills.length ? userSkills.map((row) => (
                <div key={row.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] px-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{row.skill?.name || "Skill"}</span>
                    <span className="block text-[10px] capitalize text-muted">{row.skill?.category || "custom"}</span>
                  </span>
                  <div className="flex items-center gap-1" title={`Proficiency ${row.proficiency}/5`}>
                    {[1, 2, 3, 4, 5].map((level) => (
                      <span key={level} className={`h-1.5 w-3 rounded-full ${level <= row.proficiency ? "bg-primary" : "bg-white/10"}`} />
                    ))}
                  </div>
                  <button aria-label="Remove skill" onClick={() => removeSkill.mutate(row.id)} className="rounded-md p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )) : <p className="text-sm text-muted">No skills added yet. Add a few below.</p>}
            </div>

            <form
              className="mt-4 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (customSkill.trim()) addSkill.mutate({ name: customSkill.trim() });
              }}
            >
              <Input value={customSkill} onChange={(event) => setCustomSkill(event.target.value)} placeholder="Add a skill…" />
              <Button type="submit" variant="secondary" loading={addSkill.isPending} disabled={!customSkill.trim()}><Plus className="h-4 w-4" /></Button>
            </form>

            {catalog.length > 0 && (
              <div className="mt-4">
                <p className="label">Suggested skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {catalog
                    .filter((item) => !userSkills.some((row) => row.skill_id === item.id))
                    .slice(0, 12)
                    .map((item) => (
                      <button
                        key={item.id}
                        onClick={() => addSkill.mutate({ skill_id: item.id })}
                        disabled={addSkill.isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] px-2 py-1 text-[11px] text-muted transition hover:border-primary/30 hover:text-text"
                      >
                        <Plus className="h-3 w-3" /> {item.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold">Skill gaps</h2>
            <p className="mt-1 text-xs text-muted">Based on {skills.data!.target_role || "your target role"} requirements.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {gaps.length ? gaps.map((gap) => (
                <span key={gap} className="rounded-lg border border-warning/20 bg-warning/[0.06] px-2.5 py-1 text-xs text-warning">{gap}</span>
              )) : <p className="text-sm text-success">No gaps detected — keep building evidence and projects.</p>}
            </div>
          </Card>
        </div>

        <div>
          {!roadmap ? (
            <Card className="p-6">
              <EmptyState
                icon={<GraduationCap className="h-5 w-5" />}
                title="No roadmap yet"
                description="Choose a target role and daily study time, then generate a free-first plan with weekly focus areas, resources and portfolio tasks."
                action={<Button onClick={() => createRoadmap.mutate()} loading={createRoadmap.isPending}><Sparkles className="h-4 w-4" /> Generate my roadmap</Button>}
              />
            </Card>
          ) : (
            <div className="space-y-5">
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold">{roadmap.target_role}</h2>
                      <Badge tone="primary">{roadmap.daily_minutes} min/day</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {roadmap.plan.weeks ? `${roadmap.plan.weeks} week plan · ` : ""}{roadmap.completed_item_ids.length} completed
                    </p>
                  </div>
                  <span className="text-2xl font-bold text-gradient">{roadmap.progress_percent}%</span>
                </div>
                <ProgressBar value={roadmap.progress_percent} className="mt-3" />
              </Card>

              {(roadmap.plan.phases || []).map((phase) => (
                <Card key={phase.title} className="p-5 sm:p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary"><BookOpen className="h-3.5 w-3.5" /></span>
                    <h3 className="font-semibold">{phase.title}</h3>
                  </div>
                  <div className="space-y-2">
                    {phase.items.map((item) => {
                      const completed = roadmap.completed_item_ids.includes(item.id);
                      return (
                        <div key={item.id} className={`rounded-xl border p-3.5 transition ${completed ? "border-success/20 bg-success/[0.03]" : "border-white/[0.06]"}`}>
                          <div className="flex items-start gap-3">
                            <button
                              aria-label={completed ? "Mark incomplete" : "Mark complete"}
                              onClick={() => updateProgress.mutate({ itemId: item.id, completed: !completed })}
                              className={`mt-0.5 shrink-0 transition ${completed ? "text-success" : "text-muted hover:text-primary"}`}
                            >
                              {completed ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className={`text-sm font-medium ${completed ? "text-muted line-through" : "text-text"}`}>{item.title}</p>
                              <p className="mt-1 text-xs leading-relaxed text-muted">{item.description}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-muted">
                                <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" /> {String(item.minutes ?? roadmap.daily_minutes)} min</span>
                                <span>Level {String(item.current_level ?? 1)} → {String(item.target_level ?? 4)}</span>
                              </div>
                              {Array.isArray(item.resources) && item.resources.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {(item.resources as Array<{ title?: string; url?: string; free?: boolean }>).map((resource, index) => (
                                    <a key={`${resource.url}-${index}`} href={resource.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] px-2 py-1 text-[10px] text-muted transition hover:border-primary/30 hover:text-text">
                                      {resource.title || "Resource"} <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ))}

              {Array.isArray(roadmap.plan.notes) && (
                <Card className="p-5">
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><X className="h-4 w-4 text-warning" /> Honest-use notes</p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-muted">
                    {(roadmap.plan.notes as string[]).map((note, index) => <li key={index}>• {note}</li>)}
                  </ul>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

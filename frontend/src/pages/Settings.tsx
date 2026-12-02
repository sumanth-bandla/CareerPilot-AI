import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Database,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { apiClient, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, ErrorState, Field, Input, PageHeader, ProgressBar, Spinner, cn } from "@/components/ui";

export function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const preferences = useQuery({ queryKey: ["preferences"], queryFn: apiClient.preferences });
  const config = useQuery({ queryKey: ["runtime-config"], queryFn: apiClient.config });
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [reminderDays, setReminderDays] = useState(3);

  useEffect(() => {
    if (preferences.data) {
      setWeights(preferences.data.weights);
      setEmailNotifications(preferences.data.email_notifications);
      setReminderDays(preferences.data.reminder_days);
    }
  }, [preferences.data]);

  const save = useMutation({
    mutationFn: () => apiClient.updatePreferences({ weights, email_notifications: emailNotifications, reminder_days: reminderDays }),
    onSuccess: () => {
      toast("Preferences saved. Scores will use the new weights.", "success");
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  if (preferences.isLoading) return <Spinner label="Loading settings…" />;
  if (preferences.isError) return <ErrorState message={errorMessage(preferences.error)} retry={() => void preferences.refetch()} />;

  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  const labels = config.data?.weight_labels || {};
  const normalized = total > 0 ? Object.fromEntries(Object.entries(weights).map(([key, value]) => [key, (value / total) * 100])) : {};

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Tune CareerPilot to your priorities"
        description="Matching weights affect relevance ranking only — never eligibility. Your profile data remains yours."
        actions={<Button loading={save.isPending} onClick={() => save.mutate()}><Save className="h-4 w-4" /> Save settings</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><SlidersHorizontal className="h-5 w-5" /></span>
              <div>
                <h2 className="font-semibold">Matching weights</h2>
                <p className="mt-1 text-sm text-muted">Set relative priorities. The engine normalises them to 100%.</p>
              </div>
            </div>
            <div className="mt-6 space-y-5">
              {Object.entries(weights).map(([key, value]) => (
                <div key={key}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <label htmlFor={`weight-${key}`} className="text-muted">{labels[key] || key.replace("_", " ")}</label>
                    <span className="font-semibold text-primary">{Math.round(normalized[key] || 0)}%</span>
                  </div>
                  <input
                    id={`weight-${key}`}
                    type="range"
                    min={0}
                    max={100}
                    value={value}
                    onChange={(event) => setWeights({ ...weights, [key]: Number(event.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#7788FF]"
                  />
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setWeights(preferences.data!.defaults)}><RefreshCw className="h-4 w-4" /> Reset defaults</Button>
              <span className={cn("inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs", Math.abs(total - 100) < 0.01 ? "bg-success/10 text-success" : "bg-warning/10 text-warning")}>
                Raw total: {Math.round(total)}%
              </span>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Eligibility cannot be weighted. If a mandatory qualification or graduation-year rule fails, the role is marked
              not eligible regardless of relevance score.
            </p>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Bell className="h-5 w-5" /></span>
              <div>
                <h2 className="font-semibold">Reminders & notifications</h2>
                <p className="mt-1 text-sm text-muted">In-app deadline reminders are generated automatically.</p>
              </div>
            </div>
            <div className="mt-5 space-y-4">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/[0.06] p-4">
                <div>
                  <p className="text-sm font-medium">Email notifications</p>
                  <p className="mt-0.5 text-xs text-muted">Requires email delivery to be configured server-side. Off by default.</p>
                </div>
                <input type="checkbox" checked={emailNotifications} onChange={(event) => setEmailNotifications(event.target.checked)} className="h-4 w-4 accent-[#7788FF]" />
              </label>
              <Field label="Remind me before deadlines" hint="1–30 days. Used for in-app reminders.">
                <Input type="number" min={1} max={30} value={reminderDays} onChange={(event) => setReminderDays(Number(event.target.value))} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-primary" /> System status</h2>
            {config.isLoading ? <ProgressBar value={60} className="mt-4" /> : config.data ? (
              <div className="mt-4 space-y-3 text-sm">
                {[
                  { label: "Environment", value: config.data.environment, ok: true },
                  { label: "Database", value: config.data.integrations.database, ok: true },
                  { label: "Supabase auth", value: config.data.integrations.supabase ? "Configured" : "Demo fallback", ok: config.data.integrations.supabase },
                  { label: "Gemini AI", value: config.data.integrations.gemini ? "Configured" : "Rules-engine fallback", ok: config.data.integrations.gemini },
                  { label: "Demo authentication", value: config.data.integrations.demo_auth ? "Enabled" : "Disabled", ok: !config.data.integrations.demo_auth },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3">
                    <span className="text-muted">{item.label}</span>
                    <Badge tone={item.ok ? "success" : "warning"}>{item.value}</Badge>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">Resume upload limit</span>
                  <span className="text-xs">{config.data.limits.max_upload_mb} MB</span>
                </div>
                {config.data.required_setup.length > 0 && (
                  <div className="mt-4 rounded-xl border border-warning/20 bg-warning/[0.04] p-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-warning"><TriangleAlert className="h-3.5 w-3.5" /> Production checklist</p>
                    <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-muted">
                      {config.data.required_setup.map((item, index) => <li key={index}>• {item}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            ) : null}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-success" /> Account & data</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Signed in as</span>
                <span className="max-w-[200px] truncate text-xs">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Account type</span>
                <Badge tone={user?.is_demo ? "warning" : "success"}>{user?.is_demo ? "Demo" : "Supabase"}</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Session storage</span>
                <span className="inline-flex items-center gap-1 text-xs"><Database className="h-3.5 w-3.5" /> Browser token</span>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              CareerPilot never sells profile data. Resume text is sent to Gemini only when you explicitly run AI analysis
              and a key is configured.
            </p>
            <Button
              variant="secondary"
              className="mt-4 w-full !border-danger/20 !text-danger hover:!bg-danger/10"
              onClick={() => {
                logout();
                toast("Signed out", "success");
                navigate("/login");
              }}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">Responsible AI</h2>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted">
              <li>• AI guidance is advisory; verify every claim and deadline officially.</li>
              <li>• Demo records are always labelled DEMO.</li>
              <li>• No application is ever submitted automatically.</li>
              <li>• Eligibility is never guaranteed by a score.</li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

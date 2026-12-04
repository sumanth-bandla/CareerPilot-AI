import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Database, KeyRound, LogOut, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiClient, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Button, Card, EmptyState, Field, Input, Select } from "@/components/ui";

const prefSchema = z.object({
  reminder_days: z.number().min(1).max(30),
  email_notifications: z.boolean(),
});

type PrefValues = z.infer<typeof prefSchema>;

export function SettingsPage() {
  const { toast } = useToast();
  const { logout, authMode, updatePassword, supabaseConfigured } = useAuth();
  const queryClient = useQueryClient();
  const config = useQuery({ queryKey: ["runtime-config"], queryFn: apiClient.config });
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: apiClient.preferences });
  const [weights, setWeights] = useState<Record<string, number> | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const currentWeights = weights || prefs.data?.weights || config.data?.scoring_weights || {};
  const totalWeight = useMemo(
    () => Object.values(currentWeights).reduce((sum, value) => sum + Number(value || 0), 0),
    [currentWeights],
  );

  const form = useForm<PrefValues>({
    values: {
      reminder_days: prefs.data?.reminder_days ?? 7,
      email_notifications: prefs.data?.email_notifications ?? true,
    },
    resolver: zodResolver(prefSchema),
  });

  const saveMutation = useMutation({
    mutationFn: (values: PrefValues) =>
      apiClient.updatePreferences({
        ...values,
        weights: currentWeights,
      }),
    onSuccess: () => {
      toast("Settings saved.", "success");
      void queryClient.invalidateQueries({ queryKey: ["preferences"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const passwordMutation = useMutation({
    mutationFn: async () => {
      if (!supabaseConfigured || authMode !== "supabase") throw new Error("Password changes are available for Supabase accounts only.");
      if (newPassword.length < 6) throw new Error("Password must be at least 6 characters.");
      if (newPassword !== confirmPassword) throw new Error("Passwords do not match.");
      await updatePassword(newPassword);
    },
    onSuccess: () => {
      setNewPassword("");
      setConfirmPassword("");
      toast("Password updated.", "success");
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-muted">Control matching weights, reminders, account security, and review runtime configuration.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-semibold">Match scoring weights</h2>
          </div>
          <p className="mt-2 text-sm text-muted">
            Tune how CareerPilot ranks opportunities. The total should be 100%. Skills and education carry the most weight by default.
          </p>
          {config.isLoading || prefs.isLoading ? (
            <div className="mt-5 space-y-4">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-white/5" />)}</div>
          ) : !config.data ? (
            <div className="mt-5"><EmptyState title="Settings unavailable" description="The backend configuration could not be loaded." /></div>
          ) : (
            <div className="mt-6 space-y-5">
              {Object.entries(currentWeights).map(([key, value]) => (
                <div key={key}>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium text-text">{config.data?.weight_labels[key] || key}</span>
                    <span className="text-muted">{value}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={Number(value)}
                    onChange={(e) => setWeights({ ...currentWeights, [key]: Number(e.target.value) })}
                    className="w-full accent-[#6D5EF6]"
                  />
                </div>
              ))}
              <div className={`rounded-xl border px-4 py-3 text-sm ${totalWeight === 100 ? "border-success/20 bg-success/[0.06] text-success" : "border-warning/20 bg-warning/[0.06] text-warning"}`}>
                Total weight: <span className="font-semibold">{totalWeight}%</span>
                {totalWeight !== 100 && <span className="text-muted"> — adjust sliders so the total is exactly 100%.</span>}
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Notifications & account</h2>
            </div>
            <form className="mt-5 space-y-4" onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}>
              <Field label="Deadline reminder window">
                <Select {...form.register("reminder_days", { valueAsNumber: true })}>
                  {[1, 2, 3, 5, 7, 14].map((days) => (
                    <option key={days} value={days}>{days} day{days === 1 ? "" : "s"} before deadline</option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4 rounded border-white/20 bg-white/5" {...form.register("email_notifications")} />
                <span>
                  <span className="font-medium text-text">In-app reminders enabled</span>
                  <span className="mt-1 block text-muted">CareerPilot stores reminders in your notifications. External email delivery depends on deployment configuration.</span>
                </span>
              </label>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" loading={saveMutation.isPending} disabled={totalWeight !== 100}>Save settings</Button>
                <Button type="button" variant="secondary" onClick={() => setWeights(config.data?.scoring_weights || null)}>Reset weights</Button>
              </div>
            </form>

            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold text-text">Password</p>
              </div>
              {supabaseConfigured && authMode === "supabase" ? (
                <div className="mt-3 space-y-3">
                  <Field label="New password">
                    <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" placeholder="At least 6 characters" />
                  </Field>
                  <Field label="Confirm new password">
                    <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" placeholder="Re-enter password" />
                  </Field>
                  <Button variant="secondary" loading={passwordMutation.isPending} onClick={() => passwordMutation.mutate()} disabled={!newPassword || !confirmPassword}>
                    Update password
                  </Button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  {authMode === "demo"
                    ? "Demo sessions do not use passwords. Use a Supabase account for real authentication."
                    : "Password management is available when signed in with Supabase."}
                </p>
              )}
            </div>

            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="text-sm font-semibold text-text">Session</p>
              <p className="mt-1 text-sm text-muted">Sign out on shared devices. Your data remains protected by account ownership rules.</p>
              <Button variant="secondary" className="mt-4 border-danger/30 text-danger hover:bg-danger/10" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-secondary" />
              <h2 className="font-display text-lg font-semibold">Runtime status</h2>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {[
                ["Environment", config.data?.environment || "—"],
                ["Database", config.data?.integrations.database || "—"],
                ["Supabase", config.data?.integrations.supabase ? "Configured" : "Not configured"],
                ["Gemini", config.data?.integrations.gemini ? "Configured" : "Not configured (fallback mode)"],
                ["Demo auth", config.data?.integrations.demo_auth ? "Enabled (dev only)" : "Disabled"],
                ["Storage", config.data?.integrations.storage || "—"],
                ["Signed in as", authMode === "demo" ? "Demo session" : authMode === "supabase" ? "Supabase account" : "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 border-b border-white/5 pb-3 last:border-0 last:pb-0">
                  <span className="text-muted">{label}</span>
                  <span className="font-medium text-text">{value}</span>
                </div>
              ))}
            </div>
            {(config.data?.required_setup.length || 0) > 0 && (
              <div className="mt-5 rounded-xl border border-warning/20 bg-warning/[0.05] p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-warning">
                  <AlertTriangle className="h-4 w-4" /> Setup still needed
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted">
                  {config.data?.required_setup.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";
import { apiClient, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Button, Field, Input, Spinner } from "@/components/ui";
import { getSupabaseConfigError } from "@/lib/supabase";

const FEATURES = [
  { icon: Target, title: "Know where you stand", text: "Transparent eligibility checks and explainable match scores." },
  { icon: FileText, title: "Resume intelligence", text: "ATS-focused feedback and tailored improvement suggestions." },
  { icon: Bot, title: "Career assistant", text: "Ask questions grounded in your profile and saved opportunities." },
];

type AuthView = "signin" | "signup" | "forgot";

export function LoginPage() {
  const navigate = useNavigate();
  const { user, loginDemo, refresh, signInWithPassword, signUpWithPassword, sendPasswordReset, supabaseConfigured: supabaseClientReady } = useAuth();
  const { toast } = useToast();
  const [view, setView] = useState<AuthView>("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const config = useQuery({ queryKey: ["runtime-config"], queryFn: apiClient.config, retry: false });

  useEffect(() => {
    if (user) navigate(user.onboarding_completed ? "/dashboard" : "/onboarding", { replace: true });
  }, [user, navigate]);

  const demoEnabled = Boolean(config.data?.integrations.demo_auth);
  const backendSupabase = Boolean(config.data?.integrations.supabase);
  const supabaseReady = supabaseClientReady && backendSupabase;
  const supabaseClientOnly = supabaseClientReady && !backendSupabase;
  const supabaseMisconfigured = !supabaseClientReady && backendSupabase;

  const authError = useMemo(() => {
    if (supabaseReady || demoEnabled) return null;
    if (supabaseClientOnly) {
      return "Supabase is configured in the frontend, but the backend cannot verify Supabase tokens yet. Add SUPABASE_URL and SUPABASE_JWT_SECRET (or JWKS access) to the backend environment, then redeploy the API.";
    }
    if (supabaseMisconfigured) {
      return "Backend reports Supabase is configured, but frontend keys are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the frontend environment.";
    }
    return getSupabaseConfigError() || "Authentication is not configured. Add Supabase credentials or enable demo auth in the backend.";
  }, [supabaseReady, demoEnabled, supabaseClientOnly, supabaseMisconfigured]);

  const demoMutation = useMutation({
    mutationFn: () => loginDemo(email.trim(), name.trim() || "Demo Candidate"),
    onSuccess: async () => {
      toast("Demo session created — records are labelled DEMO.", "success");
      await refresh();
      navigate("/onboarding", { replace: true });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const passwordAuthMutation = useMutation({
    mutationFn: async () => {
      if (!supabaseReady) throw new Error(authError || "Supabase authentication is not configured.");
      if (view === "signup") {
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        return { kind: "signup" as const, result: await signUpWithPassword(authEmail.trim(), password, name.trim() || "CareerPilot User") };
      }
      await signInWithPassword(authEmail.trim(), password);
      return { kind: "signin" as const, result: null };
    },
    onSuccess: async (outcome) => {
      if (outcome.kind === "signup" && outcome.result?.needsEmailConfirmation) {
        toast("Account created. Check your email to confirm your account, then sign in.", "success");
        setView("signin");
        setPassword("");
        setConfirmPassword("");
        return;
      }
      toast(view === "signup" ? "Account created and signed in." : "Signed in securely.", "success");
      await refresh();
      navigate("/dashboard", { replace: true });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!supabaseReady) throw new Error(authError || "Supabase authentication is not configured.");
      await sendPasswordReset(authEmail.trim());
    },
    onSuccess: () => {
      toast("Password reset email sent. Check your inbox for the reset link.", "success");
      setView("signin");
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const canSubmitPassword = authEmail.trim().length > 3 && password.length >= 6 && (view !== "signup" || (confirmPassword.length >= 6 && name.trim().length > 1));

  return (
    <div className="min-h-screen bg-ink bg-hero-glow">
      <div className="mx-auto grid min-h-screen max-w-7xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-10">
        <div className="hidden lg:block">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-glow">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="font-display text-lg font-bold">CareerPilot <span className="text-primary">AI</span></p>
              <p className="text-[11px] uppercase tracking-[0.2em] text-muted">Your Career. Your Intelligence.</p>
            </div>
          </div>
          <h1 className="max-w-xl text-5xl font-bold leading-[1.08] tracking-tight">
            Find the right opportunity. <span className="text-gradient">Know why you fit.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted">
            One intelligent workspace to discover verified pathways, assess eligibility, sharpen your resume and
            track every application — with honest labels and no fabricated vacancies.
          </p>
          <div className="mt-10 space-y-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-text">{title}</p>
                  <p className="mt-0.5 text-sm text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-success" /> Private by design</span>
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> Explainable scoring</span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="surface p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <p className="font-display font-bold">CareerPilot <span className="text-primary">AI</span></p>
            </div>
            <h2 className="text-2xl font-bold">
              {view === "forgot" ? "Reset your password" : "Welcome back"}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {view === "forgot"
                ? "Enter your account email and we’ll send a secure reset link."
                : "Sign in securely, create an account, or use demo mode for evaluation."}
            </p>

            {config.isLoading && <div className="mt-6"><Spinner label="Checking available sign-in options…" /></div>}

            {!config.isLoading && (
              <div className="mt-7 space-y-6">
                {supabaseReady && (
                  <div>
                    <div className="mb-4 flex items-center gap-3">
                      <span className="h-px flex-1 bg-white/10" />
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted">Secure account</span>
                      <span className="h-px flex-1 bg-white/10" />
                    </div>

                    {view !== "forgot" && (
                      <div className="mb-4 flex rounded-xl border border-white/10 bg-white/[0.02] p-1">
                        {(["signin", "signup"] as const).map((item) => (
                          <button
                            key={item}
                            onClick={() => setView(item)}
                            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                              view === item ? "bg-primary/20 text-text" : "text-muted hover:text-text"
                            }`}
                          >
                            {item === "signin" ? "Sign in" : "Create account"}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="space-y-3">
                      {view === "signup" && (
                        <Field label="Full name">
                          <div className="relative">
                            <UserRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                            <Input className="pl-10" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
                          </div>
                        </Field>
                      )}
                      <Field label="Email address">
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input className="pl-10" type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                        </div>
                      </Field>

                      {view !== "forgot" && (
                        <Field label="Password" hint={view === "signup" ? "Use at least 6 characters." : "Your password is handled by Supabase Auth."}>
                          <div className="relative">
                            <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                            <Input className="pl-10" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={view === "signup" ? "new-password" : "current-password"} />
                          </div>
                        </Field>
                      )}

                      {view === "signup" && (
                        <Field label="Confirm password">
                          <div className="relative">
                            <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                            <Input className="pl-10" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" autoComplete="new-password" />
                          </div>
                        </Field>
                      )}

                      {view === "signin" && (
                        <div className="flex justify-end">
                          <button type="button" onClick={() => setView("forgot")} className="text-xs font-medium text-primary hover:text-primary/80">
                            Forgot password?
                          </button>
                        </div>
                      )}

                      {view === "forgot" ? (
                        <div className="space-y-2">
                          <Button className="w-full" loading={resetMutation.isPending} onClick={() => resetMutation.mutate()} disabled={!authEmail.trim()}>
                            <KeyRound className="h-4 w-4" /> Send reset link
                          </Button>
                          <Button variant="ghost" className="w-full" onClick={() => setView("signin")}>Back to sign in</Button>
                        </div>
                      ) : (
                        <Button className="w-full" loading={passwordAuthMutation.isPending} onClick={() => passwordAuthMutation.mutate()} disabled={!canSubmitPassword}>
                          {view === "signin" ? "Sign in securely" : "Create secure account"}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    {demoEnabled && (
                      <div className="my-6 flex items-center gap-3">
                        <span className="h-px flex-1 bg-white/10" />
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-muted">or</span>
                        <span className="h-px flex-1 bg-white/10" />
                      </div>
                    )}
                  </div>
                )}

                {demoEnabled ? (
                  <div>
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-warning">Demo workspace</p>
                    <div className="space-y-3">
                      <Field label="Your name">
                        <div className="relative">
                          <UserRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input className="pl-10" value={name} onChange={(e) => setName(e.target.value)} placeholder="Demo Candidate" />
                        </div>
                      </Field>
                      <Field label="Email address">
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input className="pl-10" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                        </div>
                      </Field>
                      <Button variant={supabaseReady ? "secondary" : "primary"} className="w-full" loading={demoMutation.isPending} disabled={!email.trim()} onClick={() => demoMutation.mutate()}>
                        Explore the demo workspace
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                      <p className="text-[11px] leading-relaxed text-muted">
                        No password is stored. Demo mode is for evaluation only and uses clearly-labelled sample opportunities. It is disabled automatically in production.
                      </p>
                    </div>
                  </div>
                ) : (
                  !supabaseReady && (
                    <div className="rounded-xl border border-danger/20 bg-danger/[0.05] p-4 text-sm text-muted">
                      <p className="font-medium text-text">Authentication setup required</p>
                      <p className="mt-1 leading-relaxed">{authError}</p>
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs">
                        <li>Frontend: set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</li>
                        <li>Backend: set <code>SUPABASE_URL</code> and <code>SUPABASE_JWT_SECRET</code> (or JWKS access).</li>
                        <li>For local/dev evaluation only: set <code>ALLOW_DEMO_AUTH=true</code> (never in production).</li>
                      </ul>
                    </div>
                  )
                )}

                {supabaseClientOnly && (
                  <div className="rounded-xl border border-warning/20 bg-warning/[0.05] p-4 text-xs leading-relaxed text-muted">
                    <span className="font-medium text-warning">Backend verification missing.</span> The frontend has Supabase keys, but the API cannot verify them yet. Add <code>SUPABASE_URL</code> and <code>SUPABASE_JWT_SECRET</code> to the backend and redeploy.
                  </div>
                )}
              </div>
            )}
          </div>
          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted/70">
            By continuing you agree that AI suggestions are advisory only. CareerPilot never applies on your behalf
            and never claims sample records are live vacancies.
          </p>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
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

const FEATURES = [
  { icon: Target, title: "Know where you stand", text: "Transparent eligibility checks and explainable match scores." },
  { icon: FileText, title: "Resume intelligence", text: "ATS-focused feedback and tailored improvement suggestions." },
  { icon: Bot, title: "Career assistant", text: "Ask questions grounded in your profile and saved opportunities." },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { user, loginDemo, refresh } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const config = useQuery({ queryKey: ["runtime-config"], queryFn: apiClient.config, retry: false });

  useEffect(() => {
    if (user) navigate(user.onboarding_completed ? "/dashboard" : "/onboarding", { replace: true });
  }, [user, navigate]);

  const supabaseEnabled = Boolean(
    config.data?.integrations.supabase && import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  );
  const demoEnabled = Boolean(config.data?.integrations.demo_auth);

  const demoMutation = useMutation({
    mutationFn: () => loginDemo(email.trim(), name.trim()),
    onSuccess: async () => {
      toast("Demo session created — all records are labelled DEMO", "success");
      await refresh();
      navigate("/onboarding", { replace: true });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const supabaseMutation = useMutation({
    mutationFn: async () => {
      if (!supabaseEnabled) throw new Error("Supabase authentication is not configured.");
      const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
      if (mode === "signup") {
        const { data, error } = await client.auth.signUp({ email: authEmail.trim(), password });
        if (error) throw error;
        if (!data.session) throw new Error("Check your email to confirm your account, then sign in.");
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email: authEmail.trim(), password });
        if (error) throw error;
      }
      const { data } = await client.auth.getSession();
      if (!data.session?.access_token) throw new Error("No access token was returned. Please try again.");
      localStorage.setItem("careerpilot.access_token", data.session.access_token);
      await refresh();
    },
    onSuccess: () => {
      toast("Signed in with Supabase", "success");
      navigate("/dashboard", { replace: true });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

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
            <h2 className="text-2xl font-bold">Welcome back</h2>
            <p className="mt-1.5 text-sm text-muted">Choose how you want to continue.</p>

            {config.isLoading && <Spinner label="Checking available sign-in options…" />}

            {!config.isLoading && (
              <div className="mt-7 space-y-6">
                {supabaseEnabled && (
                  <div>
                    <div className="mb-4 flex items-center gap-3">
                      <span className="h-px flex-1 bg-white/10" />
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted">Secure account</span>
                      <span className="h-px flex-1 bg-white/10" />
                    </div>
                    <div className="mb-4 flex rounded-xl border border-white/10 bg-white/[0.02] p-1">
                      {(["signin", "signup"] as const).map((item) => (
                        <button
                          key={item}
                          onClick={() => setMode(item)}
                          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                            mode === item ? "bg-primary/20 text-text" : "text-muted hover:text-text"
                          }`}
                        >
                          {item === "signin" ? "Sign in" : "Create account"}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-3">
                      <Field label="Email address">
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input
                            className="pl-10"
                            type="email"
                            value={authEmail}
                            onChange={(event) => setAuthEmail(event.target.value)}
                            placeholder="you@example.com"
                          />
                        </div>
                      </Field>
                      <Field label="Password" hint="Never shared with the backend or stored in browser history.">
                        <div className="relative">
                          <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input
                            className="pl-10"
                            type="password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder="At least 6 characters"
                          />
                        </div>
                      </Field>
                      <Button
                        className="w-full"
                        loading={supabaseMutation.isPending}
                        onClick={() => supabaseMutation.mutate()}
                        disabled={!authEmail || password.length < 6}
                      >
                        {mode === "signin" ? "Sign in securely" : "Create secure account"}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="my-6 flex items-center gap-3">
                      <span className="h-px flex-1 bg-white/10" />
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted">or</span>
                      <span className="h-px flex-1 bg-white/10" />
                    </div>
                  </div>
                )}

                {demoEnabled ? (
                  <div>
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-warning">Demo workspace</p>
                    <div className="space-y-3">
                      <Field label="Your name">
                        <div className="relative">
                          <UserRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input
                            className="pl-10"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Demo Candidate"
                          />
                        </div>
                      </Field>
                      <Field label="Email address">
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                          <Input
                            className="pl-10"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="you@example.com"
                          />
                        </div>
                      </Field>
                      <Button
                        variant="secondary"
                        className="w-full"
                        loading={demoMutation.isPending}
                        disabled={!name.trim() || !email.trim()}
                        onClick={() => demoMutation.mutate()}
                      >
                        Explore the demo workspace
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                      <p className="text-[11px] leading-relaxed text-muted">
                        No password is stored. Demo mode uses clearly-labelled sample opportunities so you can
                        evaluate every feature safely.
                      </p>
                    </div>
                  </div>
                ) : (
                  !supabaseEnabled && (
                    <div className="rounded-xl border border-danger/20 bg-danger/[0.05] p-4 text-sm text-muted">
                      Authentication is not configured. Add Supabase credentials or enable demo auth in the backend.
                    </div>
                  )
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

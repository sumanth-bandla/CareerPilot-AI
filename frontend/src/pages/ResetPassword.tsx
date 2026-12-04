import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { CheckCircle2, KeyRound, LockKeyhole } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { Button, Field, Input } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { errorMessage } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export function ResetPasswordPage() {
  const { toast } = useToast();
  const { updatePassword, user } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const client = supabase;
      if (!client) {
        setError("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
        return;
      }
      // Supabase handles the recovery token from the URL (detectSessionInUrl=true).
      const { data, error: sessionError } = await client.auth.getSession();
      if (!mounted) return;
      if (sessionError) {
        setError(sessionError.message);
        return;
      }
      if (data.session) {
        setReady(true);
        return;
      }
      // Give the client a moment to process URL hash/code.
      setTimeout(async () => {
        const next = await client.auth.getSession();
        if (!mounted) return;
        if (next.data.session) setReady(true);
        else setError("This reset link is invalid or expired. Request a new password reset email.");
      }, 800);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const mutation = useMutation({
    mutationFn: async () => {
      if (password.length < 6) throw new Error("Password must be at least 6 characters.");
      if (password !== confirm) throw new Error("Passwords do not match.");
      await updatePassword(password);
    },
    onSuccess: () => {
      setDone(true);
      toast("Password updated. You can continue to your dashboard.", "success");
    },
    onError: (err) => toast(errorMessage(err), "error"),
  });

  if (done) return <Navigate to={user ? "/dashboard" : "/login"} replace />;

  return (
    <div className="min-h-screen bg-ink bg-hero-glow">
      <div className="mx-auto flex min-h-screen max-w-lg items-center px-5 py-10">
        <div className="surface w-full p-6 sm:p-8">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <KeyRound className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold">Set a new password</h1>
          <p className="mt-1.5 text-sm text-muted">Choose a new password for your CareerPilot AI account.</p>

          {error && (
            <div className="mt-6 rounded-xl border border-danger/20 bg-danger/[0.05] p-4 text-sm text-muted">
              {error}
              <div className="mt-3">
                <a className="text-primary hover:underline" href="/login">Back to sign in</a>
              </div>
            </div>
          )}

          {!error && !ready && (
            <p className="mt-6 text-sm text-muted">Validating your secure reset link…</p>
          )}

          {!error && ready && (
            <div className="mt-6 space-y-4">
              <Field label="New password" hint="At least 6 characters.">
                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input className="pl-10" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
                </div>
              </Field>
              <Field label="Confirm new password">
                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input className="pl-10" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
                </div>
              </Field>
              <Button className="w-full" loading={mutation.isPending} disabled={password.length < 6 || confirm.length < 6} onClick={() => mutation.mutate()}>
                <CheckCircle2 className="h-4 w-4" /> Update password
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

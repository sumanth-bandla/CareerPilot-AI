import { Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Layout } from "@/components/Layout";
import { ToastProvider } from "@/hooks/useToast";
import { useAuth } from "@/hooks/useAuth";
import type { ReactNode } from "react";
import { LoginPage } from "@/pages/Login";
import { ResetPasswordPage } from "@/pages/ResetPassword";
import { DashboardPage } from "@/pages/Dashboard";
import { OpportunitiesPage } from "@/pages/Opportunities";
import { OpportunityDetailPage } from "@/pages/OpportunityDetail";
import { MatchingPage } from "@/pages/Matching";
import { AssistantPage } from "@/pages/Assistant";
import { ResumePage } from "@/pages/Resume";
import { SkillsPage } from "@/pages/Skills";
import { ApplicationsPage } from "@/pages/Applications";
import { NotificationsPage } from "@/pages/Notifications";
import { ProfilePage } from "@/pages/Profile";
import { SettingsPage } from "@/pages/Settings";
import { SourcesPage } from "@/pages/Sources";
import { OnboardingPage } from "@/pages/Onboarding";

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink text-muted">
        <Loader2 className="mr-3 h-5 w-5 animate-spin text-primary" /> Loading CareerPilot…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function OnboardingGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user && !user.onboarding_completed) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/onboarding"
          element={
            <Protected>
              <OnboardingPage />
            </Protected>
          }
        />
        <Route
          element={
            <Protected>
              <OnboardingGate>
                <Layout />
              </OnboardingGate>
            </Protected>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/opportunities" element={<OpportunitiesPage />} />
          <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
          <Route path="/matching" element={<MatchingPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/resume" element={<ResumePage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/sources" element={<SourcesPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </ToastProvider>
  );
}

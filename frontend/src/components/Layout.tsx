import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Bot,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronRight,
  CircleUserRound,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { apiClient, errorMessage, formatDate } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Badge, cn } from "./ui";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/opportunities", label: "Opportunities", icon: BriefcaseBusiness },
  { to: "/matching", label: "AI Matching", icon: Target },
  { to: "/assistant", label: "AI Assistant", icon: Bot },
  { to: "/resume", label: "Resume Intelligence", icon: FileText },
  { to: "/skills", label: "Skill Roadmap", icon: GraduationCap },
  { to: "/applications", label: "Applications", icon: ChartNoAxesCombined },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/sources", label: "Official Sources", icon: Search },
];

const ACCOUNT = [
  { to: "/profile", label: "My Profile", icon: CircleUserRound },
  { to: "/settings", label: "Settings", icon: Settings },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const location = useLocation();

  return (
    <div className="flex h-full flex-col bg-sidebar/95 backdrop-blur-xl">
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-glow">
          <Sparkles className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="font-display text-sm font-bold tracking-tight text-text">CareerPilot<span className="text-primary"> AI</span></p>
          <p className="text-[10px] uppercase tracking-[0.15em] text-muted">Career intelligence</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Main navigation">
        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted/60">Workspace</p>
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                isActive || location.pathname.startsWith(`${to}/`)
                  ? "bg-gradient-to-r from-primary/20 to-secondary/10 text-text shadow-[inset_2px_0_0_0_var(--tw-gradient-from)]"
                  : "text-muted hover:bg-white/[0.04] hover:text-text",
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="flex-1">{label}</span>
            <ChevronRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
          </NavLink>
        ))}
        <p className="mb-2 mt-6 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted/60">Account</p>
        {ACCOUNT.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                isActive ? "bg-white/[0.07] text-text" : "text-muted hover:bg-white/[0.04] hover:text-text",
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        {user?.is_demo && (
          <div className="mb-3 rounded-xl border border-warning/20 bg-warning/[0.06] px-3 py-2.5">
            <Badge className="border-warning/30 bg-warning/10 text-warning">DEMO MODE</Badge>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              The opportunities are sample records. Always verify official notifications before applying.
            </p>
          </div>
        )}
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 text-xs font-bold text-text">
            {(user?.name || user?.email || "C").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text">{user?.name || "Candidate"}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>
          <button
            aria-label="Log out"
            title="Log out"
            onClick={() => {
              logout();
              toast("Signed out", "success");
              navigate("/login");
            }}
            className="rounded-lg p-2 text-muted transition hover:bg-white/10 hover:text-danger"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const notifications = useQuery({
    queryKey: ["notifications", "header"],
    queryFn: () => apiClient.notifications(),
    refetchInterval: 60_000,
  });
  const markAll = useMutation({
    mutationFn: apiClient.markAllRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast("All notifications marked as read", "success");
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const unread = notifications.data?.unread_count || 0;
  const heading = NAV.find((item) => location.pathname.startsWith(item.to))?.label || "Workspace";

  return (
    <div className="min-h-screen bg-ink bg-hero-glow">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[250px] border-r border-white/[0.06] lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Navigation menu">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-[270px] border-r border-white/10">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[250px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button
              className="rounded-xl p-2 text-muted transition hover:bg-white/5 hover:text-text lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden min-w-0 sm:block">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted">CareerPilot / {heading}</p>
              <p className="truncate text-sm font-semibold text-text">
                {formatDate(new Date().toISOString(), false)}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="relative">
                <button
                  aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
                  onClick={() => navigate("/notifications")}
                  className="relative rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5 text-muted transition hover:text-text"
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>
              </div>
              {unread > 0 && (
                <button
                  onClick={() => markAll.mutate()}
                  disabled={markAll.isPending}
                  className="hidden rounded-xl border border-white/[0.07] px-3 py-2 text-xs text-muted transition hover:text-text sm:block"
                >
                  Mark all read
                </button>
              )}
              <button
                onClick={() => navigate("/profile")}
                className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] py-1.5 pl-1.5 pr-3 text-sm text-text transition hover:border-primary/30"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary/40 to-secondary/40 text-[11px] font-bold">
                  {(user?.name || user?.email || "C").slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden max-w-[140px] truncate sm:block">{user?.name || "Profile"}</span>
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="mx-auto max-w-[1500px] px-4 pb-8 text-center text-xs text-muted/60 sm:px-6 lg:px-8">
          CareerPilot AI · AI assistance must be verified against official sources · No applications are submitted automatically
        </footer>
      </div>
    </div>
  );
}

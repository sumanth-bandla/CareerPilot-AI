import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  Lightbulb,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { apiClient, errorMessage, formatDate } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Badge, Card, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner } from "@/components/ui";

const CHART_COLORS = ["#7788FF", "#9B72F2", "#54D6E8", "#48D6A0"];

function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
  accent,
}: {
  icon: typeof BriefcaseBusiness;
  label: string;
  value: string | number;
  sublabel?: string;
  accent: string;
}) {
  return (
    <Card className="relative overflow-hidden p-5" hover>
      <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-10 blur-2xl" style={{ background: accent }} />
      <div className="mb-4 flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${accent}20`, color: accent }}>
          <Icon className="h-5 w-5" />
        </span>
        <TrendingUp className="h-4 w-4 text-muted/40" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-text/90">{label}</p>
      {sublabel && <p className="mt-1 text-xs text-muted">{sublabel}</p>}
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: apiClient.dashboard });

  if (dashboard.isLoading) return <Spinner label="Building your career overview…" />;
  if (dashboard.isError) return <ErrorState message={errorMessage(dashboard.error)} retry={() => void dashboard.refetch()} />;
  const data = dashboard.data!;

  return (
    <>
      <PageHeader
        eyebrow="Command centre"
        title={`Good to see you, ${data.greeting_name}`}
        description="Your opportunities, application momentum and next best actions in one intelligent view."
        actions={
          <>
            <Link to="/opportunities" className="btn-secondary">
              <BriefcaseBusiness className="h-4 w-4" /> Explore opportunities
            </Link>
            <Link to="/assistant" className="btn-primary">
              <Sparkles className="h-4 w-4" /> Ask the assistant
            </Link>
          </>
        }
      />

      {data.demo_data_present && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-warning/25 bg-warning/[0.06] px-4 py-3 text-sm text-muted">
          <Badge className="border-warning/30 bg-warning/10 text-warning">DEMO DATA</Badge>
          <span className="flex-1">
            These opportunities are clearly-labelled samples, not live verified vacancies. Verify official notifications before applying.
          </span>
          <Link to="/sources" className="font-semibold text-warning hover:underline">
            View official sources →
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Target} label="Matched opportunities" value={data.stats.matched_opportunities} sublabel={`${data.stats.eligible_opportunities} eligible`} accent="#7788FF" />
        <StatCard icon={CheckCircle2} label="Applications tracked" value={data.stats.applications} sublabel={`${data.stats.interviews} interviews`} accent="#48D6A0" />
        <StatCard icon={Bookmark} label="Saved roles" value={data.stats.saved_jobs} sublabel="Shortlisted for later" accent="#54D6E8" />
        <StatCard icon={GraduationCap} label="Profile strength" value={`${data.stats.profile_completion}%`} sublabel={`${data.stats.skills_identified} skills identified`} accent="#9B72F2" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Application momentum</h2>
              <p className="text-xs text-muted">Applications and matches over the last 7 days</p>
            </div>
            <span className="rounded-lg bg-primary/10 p-2 text-primary"><Activity className="h-4 w-4" /></span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.weekly_activity} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="appGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7788FF" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#7788FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#12192A", border: "1px solid #243049", borderRadius: 12 }} />
                <Area type="monotone" dataKey="applications" stroke="#7788FF" strokeWidth={2} fill="url(#appGradient)" name="Applications" />
                <Area type="monotone" dataKey="matches" stroke="#54D6E8" strokeWidth={2} fill="transparent" name="Matches" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Opportunity mix</h2>
              <p className="text-xs text-muted">By category</p>
            </div>
            <Link to="/opportunities" className="text-xs font-semibold text-primary hover:underline">View all</Link>
          </div>
          <div className="flex items-center gap-4">
            <div className="h-48 w-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.charts.categories} dataKey="value" nameKey="name" innerRadius={52} outerRadius={76} paddingAngle={4}>
                    {data.charts.categories.map((entry, index) => (
                      <Cell key={entry.key} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#12192A", border: "1px solid #243049", borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-3">
              {data.charts.categories.map((entry, index) => (
                <div key={entry.key} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />
                    {entry.name}
                  </span>
                  <span className="font-semibold">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Recommended for you</h2>
              <p className="text-xs text-muted">Ranked by eligibility first, then relevance</p>
            </div>
            <Link to="/matching" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Run full analysis <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recommended.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {data.recommended.map((opportunity) => (
                <OpportunityCard key={opportunity.id} opportunity={opportunity} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<Target className="h-5 w-5" />} title="No recommendations yet" description="Complete your profile and run a match analysis to see personalised results." action={<Link to="/profile" className="btn-primary">Complete profile</Link>} />
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-warning" />
              <h2 className="font-semibold">AI suggestions</h2>
            </div>
            <div className="space-y-3">
              {data.ai_suggestions.map((suggestion, index) => (
                <div key={index} className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-sm leading-relaxed text-muted">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                    {index + 1}
                  </span>
                  {suggestion}
                </div>
              ))}
            </div>
            {!data.integrations.gemini_configured && (
              <p className="mt-3 text-[11px] text-muted">Suggestions currently come from the local rules engine. Add GEMINI_API_KEY for AI-generated guidance.</p>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-accent" />
                <h2 className="font-semibold">Recent alerts</h2>
              </div>
              {data.unread_notifications > 0 && <Badge tone="primary">{data.unread_notifications} unread</Badge>}
            </div>
            {data.notifications.length ? (
              <div className="space-y-3">
                {data.notifications.slice(0, 4).map((item) => (
                  <Link key={item.id} to={item.link || "/notifications"} className="block rounded-xl border border-white/[0.06] p-3 transition hover:border-primary/20">
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-muted">{item.body}</p>
                    <p className="mt-1.5 text-[10px] text-muted/70">{formatDate(item.created_at, true)}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">No alerts yet. Save a role or add an application to get started.</p>
            )}
            <Link to="/notifications" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              All notifications <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Clock3 className="h-5 w-5 text-danger" />
              <h2 className="font-semibold">Upcoming deadlines</h2>
            </div>
            {data.deadlines.length ? (
              <div className="space-y-2">
                {data.deadlines.map((item) => (
                  <Link key={item.id} to={`/opportunities/${item.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] px-3 py-2.5 text-sm transition hover:border-primary/20">
                    <span className="min-w-0 flex-1 truncate">{item.title}</span>
                    <span className="shrink-0 text-xs text-warning">{formatDate(item.deadline)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">No upcoming deadlines in the catalogue.</p>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Profile strength</h2>
              <span className="text-sm font-bold text-primary">{data.stats.profile_completion}%</span>
            </div>
            <ProgressBar value={data.stats.profile_completion} />
            <p className="mt-3 text-xs leading-relaxed text-muted">
              {data.stats.profile_completion < 80
                ? `You are ${user?.name || "almost"} there. Add projects, experience and preferences to improve match accuracy.`
                : "Your profile is in great shape. Keep it current as your goals change."}
            </p>
            <Link to="/profile" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Edit profile <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </div>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Applications by month</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.applications_over_time} margin={{ left: -25, right: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#12192A", border: "1px solid #243049", borderRadius: 12 }} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                <Bar dataKey="count" fill="#7788FF" radius={[6, 6, 0, 0]} name="Applications" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Pipeline status</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.application_status.filter((item) => item.value > 0)} layout="vertical" margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis dataKey="name" type="category" width={100} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "#12192A", border: "1px solid #243049", borderRadius: 12 }} />
                <Bar dataKey="value" fill="#9B72F2" radius={[0, 6, 6, 0]} name="Count" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-8">
        <PageHeader eyebrow="Quick actions" title="Keep your momentum going" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { to: "/resume", icon: FileText, title: "Analyse resume", text: "Get ATS-focused feedback instantly." },
            { to: "/skills", icon: GraduationCap, title: "Build a roadmap", text: "Turn skill gaps into a weekly plan." },
            { to: "/applications", icon: BriefcaseBusiness, title: "Track applications", text: "Move every role through your pipeline." },
            { to: "/settings", icon: Sparkles, title: "Tune matching", text: "Adjust scoring weights to your priorities." },
          ].map(({ to, icon: Icon, title, text }) => (
            <Link key={to} to={to} className="surface surface-hover p-5">
              <Icon className="mb-4 h-5 w-5 text-primary" />
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-xs text-muted">{text}</p>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

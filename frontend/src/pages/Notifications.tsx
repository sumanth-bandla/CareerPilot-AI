import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, MailOpen, Trash2 } from "lucide-react";
import { apiClient, errorMessage, formatDate } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, cn } from "@/components/ui";

const TYPE_STYLES: Record<string, string> = {
  deadline: "border-danger/30 bg-danger/10 text-danger",
  application: "border-primary/30 bg-primary/10 text-primary",
  application_status: "border-accent/30 bg-accent/10 text-accent",
  resume: "border-secondary/30 bg-secondary/10 text-secondary",
  match: "border-success/30 bg-success/10 text-success",
  system: "border-white/15 bg-white/5 text-muted",
};

export function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const notifications = useQuery({
    queryKey: ["notifications", unreadOnly],
    queryFn: () => apiClient.notifications(unreadOnly),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const markAll = useMutation({
    mutationFn: apiClient.markAllRead,
    onSuccess: () => {
      toast("All notifications marked as read", "success");
      refresh();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiClient.markRead(id),
    onSuccess: refresh,
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.deleteNotification(id),
    onSuccess: () => {
      toast("Notification deleted", "success");
      refresh();
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const items = notifications.data?.items || [];

  return (
    <>
      <PageHeader
        eyebrow="Notifications"
        title="Stay ahead of every deadline"
        description="Deadline reminders, application updates and resume insights — all generated from your own data."
        actions={
          <Button
            variant="secondary"
            loading={markAll.isPending}
            disabled={!notifications.data?.unread_count}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setUnreadOnly(false)}
            className={cn("rounded-lg border px-3 py-1.5 text-xs", !unreadOnly ? "border-primary/40 bg-primary/10 text-text" : "border-white/10 text-muted")}
          >
            All
          </button>
          <button
            onClick={() => setUnreadOnly(true)}
            className={cn("rounded-lg border px-3 py-1.5 text-xs", unreadOnly ? "border-primary/40 bg-primary/10 text-text" : "border-white/10 text-muted")}
          >
            Unread
            {notifications.data?.unread_count ? <span className="ml-1.5 rounded-full bg-danger px-1.5 text-[10px] text-white">{notifications.data.unread_count}</span> : null}
          </button>
        </div>
        <p className="text-xs text-muted">Reminders are in-app only until email delivery is configured.</p>
      </div>

      {notifications.isLoading ? (
        <Spinner label="Loading notifications…" />
      ) : notifications.isError ? (
        <ErrorState message={errorMessage(notifications.error)} retry={() => void notifications.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={unreadOnly ? "You're all caught up" : "No notifications yet"}
          description="Save an opportunity, add an application or analyse your resume to start receiving useful updates."
          action={<Link to="/opportunities" className="btn-primary">Explore opportunities</Link>}
        />
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const unread = !item.read_at;
            return (
              <Card key={item.id} className={cn("p-4 transition", unread && "border-primary/20 bg-primary/[0.03]")}>
                <div className="flex items-start gap-4">
                  <div className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border", TYPE_STYLES[item.type] || TYPE_STYLES.system)}>
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn("text-sm", unread ? "font-semibold text-text" : "font-medium text-text/85")}>{item.title}</p>
                      <Badge className={TYPE_STYLES[item.type] || TYPE_STYLES.system}>{item.type.replace("_", " ")}</Badge>
                      {unread && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                    </div>
                    {item.body && <p className="mt-1 text-sm leading-relaxed text-muted">{item.body}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <span className="text-[10px] text-muted/70">{formatDate(item.created_at, true)}</span>
                      {item.link && (
                        <Link to={item.link} className="text-[11px] font-semibold text-primary hover:underline" onClick={() => unread && markRead.mutate(item.id)}>
                          Open →
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {unread && (
                      <button aria-label="Mark as read" onClick={() => markRead.mutate(item.id)} className="rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-success">
                        <MailOpen className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button aria-label="Delete notification" onClick={() => remove.mutate(item.id)} className="rounded-lg p-2 text-muted transition hover:bg-danger/10 hover:text-danger">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  ChevronRight,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  Wrench,
} from "lucide-react";
import { apiClient, errorMessage, formatDate } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, EmptyState, PageHeader, Spinner, cn } from "@/components/ui";
import type { ChatMessage, ChatSource } from "@/types";

const STARTERS = [
  "Which roles fit my profile best right now?",
  "What skills should I learn next for a Data Analyst role?",
  "How can I improve my resume for internships?",
  "Create a 4-week study plan for SQL and Python.",
];

interface UiMessage extends ChatMessage {
  sources?: ChatSource[];
  provider?: string;
  degraded?: boolean;
}

export function AssistantPage() {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const conversations = useQuery({ queryKey: ["conversations"], queryFn: apiClient.conversations });
  const existing = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () => apiClient.messages(conversationId!),
    enabled: Boolean(conversationId),
  });

  useEffect(() => {
    if (existing.data) {
      setMessages(existing.data.items.map((item) => ({ ...item })));
    }
  }, [existing.data]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const chat = useMutation({
    mutationFn: (text: string) => apiClient.chat(text, conversationId || undefined),
    onSuccess: (result) => {
      setConversationId(result.conversation_id);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: result.message,
          sources: result.sources,
          provider: result.provider,
          degraded: result.degraded,
        },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (error) => {
      toast(errorMessage(error), "error");
      setMessages((current) => current.filter((item) => item.id !== "pending"));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.deleteConversation(id),
    onSuccess: (_data, id) => {
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
      }
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast("Conversation deleted", "success");
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean || chat.isPending) return;
    setMessages((current) => [
      ...current,
      { id: "pending", role: "user", content: clean },
    ]);
    setDraft("");
    chat.mutate(clean);
  };

  const startNew = () => {
    setConversationId(null);
    setMessages([]);
  };

  return (
    <>
      <PageHeader
        eyebrow="CareerPilot Intelligence"
        title="Your career assistant"
        description="Ask about roles, skill gaps, applications or study plans. Answers are grounded in your profile and the opportunity catalogue — verify anything important."
        actions={
          <Button variant="secondary" onClick={startNew}>
            <MessageSquarePlus className="h-4 w-4" /> New conversation
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[270px_1fr]">
        <Card className="hidden max-h-[calc(100vh-220px)] flex-col overflow-hidden xl:flex">
          <div className="border-b border-white/[0.06] p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Conversations</p>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {conversations.isLoading ? (
              <div className="flex justify-center p-6"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>
            ) : !conversations.data?.items.length ? (
              <p className="p-4 text-xs leading-relaxed text-muted">No conversations yet. Ask your first question to begin.</p>
            ) : (
              conversations.data.items.map((conversation) => (
                <div key={conversation.id} className="group relative">
                  <button
                    onClick={() => setConversationId(conversation.id)}
                    className={cn(
                      "mb-1 w-full rounded-xl p-3 pr-9 text-left transition",
                      conversationId === conversation.id ? "bg-primary/10 text-text" : "text-muted hover:bg-white/[0.04] hover:text-text",
                    )}
                  >
                    <p className="truncate text-sm font-medium">{conversation.title}</p>
                    <p className="mt-1 text-[10px] text-muted/70">{formatDate(conversation.updated_at, true)}</p>
                  </button>
                  <button
                    aria-label="Delete conversation"
                    onClick={() => remove.mutate(conversation.id)}
                    className="absolute right-2 top-3 rounded-md p-1.5 text-muted opacity-0 transition hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="border-t border-white/[0.06] p-3 text-[10px] leading-relaxed text-muted/70">
            Conversations are private to your account. Do not share sensitive personal data.
          </div>
        </Card>

        <Card className="flex h-[calc(100vh-210px)] min-h-[540px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary">
                <Bot className="h-4 w-4 text-white" />
              </span>
              <div>
                <p className="text-sm font-semibold">CareerPilot Intelligence</p>
                <p className="text-[10px] text-muted">Grounded career guidance · not an official decision</p>
              </div>
            </div>
            <Badge tone="primary">AI</Badge>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6">
            {existing.isLoading && conversationId ? (
              <Spinner label="Loading conversation…" />
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-2xl py-6">
                <div className="mb-6 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/25 to-secondary/25">
                    <Sparkles className="h-7 w-7 text-primary" />
                  </div>
                  <h2 className="text-lg font-semibold">What would you like to work on?</h2>
                  <p className="mt-1 text-sm text-muted">I use your profile, matches and application data as context.</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter}
                      onClick={() => send(starter)}
                      className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.07] p-3.5 text-left text-sm text-muted transition hover:border-primary/30 hover:text-text"
                    >
                      {starter}
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((message, index) => (
                  <div key={message.id || index} className={cn("flex gap-3", message.role === "user" && "flex-row-reverse")}>
                    <div className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      message.role === "user" ? "bg-white/[0.06] text-muted" : "bg-gradient-to-br from-primary to-secondary text-white",
                    )}>
                      {message.role === "user" ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    </div>
                    <div className={cn("max-w-[85%] space-y-2", message.role === "user" && "items-end text-right")}>
                      <div className={cn(
                        "rounded-2xl px-4 py-3 text-sm leading-relaxed",
                        message.role === "user" ? "rounded-tr-sm bg-primary/15 text-text" : "rounded-tl-sm border border-white/[0.06] bg-white/[0.03] text-text/90",
                      )}>
                        <p className="whitespace-pre-line">{message.content}</p>
                      </div>
                      {message.degraded && (
                        <p className="flex items-center gap-1.5 text-[10px] text-warning">
                          <Wrench className="h-3 w-3" /> Generated by the local rules engine — add a Gemini key for richer answers.
                        </p>
                      )}
                      {message.sources && message.sources.length > 0 && (
                        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-left">
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted">Grounded sources</p>
                          <div className="space-y-1.5">
                            {message.sources.map((source) => (
                              <a key={`${source.title}-${source.url}`} href={source.url || "#"} target="_blank" rel="noopener noreferrer" className="flex items-start justify-between gap-2 text-xs text-muted transition hover:text-text">
                                <span>{source.title} · {source.organization}{source.is_demo ? " (DEMO)" : ""}</span>
                                <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chat.isPending && (
                  <div className="flex gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary text-white"><Bot className="h-4 w-4" /></div>
                    <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-sm text-muted">
                      <Loader2 className="h-4 w-4 animate-spin text-primary" /> Thinking through your profile…
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(draft);
            }}
            className="border-t border-white/[0.06] p-4"
          >
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send(draft);
                  }
                }}
                rows={1}
                placeholder="Ask about roles, skills, resumes or applications…"
                className="input-field max-h-32 min-h-[46px] flex-1 resize-none py-3"
                aria-label="Message"
              />
              <Button type="submit" disabled={!draft.trim() || chat.isPending} className="h-[46px] px-4">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-2 text-[10px] text-muted/60">
              AI suggestions are advisory. Never add experience or skills you cannot verify. Press Enter to send, Shift+Enter for a new line.
            </p>
          </form>
        </Card>
      </div>
    </>
  );
}

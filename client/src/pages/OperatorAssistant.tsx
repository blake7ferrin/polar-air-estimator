import { useEffect, useMemo, useState } from "react";
import { nanoid } from "nanoid";
import { Bot, CalendarDays, Loader2, Search, Send, Sparkles, TriangleAlert, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";

type HistoryMessage = {
  role: string;
  content: string;
  createdAt?: string | Date;
};

type PendingAction = {
  id: string;
  type: "create_customer" | "create_lead" | "create_job" | "create_estimate";
  title: string;
  summary: string;
  ready: boolean;
  missingFields: string[];
  payload: Record<string, unknown>;
};

const STARTERS = [
  {
    icon: CalendarDays,
    label: "Today's summary",
    prompt: "What's going on today?",
  },
  {
    icon: Wrench,
    label: "Unscheduled jobs",
    prompt: "Show me unscheduled jobs",
  },
  {
    icon: TriangleAlert,
    label: "Overdue invoices",
    prompt: "Which invoices are overdue?",
  },
  {
    icon: Search,
    label: "Customer lookup",
    prompt: "Find customer John Smith",
  },
];

function getSessionId() {
  const key = "operator-assistant-session";
  const existing = window.localStorage.getItem(key);
  if (existing) {
    return existing;
  }

  const next = nanoid(12);
  window.localStorage.setItem(key, next);
  return next;
}

export default function OperatorAssistant() {
  const [sessionId, setSessionId] = useState("");
  const [message, setMessage] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const utils = trpc.useUtils();

  useEffect(() => {
    setSessionId(getSessionId());
  }, []);

  const historyQuery = trpc.operator.getHistory.useQuery(
    { sessionId },
    { enabled: Boolean(sessionId), refetchOnWindowFocus: false },
  );

  const sendMutation = trpc.operator.send.useMutation({
    onSuccess: async () => {
      setMessage("");
      await utils.operator.getHistory.invalidate({ sessionId });
    },
  });

  const executeMutation = trpc.operator.executePending.useMutation({
    onSuccess: async () => {
      await utils.operator.getHistory.invalidate({ sessionId });
    },
  });

  useEffect(() => {
    if (!pendingPrompt || !sessionId || sendMutation.isPending) {
      return;
    }

    sendMutation.mutate({ sessionId, message: pendingPrompt });
    setPendingPrompt(null);
  }, [pendingPrompt, sendMutation, sessionId]);

  const messages = useMemo(() => {
    const history: HistoryMessage[] = historyQuery.data ?? [];
    const pendingUser: HistoryMessage[] = sendMutation.isPending && message.trim()
      ? [{ role: "user", content: message.trim() }]
      : [];

    return [...history, ...pendingUser];
  }, [historyQuery.data, message, sendMutation.isPending]);

  const cards = sendMutation.data?.cards ?? [];
  const suggestions = sendMutation.data?.suggestions ?? [];
  const pendingAction = (sendMutation.data?.pendingAction ?? null) as PendingAction | null;

  const handleSubmit = () => {
    const trimmed = message.trim();
    if (!trimmed || !sessionId || sendMutation.isPending) {
      return;
    }

    sendMutation.mutate({ sessionId, message: trimmed });
  };

  return (
    <div className="h-full bg-[radial-gradient(circle_at_top,_rgba(43,87,151,0.12),_transparent_40%),linear-gradient(180deg,_#f7fafc_0%,_#edf3fb_100%)]">
      <div className="grid h-full min-h-0 gap-4 p-4 lg:grid-cols-[minmax(0,1.4fr)_360px]">
        <Card className="min-h-0 border-slate-200/80 bg-white/90 shadow-sm backdrop-blur">
          <CardHeader className="gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2B5797] text-white shadow-sm">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg text-slate-900">Operator Assistant</CardTitle>
                    <p className="text-sm text-slate-500">Ask what is happening in Housecall Pro, then drill down fast.</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {STARTERS.map((starter) => (
                    <Button
                      key={starter.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      onClick={() => setPendingPrompt(starter.prompt)}
                    >
                      <starter.icon className="h-3.5 w-3.5" />
                      {starter.label}
                    </Button>
                  ))}
                </div>
              </div>
              <Badge className="bg-[#2B5797] text-white hover:bg-[#2B5797]">Read-only MVP</Badge>
            </div>
          </CardHeader>

          <CardContent className="flex min-h-0 flex-1 flex-col gap-4 p-0">
            <ScrollArea className="min-h-0 flex-1 px-4 py-4">
              <div className="space-y-3 pb-2">
                {messages.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-5 text-sm text-slate-600">
                    Start with a quick operating question like <span className="font-medium text-slate-800">"what's going on today?"</span> or <span className="font-medium text-slate-800">"find customer John Smith."</span>
                  </div>
                )}

                {messages.map((item, index) => {
                  const isAssistant = item.role === "assistant";
                  return (
                    <div
                      key={`${item.role}-${index}-${item.createdAt ?? ""}`}
                      className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                          isAssistant
                            ? "bg-white text-slate-700 border border-slate-200"
                            : "bg-[#2B5797] text-white"
                        }`}
                      >
                        <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.18em] opacity-70">
                          {isAssistant ? "Assistant" : "You"}
                        </div>
                        <div className="whitespace-pre-wrap leading-6">{item.content}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            <div className="border-t border-slate-100 p-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <Textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder="Ask about jobs, invoices, customers, estimates, leads, or tomorrow's schedule..."
                  className="min-h-[88px] resize-none border-0 px-0 py-0 text-sm shadow-none focus-visible:ring-0"
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-400">Shift+Enter for a newline. Writes come next with confirmation gates.</p>
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!message.trim() || sendMutation.isPending || !sessionId}
                    className="bg-[#2B5797] hover:bg-[#1f4679]"
                  >
                    {sendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Send
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex min-h-0 flex-col gap-4">
          <Card className="border-slate-200/80 bg-[#1d3352] text-white shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-blue-200/70">
                <Sparkles className="h-3.5 w-3.5" />
                Housecall board
              </div>
              <h2 className="mt-3 text-xl font-semibold">Internal assistant for office and ops</h2>
              <p className="mt-2 text-sm leading-6 text-blue-100/80">
                This first pass is tuned for fast answers: today summary, unscheduled jobs, overdue invoices, customer lookup, estimates this week, leads, and tomorrow's schedule.
              </p>
            </CardContent>
          </Card>

          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-4 pr-1">
              <Card className="border-slate-200 bg-white/90 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base text-slate-900">Current result</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {sendMutation.isPending && (
                    <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Pulling Housecall Pro data...
                    </div>
                  )}

                  {!sendMutation.isPending && cards.length === 0 && (
                    <div className="rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-500">
                      Results from your latest question will land here as quick cards.
                    </div>
                  )}

                  {cards.map((card, index) => (
                    <div
                      key={`${card.title}-${index}`}
                      className={`rounded-2xl border px-4 py-4 ${
                        card.tone === "warn"
                          ? "border-amber-200 bg-amber-50/70"
                          : card.tone === "good"
                            ? "border-emerald-200 bg-emerald-50/70"
                            : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {card.eyebrow && (
                            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">{card.eyebrow}</div>
                          )}
                          <h3 className="mt-1 text-sm font-semibold text-slate-900">{card.title}</h3>
                        </div>
                        {card.value && (
                          <div className="text-sm font-semibold text-slate-700">{card.value}</div>
                        )}
                      </div>
                      <div className="mt-3 space-y-1.5">
                        {card.lines.map((line) => (
                          <div key={line} className="text-sm leading-6 text-slate-600">{line}</div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {pendingAction && (
                    <div className={`rounded-2xl border px-4 py-4 ${pendingAction.ready ? "border-emerald-200 bg-emerald-50/70" : "border-amber-200 bg-amber-50/70"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Pending action</div>
                          <h3 className="mt-1 text-sm font-semibold text-slate-900">{pendingAction.title}</h3>
                        </div>
                        <Badge variant="outline" className="border-slate-300 bg-white text-slate-600">
                          {pendingAction.ready ? "Ready" : "Needs details"}
                        </Badge>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-slate-600">{pendingAction.summary}</p>
                      <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 px-3 py-3 text-xs leading-5 text-slate-100">{JSON.stringify(pendingAction.payload, null, 2)}</pre>
                      {!pendingAction.ready && pendingAction.missingFields.length > 0 && (
                        <div className="mt-3 text-sm text-amber-800">Missing: {pendingAction.missingFields.join(", ")}</div>
                      )}
                      <div className="mt-4 flex justify-end">
                        <Button
                          type="button"
                          onClick={() => executeMutation.mutate({ sessionId })}
                          disabled={!pendingAction.ready || executeMutation.isPending || !sessionId}
                          className="bg-[#2B5797] hover:bg-[#1f4679]"
                        >
                          {executeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          Confirm and execute
                        </Button>
                      </div>
                    </div>
                  )}

                  {executeMutation.data?.reply && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-4 text-sm leading-6 text-slate-600">
                      {executeMutation.data.reply}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white/90 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base text-slate-900">Try next</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {suggestions.length === 0 && (
                    <p className="text-sm text-slate-500">The assistant will suggest useful follow-ups after the first response.</p>
                  )}
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setPendingPrompt(suggestion)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-3 text-left text-sm text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                    >
                      <span>{suggestion}</span>
                      <Send className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  ))}
                </CardContent>
              </Card>
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}

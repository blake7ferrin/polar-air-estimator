import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft,
  Send,
  Loader2,
  Sparkles,
  User,
  FileText,
  Trash2,
  ExternalLink,
  Search,
  Calculator,
  Users,
  BookOpen,
} from "lucide-react";
import { Streamdown } from "streamdown";
import { toast } from "sonner";
import { LOGO_WHITE } from "../../../shared/logos";
import { nanoid } from "nanoid";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const SUGGESTED_PROMPTS = [
  {
    icon: <Search className="h-4 w-4" />,
    label: "Find an estimate",
    prompt: "Find all estimates for customer name containing 'Smith'",
  },
  {
    icon: <Calculator className="h-4 w-4" />,
    label: "Price a system",
    prompt: "What's the customer price for a 3-ton Heat Pump Split, mid tier, with a tight attic surcharge?",
  },
  {
    icon: <BookOpen className="h-4 w-4" />,
    label: "Search pricebook",
    prompt: "Show me all capacitor options in the repair pricebook",
  },
  {
    icon: <Users className="h-4 w-4" />,
    label: "Look up customer",
    prompt: "Search Housecall Pro for customer Johnson",
  },
  {
    icon: <FileText className="h-4 w-4" />,
    label: "Custom PDF",
    prompt: "I need a custom estimate for a ductwork remodel — all flex, 8 runs with register boxes, for John Smith at 123 Main St, Phoenix AZ. What's a good price and can you build me something professional?",
  },
  {
    icon: <Sparkles className="h-4 w-4" />,
    label: "Pricing help",
    prompt: "How does the pricing formula work? Walk me through a 3-ton gas split install calculation.",
  },
];

// Persist session ID in localStorage
function getSessionId(): string {
  const key = "polar-air-chat-session";
  let id = localStorage.getItem(key);
  if (!id) {
    id = nanoid(16);
    localStorage.setItem(key, id);
  }
  return id;
}

export default function AIChat() {
  const [, navigate] = useLocation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId] = useState(getSessionId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Load history on mount
  const { data: history } = trpc.chat.getHistory.useQuery(
    { sessionId },
    { refetchOnWindowFocus: false }
  );

  useEffect(() => {
    if (history && history.length > 0 && messages.length === 0) {
      setMessages(
        history
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))
      );
    }
  }, [history]);

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    const viewport = scrollRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]"
    ) as HTMLDivElement;
    if (viewport) {
      requestAnimationFrame(() => {
        viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Chat mutation
  const chatMutation = trpc.chat.send.useMutation({
    onSuccess: (result) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.reply },
      ]);
      if (result.pdfUrl) {
        setPdfUrl(result.pdfUrl);
      }
      scrollToBottom();
    },
    onError: (err) => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Sorry, I ran into an error: ${err.message}. Try again?`,
        },
      ]);
    },
  });

  const clearMutation = trpc.chat.clearHistory.useMutation({
    onSuccess: () => {
      setMessages([]);
      setPdfUrl(null);
      toast.success("Chat history cleared");
    },
  });

  const handleSend = (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || chatMutation.isPending) return;

    const newMessages = [...messages, { role: "user" as const, content: trimmed }];
    setMessages(newMessages);
    setInput("");
    setPdfUrl(null);

    // Build history for context (last 20 messages to stay within token limits)
    const historyForApi = newMessages.slice(-20, -1).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    chatMutation.mutate({
      sessionId,
      message: trimmed,
      history: historyForApi,
    });

    scrollToBottom();
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-[#2B5797] text-white px-4 py-3 flex items-center gap-3 shrink-0 shadow-md">
        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/20 h-9 w-9"
          onClick={() => navigate("/")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <img src={LOGO_WHITE} alt="Polar Air" className="h-7" />
        <div className="flex-1">
          <h1 className="text-base font-semibold leading-tight">AI Assistant</h1>
          <p className="text-xs text-blue-200 leading-tight">
            Pricebook, estimates, pricing, custom PDFs
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/20 h-9 w-9"
          onClick={() => clearMutation.mutate({ sessionId })}
          title="Clear chat history"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-hidden" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="flex flex-col h-full">
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
              <div className="w-16 h-16 rounded-full bg-[#2B5797]/10 flex items-center justify-center mb-4">
                <Sparkles className="h-8 w-8 text-[#2B5797]" />
              </div>
              <h2 className="text-lg font-semibold text-slate-800 mb-1">
                Polar Air AI Assistant
              </h2>
              <p className="text-sm text-slate-500 text-center max-w-sm mb-6">
                Ask me anything about pricing, pricebook items, estimates, customers, or have me build a custom PDF.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg px-2">
                {SUGGESTED_PROMPTS.map((sp, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(sp.prompt)}
                    disabled={chatMutation.isPending}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-white text-left hover:border-[#4472C4] hover:bg-blue-50/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
                  >
                    <div className="shrink-0 w-8 h-8 rounded-lg bg-[#E8EFF7] flex items-center justify-center text-[#2B5797] group-hover:bg-[#2B5797] group-hover:text-white transition-colors">
                      {sp.icon}
                    </div>
                    <span className="text-sm font-medium text-slate-700 line-clamp-1">
                      {sp.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-4 p-4 pb-2">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2.5 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="shrink-0 w-8 h-8 rounded-full bg-[#2B5797]/10 flex items-center justify-center mt-1">
                      <Sparkles className="h-4 w-4 text-[#2B5797]" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                      msg.role === "user"
                        ? "bg-[#2B5797] text-white rounded-br-md"
                        : "bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-sm"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none prose-headings:text-[#2B5797] prose-a:text-[#4472C4] prose-strong:text-slate-800">
                        <Streamdown>{msg.content}</Streamdown>
                      </div>
                    ) : (
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>
                  {msg.role === "user" && (
                    <div className="shrink-0 w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center mt-1">
                      <User className="h-4 w-4 text-slate-600" />
                    </div>
                  )}
                </div>
              ))}

              {/* Loading indicator */}
              {chatMutation.isPending && (
                <div className="flex gap-2.5 justify-start">
                  <div className="shrink-0 w-8 h-8 rounded-full bg-[#2B5797]/10 flex items-center justify-center mt-1">
                    <Sparkles className="h-4 w-4 text-[#2B5797]" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  </div>
                </div>
              )}

              {/* PDF link banner */}
              {pdfUrl && (
                <div className="mx-2 p-3 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3">
                  <div className="shrink-0 w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-green-700" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-green-800">PDF Generated</p>
                    <p className="text-xs text-green-600 truncate">Document ready to view</p>
                  </div>
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0"
                  >
                    <Button size="sm" variant="outline" className="border-green-300 text-green-700 hover:bg-green-100">
                      <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                      Open
                    </Button>
                  </a>
                </div>
              )}
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Input Area */}
      <div className="shrink-0 border-t bg-white p-3 safe-area-inset-bottom">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex gap-2 items-end max-w-3xl mx-auto"
        >
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about pricing, pricebook, estimates, or request a custom PDF..."
            className="flex-1 max-h-32 resize-none min-h-[42px] rounded-xl border-slate-300 focus:border-[#4472C4] text-sm"
            rows={1}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || chatMutation.isPending}
            className="shrink-0 h-[42px] w-[42px] rounded-xl bg-[#2B5797] hover:bg-[#1e3f6e]"
          >
            {chatMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Send,
  Loader2,
  Sparkles,
  User,
  FileText,
  Trash2,
  ExternalLink,
  Camera,
  Image as ImageIcon,
  Mic,
  MicOff,
  X,
  Wrench,
  ClipboardCheck,
  Wind,
  RefreshCw,
  Plus,
  Paperclip,
} from "lucide-react";
import { Streamdown } from "streamdown";
import { toast } from "sonner";
import { nanoid } from "nanoid";
import { useVoiceInput } from "@/hooks/useVoiceInput";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
};

type PendingImage = {
  id: string;
  dataUri: string;
  file: File;
};

const JOB_TYPE_PROMPTS = [
  {
    icon: <Wrench className="h-5 w-5" />,
    label: "Repair",
    color: "bg-orange-500",
    prompt: "I need to build a repair estimate for a customer.",
  },
  {
    icon: <ClipboardCheck className="h-5 w-5" />,
    label: "Inspection",
    color: "bg-violet-500",
    prompt: "I need to do an inspection report for a customer.",
  },
  {
    icon: <Wind className="h-5 w-5" />,
    label: "Duct Cleaning",
    color: "bg-teal-500",
    prompt: "I need to build a duct cleaning estimate for a customer.",
  },
  {
    icon: <RefreshCw className="h-5 w-5" />,
    label: "Replacement",
    color: "bg-blue-600",
    prompt: "I need to build a system replacement estimate for a customer.",
  },
];

function getSessionId(): string {
  const key = "polar-air-chat-session";
  let id = localStorage.getItem(key);
  if (!id) {
    id = nanoid(16);
    localStorage.setItem(key, id);
  }
  return id;
}

function newSession(): string {
  const key = "polar-air-chat-session";
  const id = nanoid(16);
  localStorage.setItem(key, id);
  return id;
}

function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function NewJob() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState(getSessionId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Voice input
  const voiceInput = useVoiceInput({
    onTranscript: (text) => setInput(text),
    autoSendDelay: 0,
  });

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
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }))
      );
    }
  }, [history]);

  // Auto-scroll
  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Auto-resize textarea
  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, []);

  useEffect(() => {
    autoResize();
  }, [input, autoResize]);

  // Image upload mutation
  const uploadMutation = trpc.chat.uploadImage.useMutation();

  // Chat mutation
  const chatMutation = trpc.chat.send.useMutation({
    onSuccess: (result) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.reply },
      ]);
      if (result.pdfUrl) setPdfUrl(result.pdfUrl);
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
      setPendingImages([]);
      toast.success("Chat cleared");
    },
  });

  const handleNewJob = () => {
    clearMutation.mutate({ sessionId });
    const newId = newSession();
    setSessionId(newId);
    setMessages([]);
    setPdfUrl(null);
    setPendingImages([]);
  };

  const handleFileSelect = useCallback(
    async (files: FileList | null) => {
      if (!files) return;
      const newImages: PendingImage[] = [];
      for (let i = 0; i < Math.min(files.length, 5); i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} is too large (max 10MB)`);
          continue;
        }
        const dataUri = await readFileAsDataUri(file);
        newImages.push({ id: nanoid(8), dataUri, file });
      }
      setPendingImages((prev) => {
        const combined = [...prev, ...newImages];
        if (combined.length > 5) {
          toast.error("Max 5 images per message");
          return combined.slice(0, 5);
        }
        return combined;
      });
    },
    []
  );

  const removePendingImage = useCallback((id: string) => {
    setPendingImages((prev) => prev.filter((img) => img.id !== id));
  }, []);

  const handleSend = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if ((!trimmed && pendingImages.length === 0) || chatMutation.isPending) return;

      if (voiceInput.state === "listening") voiceInput.stopListening();

      const messageText = trimmed || "What do you see in this image?";

      let imageUrls: string[] = [];
      if (pendingImages.length > 0) {
        setUploadingCount(pendingImages.length);
        try {
          const uploadPromises = pendingImages.map(async (img) => {
            const result = await uploadMutation.mutateAsync({
              imageData: img.dataUri,
              mimeType: img.file.type || "image/jpeg",
            });
            return result.url;
          });
          imageUrls = await Promise.all(uploadPromises);
        } catch (err: any) {
          toast.error(`Image upload failed: ${err.message}`);
          setUploadingCount(0);
          return;
        }
        setUploadingCount(0);
      }

      const newUserMsg: ChatMessage = {
        role: "user",
        content: messageText,
        imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      };
      const newMessages = [...messages, newUserMsg];
      setMessages(newMessages);
      setInput("");
      setPendingImages([]);
      setPdfUrl(null);

      const historyForApi = newMessages.slice(-20, -1).map((m) => ({
        role: m.role,
        content: m.content,
        imageUrls: m.imageUrls,
      }));

      chatMutation.mutate({
        sessionId,
        message: messageText,
        imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        history: historyForApi,
      });

      scrollToBottom();
      textareaRef.current?.focus();
    },
    [messages, pendingImages, chatMutation, uploadMutation, sessionId, scrollToBottom, voiceInput]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const isLoading = chatMutation.isPending || uploadingCount > 0;

  // ─── RENDER ──────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-[#f8f9fb]">
      {/* ─── Chat header ─── */}
      <div className="shrink-0 bg-white border-b border-slate-200/80 px-4 py-2 flex items-center gap-3 z-10">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-[13px] font-semibold text-slate-800 leading-tight">AI Job Assistant</h1>
          <p className="text-[10px] text-slate-400 leading-tight mt-0.5">Photos, voice, pricebook, estimates</p>
        </div>
        {messages.length > 0 && (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1 px-2.5 border-slate-200 text-slate-600 hover:text-[#2B5797] hover:border-[#2B5797]/30 rounded-lg font-medium"
              onClick={handleNewJob}
            >
              <Plus className="h-3 w-3" />
              New
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-slate-400 hover:text-red-500 rounded-lg"
              onClick={() => clearMutation.mutate({ sessionId })}
              title="Clear chat"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        )}
      </div>

      {/* ─── Messages area ─── */}
      <div className="flex-1 overflow-y-auto min-h-0" ref={scrollRef}>
        {messages.length === 0 ? (
          /* ─── Empty state ─── */
          <div className="flex flex-col items-center justify-center h-full px-5 py-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center mb-4 shadow-lg shadow-[#2B5797]/20">
              <Sparkles className="h-7 w-7 text-white" />
            </div>
            <h2 className="text-[17px] font-bold text-slate-800 mb-1 tracking-tight">What are we working on?</h2>
            <p className="text-[13px] text-slate-400 mb-5 text-center max-w-[260px] leading-relaxed">
              Pick a job type or just start talking. Drop photos anytime.
            </p>

            <div className="grid grid-cols-2 gap-2.5 w-full max-w-[320px] mb-5">
              {JOB_TYPE_PROMPTS.map((jt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(jt.prompt)}
                  disabled={isLoading}
                  className="flex flex-col items-center gap-2 py-4 px-3 rounded-xl border border-slate-200/80 bg-white hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-150 disabled:opacity-50 group active:scale-[0.97]"
                >
                  <div className={`w-10 h-10 rounded-xl ${jt.color} flex items-center justify-center text-white shadow-sm group-hover:shadow-md transition-shadow`}>
                    {jt.icon}
                  </div>
                  <span className="text-[13px] font-semibold text-slate-700">{jt.label}</span>
                </button>
              ))}
            </div>

            <p className="text-[11px] text-slate-400 text-center max-w-[280px] leading-relaxed">
              Or type anything — pricing, pricebook search, customer lookup, or drop a data plate photo.
            </p>
          </div>
        ) : (
          /* ─── Chat messages ─── */
          <div className="flex flex-col gap-3 px-3 sm:px-4 py-3 pb-2 max-w-3xl mx-auto">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {/* Assistant avatar */}
                {msg.role === "assistant" && (
                  <div className="shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center mt-0.5 shadow-sm">
                    <Sparkles className="h-3 w-3 text-white" />
                  </div>
                )}

                {/* Message bubble */}
                <div
                  className={`max-w-[82%] sm:max-w-[75%] ${
                    msg.role === "user"
                      ? "bg-[#2B5797] text-white rounded-2xl rounded-br-lg shadow-sm shadow-[#2B5797]/20"
                      : "bg-white text-slate-800 rounded-2xl rounded-bl-lg shadow-sm border border-slate-100"
                  }`}
                >
                  {/* Attached images */}
                  {msg.imageUrls && msg.imageUrls.length > 0 && (
                    <div className={`flex flex-wrap gap-1.5 p-2 ${msg.content ? "pb-0" : ""}`}>
                      {msg.imageUrls.map((url, imgIdx) => (
                        <a key={imgIdx} href={url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={url}
                            alt={`Attached ${imgIdx + 1}`}
                            className={`w-20 h-20 object-cover rounded-lg ${
                              msg.role === "user" ? "border border-white/20" : "border border-slate-200"
                            }`}
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Text content */}
                  <div className="px-3.5 py-2.5">
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none prose-headings:text-[#2B5797] prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-[#4472C4] prose-strong:text-slate-700 prose-p:text-[13px] prose-p:leading-relaxed prose-li:text-[13px] prose-li:leading-relaxed prose-code:text-[12px] prose-code:bg-slate-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded">
                        <Streamdown>{msg.content}</Streamdown>
                      </div>
                    ) : (
                      <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>
                </div>

                {/* User avatar */}
                {msg.role === "user" && (
                  <div className="shrink-0 w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center mt-0.5">
                    <User className="h-3 w-3 text-slate-500" />
                  </div>
                )}
              </div>
            ))}

            {/* Loading indicator */}
            {isLoading && (
              <div className="flex gap-2 justify-start">
                <div className="shrink-0 w-7 h-7 rounded-full bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center mt-0.5 shadow-sm">
                  <Sparkles className="h-3 w-3 text-white" />
                </div>
                <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-lg px-4 py-3 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    {uploadingCount > 0 ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2B5797]" />
                        <span className="text-[13px] text-slate-500">
                          Uploading {uploadingCount} image{uploadingCount > 1 ? "s" : ""}...
                        </span>
                      </>
                    ) : (
                      <>
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2B5797] animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2B5797] animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2B5797] animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                        <span className="text-[13px] text-slate-400">Thinking...</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* PDF link card */}
            {pdfUrl && (
              <div className="mx-1 p-3 bg-emerald-50 border border-emerald-200/80 rounded-xl flex items-center gap-3">
                <div className="shrink-0 w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <FileText className="h-4.5 w-4.5 text-emerald-700" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-emerald-800">PDF Ready</p>
                  <p className="text-[11px] text-emerald-600">Tap to view or download</p>
                </div>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline" className="h-8 text-[12px] border-emerald-300 text-emerald-700 hover:bg-emerald-100 rounded-lg gap-1.5">
                    <ExternalLink className="h-3.5 w-3.5" /> Open
                  </Button>
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─── Pending image strip ─── */}
      {pendingImages.length > 0 && (
        <div className="shrink-0 bg-white border-t border-slate-200/80 px-3 pt-2 pb-1.5">
          <div className="flex gap-2 overflow-x-auto max-w-3xl mx-auto scrollbar-none">
            {pendingImages.map((img) => (
              <div key={img.id} className="relative shrink-0 group">
                <img
                  src={img.dataUri}
                  alt="Pending"
                  className="w-14 h-14 object-cover rounded-lg border border-slate-200 shadow-sm"
                />
                <button
                  onClick={() => removePendingImage(img.id)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-slate-700 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-red-500 transition-colors"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Voice listening bar ─── */}
      {voiceInput.state === "listening" && (
        <div className="shrink-0 bg-red-50/80 border-t border-red-200/60 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2.5 max-w-3xl mx-auto">
            <div className="relative flex items-center justify-center">
              <div className="absolute w-5 h-5 bg-red-400 rounded-full animate-ping opacity-30" />
              <Mic className="h-3.5 w-3.5 text-red-600 relative z-10" />
            </div>
            <span className="text-[12px] text-red-700 font-semibold">Listening...</span>
            {voiceInput.interimText && (
              <span className="text-[12px] text-red-500/80 italic truncate flex-1">{voiceInput.interimText}</span>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-100 h-6 px-2 text-[11px] rounded-lg"
              onClick={voiceInput.stopListening}
            >
              Stop
            </Button>
          </div>
        </div>
      )}

      {/* ─── Input area ─── */}
      <div className="shrink-0 bg-white border-t border-slate-200/60 px-3 pt-2 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.25rem))] shadow-[0_-2px_12px_rgba(0,0,0,0.04)]">
        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => { handleFileSelect(e.target.files); e.target.value = ""; }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => { handleFileSelect(e.target.files); e.target.value = ""; }}
        />

        <div className="max-w-3xl mx-auto">
          <div className="flex items-end gap-1.5 bg-slate-50 rounded-2xl border border-slate-200 px-1.5 py-1.5 focus-within:border-[#4472C4]/50 focus-within:ring-2 focus-within:ring-[#2B5797]/10 transition-all">
            {/* Attachment buttons */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#2B5797] hover:bg-white transition-colors disabled:opacity-40"
                onClick={() => cameraInputRef.current?.click()}
                title="Take photo"
                disabled={isLoading}
              >
                <Camera className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-[#2B5797] hover:bg-white transition-colors disabled:opacity-40"
                onClick={() => fileInputRef.current?.click()}
                title="Attach photos"
                disabled={isLoading}
              >
                <ImageIcon className="h-[18px] w-[18px]" />
              </button>
            </div>

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={pendingImages.length > 0 ? "Describe these photos..." : "Ask anything..."}
              className="flex-1 bg-transparent border-0 outline-none resize-none text-[14px] text-slate-800 placeholder:text-slate-400 py-1.5 px-1 leading-relaxed max-h-[120px] min-h-[32px]"
              rows={1}
              style={{ height: "32px" }}
            />

            {/* Right-side buttons */}
            <div className="flex items-center shrink-0 gap-0.5">
              {voiceInput.isSupported && (
                <button
                  type="button"
                  className={`h-8 w-8 flex items-center justify-center rounded-xl transition-all ${
                    voiceInput.state === "listening"
                      ? "bg-red-100 text-red-500"
                      : "text-slate-400 hover:text-[#2B5797] hover:bg-white"
                  } disabled:opacity-40`}
                  onClick={voiceInput.toggleListening}
                  title={voiceInput.state === "listening" ? "Stop listening" : "Voice input"}
                  disabled={isLoading}
                >
                  {voiceInput.state === "listening" ? <MicOff className="h-[18px] w-[18px]" /> : <Mic className="h-[18px] w-[18px]" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSend(input)}
                disabled={(!input.trim() && pendingImages.length === 0) || isLoading}
                className="h-8 w-8 flex items-center justify-center rounded-xl bg-[#2B5797] text-white hover:bg-[#1e3f6e] disabled:opacity-30 disabled:hover:bg-[#2B5797] transition-colors shadow-sm"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

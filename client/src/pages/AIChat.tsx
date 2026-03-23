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
  Camera,
  Image as ImageIcon,
  Mic,
  MicOff,
  X,
} from "lucide-react";
import { Streamdown } from "streamdown";
import { toast } from "sonner";
import { LOGO_WHITE } from "../../../shared/logos";
import { nanoid } from "nanoid";
import { useVoiceInput } from "@/hooks/useVoiceInput";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
};

type PendingImage = {
  id: string;
  dataUri: string; // for preview
  file: File;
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
    prompt:
      "What's the customer price for a 3-ton Heat Pump Split, mid tier, with a tight attic surcharge?",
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
    prompt:
      "I need a custom estimate for a ductwork remodel — all flex, 8 runs with register boxes, for John Smith at 123 Main St, Phoenix AZ. What's a good price and can you build me something professional?",
  },
  {
    icon: <Sparkles className="h-4 w-4" />,
    label: "Pricing help",
    prompt:
      "How does the pricing formula work? Walk me through a 3-ton gas split install calculation.",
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

export default function AIChat() {
  const [, navigate] = useLocation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId] = useState(getSessionId);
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
    autoSendDelay: 0, // no auto-send, let user review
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

  // Image upload mutation
  const uploadMutation = trpc.chat.uploadImage.useMutation();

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
      setPendingImages([]);
      toast.success("Chat history cleared");
    },
  });

  // Handle file selection (from gallery or camera)
  const handleFileSelect = useCallback(
    async (files: FileList | null) => {
      if (!files) return;
      const newImages: PendingImage[] = [];
      for (let i = 0; i < Math.min(files.length, 5); i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;
        // Check size (max 10MB)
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
      if ((!trimmed && pendingImages.length === 0) || chatMutation.isPending)
        return;

      // Stop voice if active
      if (voiceInput.state === "listening") {
        voiceInput.stopListening();
      }

      const messageText = trimmed || "What do you see in this image?";

      // Upload images first if any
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

      // Build history for context (last 20 messages)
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
    [
      messages,
      pendingImages,
      chatMutation,
      uploadMutation,
      sessionId,
      scrollToBottom,
      voiceInput,
    ]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const isLoading = chatMutation.isPending || uploadingCount > 0;

  return (
    <div className="flex flex-col bg-slate-50" style={{ height: '100dvh' }}>
      {/* Header */}
      <header className="bg-[#2B5797] text-white px-4 py-2.5 flex items-center gap-3 shrink-0 shadow-md">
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
          <h1 className="text-base font-semibold leading-tight">
            AI Assistant
          </h1>
          <p className="text-xs text-blue-200 leading-tight">
            Pricebook, estimates, photos, voice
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
      <div className="flex-1 overflow-hidden min-h-0" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="flex flex-col h-full overflow-auto">
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-6">
              <div className="w-16 h-16 rounded-full bg-[#2B5797]/10 flex items-center justify-center mb-4">
                <Sparkles className="h-8 w-8 text-[#2B5797]" />
              </div>
              <h2 className="text-lg font-semibold text-slate-800 mb-1">
                Polar Air AI Assistant
              </h2>
              <p className="text-sm text-slate-500 text-center max-w-sm mb-6">
                Ask anything, snap a photo of a data plate, or use voice to talk
                hands-free.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg px-2">
                {SUGGESTED_PROMPTS.map((sp, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(sp.prompt)}
                    disabled={isLoading}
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
                    {/* Image thumbnails for user messages */}
                    {msg.imageUrls && msg.imageUrls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {msg.imageUrls.map((url, imgIdx) => (
                          <a
                            key={imgIdx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block"
                          >
                            <img
                              src={url}
                              alt={`Attached ${imgIdx + 1}`}
                              className="w-20 h-20 object-cover rounded-lg border border-white/30"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none prose-headings:text-[#2B5797] prose-a:text-[#4472C4] prose-strong:text-slate-800">
                        <Streamdown>{msg.content}</Streamdown>
                      </div>
                    ) : (
                      <p className="text-sm whitespace-pre-wrap">
                        {msg.content}
                      </p>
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
              {isLoading && (
                <div className="flex gap-2.5 justify-start">
                  <div className="shrink-0 w-8 h-8 rounded-full bg-[#2B5797]/10 flex items-center justify-center mt-1">
                    <Sparkles className="h-4 w-4 text-[#2B5797]" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {uploadingCount > 0
                          ? `Uploading ${uploadingCount} image${uploadingCount > 1 ? "s" : ""}...`
                          : "Thinking..."}
                      </span>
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
                    <p className="text-sm font-medium text-green-800">
                      PDF Generated
                    </p>
                    <p className="text-xs text-green-600 truncate">
                      Document ready to view
                    </p>
                  </div>
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0"
                  >
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-green-300 text-green-700 hover:bg-green-100"
                    >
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

      {/* Pending image previews */}
      {pendingImages.length > 0 && (
        <div className="shrink-0 border-t bg-white px-3 pt-2 pb-1">
          <div className="flex gap-2 overflow-x-auto max-w-3xl mx-auto">
            {pendingImages.map((img) => (
              <div key={img.id} className="relative shrink-0">
                <img
                  src={img.dataUri}
                  alt="Pending"
                  className="w-16 h-16 object-cover rounded-lg border border-slate-200"
                />
                <button
                  onClick={() => removePendingImage(img.id)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-red-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Voice listening indicator */}
      {voiceInput.state === "listening" && (
        <div className="shrink-0 bg-red-50 border-t border-red-200 px-3 py-2">
          <div className="flex items-center gap-2 max-w-3xl mx-auto">
            <div className="relative flex items-center justify-center">
              <div className="absolute w-6 h-6 bg-red-400 rounded-full animate-ping opacity-40" />
              <Mic className="h-4 w-4 text-red-600 relative z-10" />
            </div>
            <span className="text-sm text-red-700 font-medium">
              Listening...
            </span>
            {voiceInput.interimText && (
              <span className="text-sm text-red-500 italic truncate flex-1">
                {voiceInput.interimText}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-100 h-7 px-2"
              onClick={voiceInput.stopListening}
            >
              Stop
            </Button>
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className="shrink-0 border-t bg-white p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFileSelect(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFileSelect(e.target.files);
            e.target.value = "";
          }}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex gap-1 items-end max-w-3xl mx-auto"
        >
          {/* Camera button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 h-[38px] w-[38px] rounded-xl text-slate-500 hover:text-[#2B5797] hover:bg-blue-50"
            onClick={() => cameraInputRef.current?.click()}
            title="Take photo"
            disabled={isLoading}
          >
            <Camera className="h-4.5 w-4.5" />
          </Button>

          {/* Gallery button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 h-[38px] w-[38px] rounded-xl text-slate-500 hover:text-[#2B5797] hover:bg-blue-50"
            onClick={() => fileInputRef.current?.click()}
            title="Attach photos"
            disabled={isLoading}
          >
            <ImageIcon className="h-4.5 w-4.5" />
          </Button>

          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              pendingImages.length > 0
                ? "Describe these photos..."
                : "Ask anything..."
            }
            className="flex-1 max-h-24 resize-none min-h-[38px] rounded-xl border-slate-300 focus:border-[#4472C4] text-sm py-2"
            rows={1}
          />

          {/* Voice button */}
          {voiceInput.isSupported && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`shrink-0 h-[38px] w-[38px] rounded-xl transition-all ${
                voiceInput.state === "listening"
                  ? "bg-red-100 text-red-600 hover:bg-red-200"
                  : "text-slate-500 hover:text-[#2B5797] hover:bg-blue-50"
              }`}
              onClick={voiceInput.toggleListening}
              title={
                voiceInput.state === "listening"
                  ? "Stop listening"
                  : "Voice input"
              }
              disabled={isLoading}
            >
              {voiceInput.state === "listening" ? (
                <MicOff className="h-5 w-5" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </Button>
          )}

          {/* Send button */}
          <Button
            type="submit"
            size="icon"
            disabled={
              (!input.trim() && pendingImages.length === 0) || isLoading
            }
            className="shrink-0 h-[38px] w-[38px] rounded-xl bg-[#2B5797] hover:bg-[#1e3f6e]"
          >
            {isLoading ? (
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

// Helper to read a File as a data URI
function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

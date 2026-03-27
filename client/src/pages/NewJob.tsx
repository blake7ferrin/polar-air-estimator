import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Send,
  Loader2,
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
  History,
  File,
  FileSpreadsheet,
} from "lucide-react";
import { Streamdown } from "streamdown";
import { toast } from "sonner";
import { nanoid } from "nanoid";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { useConversations } from "@/hooks/useConversations";
import ConversationSidebar from "@/components/ConversationSidebar";
import { LARRY_AVATAR, LARRY_ESTIMATE, LARRY_THINKING, LARRY_THUMBSUP } from "../../../shared/larry";
import type { StoredMessage, FileAttachment } from "@/lib/conversationDB";

/* ─── Types ─── */
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
  fileAttachments?: FileAttachment[];
};

type PendingFile = {
  id: string;
  file: File;
  dataUri: string;
  isImage: boolean;
};

/* ─── Constants ─── */
const ACCEPTED_TYPES = "image/*,.pdf,.xlsx,.xls,.csv,.heic,.heif";
const MAX_FILES_PER_MESSAGE = 10;
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const MAX_IMAGE_DIMENSION = 1920; // px — resize large photos before upload
const JPEG_QUALITY = 0.85;

const SUGGESTION_CHIPS = [
  { icon: <Wrench className="h-3.5 w-3.5" />, label: "Repair Estimate", prompt: "I need to build a repair estimate for a customer.", navigate: null },
  { icon: <Wind className="h-3.5 w-3.5" />, label: "Duct Cleaning", prompt: null, navigate: "/duct-estimate" },
  { icon: <ClipboardCheck className="h-3.5 w-3.5" />, label: "Inspection Report", prompt: "I need to do an inspection report for a customer.", navigate: null },
  { icon: <RefreshCw className="h-3.5 w-3.5" />, label: "Replacement Quote", prompt: "I need to build a system replacement quote for a customer.", navigate: null },
  { icon: <FileText className="h-3.5 w-3.5" />, label: "Pricebook Search", prompt: "Search the pricebook for me.", navigate: null },
  { icon: <User className="h-3.5 w-3.5" />, label: "Customer Lookup", prompt: "Look up a customer for me.", navigate: null },
];

/* ─── Helpers ─── */
function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name);
}

/**
 * Compress an image file to JPEG using the Canvas API.
 * - Resizes to MAX_IMAGE_DIMENSION on the longest side
 * - Converts HEIC/HEIF → JPEG (iOS Safari can decode HEIC in <img> elements)
 * - Reduces 3-5MB HEIC photos to ~200-400KB JPEG
 * Returns a JPEG data URI.
 */
function compressImageToJpeg(dataUri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      // Downscale if needed
      if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        if (width >= height) {
          height = Math.round((height * MAX_IMAGE_DIMENSION) / width);
          width = MAX_IMAGE_DIMENSION;
        } else {
          width = Math.round((width * MAX_IMAGE_DIMENSION) / height);
          height = MAX_IMAGE_DIMENSION;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(dataUri); return; } // fallback: use original
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
      resolve(compressed);
    };
    img.onerror = () => resolve(dataUri); // fallback: use original on error
    img.src = dataUri;
  });
}

function getFileIcon(file: File | FileAttachment) {
  const name = "name" in file ? file.name : "";
  const type = "type" in file ? file.type : "";
  if (/\.(xlsx?|csv)$/i.test(name) || type.includes("spreadsheet") || type.includes("csv")) {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-600" />;
  }
  if (/\.pdf$/i.test(name) || type === "application/pdf") {
    return <FileText className="h-5 w-5 text-red-500" />;
  }
  return <File className="h-5 w-5 text-slate-500" />;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ─── Component ─── */
export default function NewJob() {
  const [, navigate] = useLocation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState(() => nanoid(16));
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);

  // Conversation management
  const convos = useConversations();

  // Voice input
  const voiceInput = useVoiceInput({
    onTranscript: (text) => setInput(text),
    autoSendDelay: 0,
  });

  // Load history from server for the current session
  const { data: history } = trpc.chat.getHistory.useQuery(
    { sessionId },
    { refetchOnWindowFocus: false, enabled: !!sessionId }
  );

  // When switching conversations, load messages from IndexedDB
  useEffect(() => {
    if (convos.activeId) {
      convos.getMessages(convos.activeId).then((stored) => {
        if (stored.length > 0) {
          setMessages(stored.map((m) => ({
            role: m.role,
            content: m.content,
            imageUrls: m.imageUrls,
            fileAttachments: m.fileAttachments,
          })));
          // Use the conversation ID as session ID for server-side history
          setSessionId(convos.activeId!);
        }
      });
    }
  }, [convos.activeId]);

  // On mount, start with a fresh conversation
  useEffect(() => {
    if (convos.loaded && !convos.activeId) {
      const id = convos.createNew();
      setSessionId(id);
    }
  }, [convos.loaded]);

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

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Auto-resize textarea
  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, []);

  useEffect(() => { autoResize(); }, [input, autoResize]);

  // Save messages to IndexedDB whenever they change
  useEffect(() => {
    if (convos.activeId && messages.length > 0) {
      const stored: StoredMessage[] = messages.map((m) => ({
        role: m.role,
        content: m.content,
        imageUrls: m.imageUrls,
        fileAttachments: m.fileAttachments,
        timestamp: Date.now(),
      }));
      convos.saveMessages(convos.activeId, stored);
    }
  }, [messages]);

  // Mutations
  const uploadImageMutation = trpc.chat.uploadImage.useMutation();
  const uploadFileMutation = trpc.chat.uploadFile.useMutation();

  const chatMutation = trpc.chat.send.useMutation({
    onSuccess: (result) => {
      setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
      if (result.pdfUrl) setPdfUrl(result.pdfUrl);
      scrollToBottom();
    },
    onError: (err) => {
      setMessages((prev) => [...prev, { role: "assistant", content: `Sorry, I ran into an error: ${err.message}. Try again?` }]);
    },
  });

  const clearMutation = trpc.chat.clearHistory.useMutation();

  /* ─── File handling ─── */
  const handleFileSelect = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    // Convert FileList to array immediately — FileList is live and may change
    const fileArray = Array.from(files);

    // Filter oversized files first, show errors
    const validFiles = fileArray.filter((file) => {
      if (file.size > MAX_FILE_SIZE) {
        toast.error(`${file.name} is too large (max 20MB)`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    // Read ALL files in parallel — avoids slow sequential await on mobile
    const readResults = await Promise.allSettled(
      validFiles.map(async (file) => {
        const rawDataUri = await readFileAsDataUri(file);
        // Compress images to JPEG — converts HEIC→JPEG and reduces file size
        // from ~4MB to ~300KB, preventing iOS Safari from choking on large uploads
        let dataUri = rawDataUri;
        if (isImageFile(file)) {
          try {
            dataUri = await compressImageToJpeg(rawDataUri);
          } catch {
            // Compression failed — use original (upload may still work)
            dataUri = rawDataUri;
          }
        }
        return {
          id: nanoid(8),
          file,
          dataUri,
          isImage: isImageFile(file),
        } as PendingFile;
      })
    );

    const newFiles: PendingFile[] = [];
    for (const result of readResults) {
      if (result.status === "fulfilled") {
        newFiles.push(result.value);
      } else {
        toast.error(`Failed to read a file — try again`);
      }
    }

    if (newFiles.length === 0) return;

    // Use functional updater to avoid stale closure — critical for iOS Safari
    // where onChange may fire multiple times for multi-select
    setPendingFiles((prev) => {
      if (prev.length >= MAX_FILES_PER_MESSAGE) {
        toast.error(`Max ${MAX_FILES_PER_MESSAGE} files per message`);
        return prev;
      }
      const slots = MAX_FILES_PER_MESSAGE - prev.length;
      if (newFiles.length > slots) {
        toast.error(`Max ${MAX_FILES_PER_MESSAGE} files per message — only ${slots} added`);
      }
      return [...prev, ...newFiles.slice(0, slots)];
    });
  }, []); // No deps — uses functional updater, no stale closure risk

  const removePendingFile = useCallback((id: string) => {
    setPendingFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  /* ─── Drag and drop ─── */
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    if (e.dataTransfer.types.includes("Files")) {
      setIsDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files);
    }
  }, [handleFileSelect]);

  /* ─── New chat ─── */
  const handleNewChat = useCallback(() => {
    const id = convos.createNew();
    setSessionId(id);
    setMessages([]);
    setPdfUrl(null);
    setPendingFiles([]);
    setInput("");
    setSidebarOpen(false);
    clearMutation.mutate({ sessionId });
  }, [convos, clearMutation, sessionId]);

  /* ─── Switch conversation ─── */
  const handleSelectConversation = useCallback(async (id: string) => {
    convos.switchTo(id);
    setSidebarOpen(false);
  }, [convos]);

  /* ─── Send message ─── */
  const handleSend = useCallback(async (content: string) => {
    const trimmed = content.trim();
    if ((!trimmed && pendingFiles.length === 0) || chatMutation.isPending) return;
    if (voiceInput.state === "listening") voiceInput.stopListening();

    const messageText = trimmed || (pendingFiles.some((f) => f.isImage) ? "What do you see in these files?" : "I've attached some files.");

    let imageUrls: string[] = [];
    let fileAttachments: FileAttachment[] = [];

    if (pendingFiles.length > 0) {
      const total = pendingFiles.length;
      setUploadingCount(total);
      setUploadProgress({ done: 0, total });

      // Upload sequentially — avoids batching all photos into one giant POST
      // request (httpBatchLink would combine them, creating a 30MB+ body that
      // causes iOS Safari's fetch() to fail with "did not match expected pattern")
      let failedCount = 0;
      for (let i = 0; i < pendingFiles.length; i++) {
        const pf = pendingFiles[i];
        try {
          if (pf.isImage) {
            // Always send as image/jpeg — compressImageToJpeg already converted
            // HEIC/HEIF to JPEG during the read phase
            const result = await uploadImageMutation.mutateAsync({
              imageData: pf.dataUri,
              mimeType: "image/jpeg",
            });
            imageUrls.push(result.url);
          } else {
            const result = await uploadFileMutation.mutateAsync({
              fileData: pf.dataUri,
              mimeType: pf.file.type || "application/octet-stream",
              fileName: pf.file.name,
            });
            fileAttachments.push({
              name: pf.file.name,
              type: pf.file.type,
              size: pf.file.size,
              url: result.url,
              isImage: false,
            });
          }
        } catch (err: any) {
          failedCount++;
          const label = pf.file.name || `Photo ${i + 1}`;
          toast.error(`${label}: upload failed — skipped`);
        }
        setUploadProgress({ done: i + 1, total });
      }

      setUploadingCount(0);
      setUploadProgress(null);

      // If every file failed, bail out
      if (failedCount === total) {
        return;
      }
    }

    const newUserMsg: ChatMessage = {
      role: "user",
      content: messageText,
      imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      fileAttachments: fileAttachments.length > 0 ? fileAttachments : undefined,
    };
    const newMessages = [...messages, newUserMsg];
    setMessages(newMessages);
    setInput("");
    setPendingFiles([]);
    setPdfUrl(null);

    // Include file URLs in the message text for the AI
    let aiMessage = messageText;
    if (fileAttachments.length > 0) {
      const fileList = fileAttachments.map((f) => `[Attached file: ${f.name} (${f.type})]`).join("\n");
      aiMessage = `${messageText}\n\n${fileList}`;
    }

    const historyForApi = newMessages.slice(-20, -1).map((m) => ({
      role: m.role,
      content: m.content,
      imageUrls: m.imageUrls,
    }));

    chatMutation.mutate({
      sessionId,
      message: aiMessage,
      imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      history: historyForApi,
    });

    scrollToBottom();
    textareaRef.current?.focus();
  }, [messages, pendingFiles, chatMutation, uploadImageMutation, uploadFileMutation, sessionId, scrollToBottom, voiceInput]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  const isLoading = chatMutation.isPending || uploadingCount > 0;
  const pendingImageCount = pendingFiles.filter((f) => f.isImage).length;
  const pendingFileCount = pendingFiles.filter((f) => !f.isImage).length;

  /* ─── RENDER ─── */
  return (
    <div
      className="flex h-full"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Conversation sidebar */}
      <ConversationSidebar
        conversations={convos.conversations}
        activeId={convos.activeId}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelect={handleSelectConversation}
        onDelete={convos.deleteConversation}
        onRename={convos.renameConversation}
      />

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#f8f9fb] relative">
        {/* Drag overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-50 bg-[#2B5797]/10 border-2 border-dashed border-[#2B5797] rounded-xl m-2 flex items-center justify-center backdrop-blur-[1px]">
            <div className="text-center">
              <Paperclip className="h-8 w-8 text-[#2B5797] mx-auto mb-2" />
              <p className="text-[15px] font-semibold text-[#2B5797]">Drop files here</p>
              <p className="text-[12px] text-[#2B5797]/60 mt-1">Images, PDFs, Excel files</p>
            </div>
          </div>
        )}

        {/* Chat header */}
        <div className="shrink-0 bg-white border-b border-slate-200/80 px-3 py-2.5 z-10">
          {/* Top row: history button + title + new chat */}
          <div className="flex items-center gap-2">
            {/* Chat History button — prominent, labeled, mobile-friendly */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden flex items-center gap-1.5 h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-[#E8EFF7] hover:text-[#2B5797] text-slate-600 transition-colors active:scale-[0.97] shrink-0"
              title="Chat history"
            >
              <History className="h-3.5 w-3.5" />
              <span className="text-[12px] font-semibold leading-none">History</span>
              {convos.conversations.length > 0 && (
                <span className="text-[10px] font-bold bg-[#2B5797] text-white px-1.5 py-0.5 rounded-full leading-none">
                  {convos.conversations.length}
                </span>
              )}
            </button>

            {/* Larry avatar + title */}
            <img src={LARRY_AVATAR} alt="Larry" className="w-[28px] h-[28px] rounded-full object-cover shadow-sm shrink-0 ring-1 ring-slate-200" />
            <div className="flex-1 min-w-0">
              <h1 className="text-[13px] font-semibold text-slate-800 leading-tight">Larry</h1>
              <p className="text-[10px] text-slate-400 leading-tight">Your AI field assistant</p>
            </div>

            {/* New Chat button */}
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px] gap-1.5 px-3 border-slate-200 text-slate-600 hover:text-[#2B5797] hover:border-[#2B5797]/40 hover:bg-[#E8EFF7] rounded-xl font-semibold shrink-0"
              onClick={handleNewChat}
            >
              <Plus className="h-3.5 w-3.5" />
              New Chat
            </Button>
          </div>
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto min-h-0" ref={scrollRef}>
          {messages.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center h-full px-4 py-8">
              <img src={LARRY_ESTIMATE} alt="Larry" className="h-[220px] w-auto object-contain mb-4 drop-shadow-lg" />
              <h2 className="text-[17px] font-bold text-slate-800 mb-1 tracking-tight">What are we working on?</h2>
              <p className="text-[13px] text-slate-400 mb-3 text-center max-w-[260px] leading-relaxed">
                Type anything, drop photos, or pick a suggestion below.
              </p>

              {/* Mobile: previous chats hint */}
              {convos.conversations.filter(c => c.messages.length > 0).length > 0 && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden mt-4 flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-[#E8EFF7] hover:border-[#2B5797]/30 transition-all active:scale-[0.97] shadow-sm"
                >
                  <History className="h-4 w-4 text-[#2B5797]" />
                  <span className="text-[12px] font-semibold text-slate-700">
                    {convos.conversations.filter(c => c.messages.length > 0).length} previous chat{convos.conversations.filter(c => c.messages.length > 0).length !== 1 ? "s" : ""}
                  </span>
                  <span className="text-[11px] text-slate-400">— tap to view</span>
                </button>
              )}
            </div>
          ) : (
            /* Chat messages */
            <div className="flex flex-col gap-3 px-3 sm:px-4 py-3 pb-2 max-w-3xl mx-auto">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "assistant" && (
                    <img src={LARRY_AVATAR} alt="Larry" className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 shadow-sm ring-1 ring-slate-200" />
                  )}

                  <div className={`max-w-[82%] sm:max-w-[75%] ${
                    msg.role === "user"
                      ? "bg-[#2B5797] text-white rounded-2xl rounded-br-lg shadow-sm shadow-[#2B5797]/20"
                      : "bg-white text-slate-800 rounded-2xl rounded-bl-lg shadow-sm border border-slate-100"
                  }`}>
                    {/* Attached images */}
                    {msg.imageUrls && msg.imageUrls.length > 0 && (
                      <div className={`flex flex-wrap gap-1.5 p-2 ${msg.content || (msg.fileAttachments && msg.fileAttachments.length > 0) ? "pb-0" : ""}`}>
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

                    {/* Attached files (non-image) */}
                    {msg.fileAttachments && msg.fileAttachments.length > 0 && (
                      <div className={`flex flex-col gap-1 p-2 ${msg.content ? "pb-0" : ""}`}>
                        {msg.fileAttachments.map((fa, faIdx) => (
                          <a
                            key={faIdx}
                            href={fa.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors ${
                              msg.role === "user"
                                ? "bg-white/10 hover:bg-white/20"
                                : "bg-slate-50 hover:bg-slate-100 border border-slate-200/50"
                            }`}
                          >
                            {getFileIcon(fa)}
                            <div className="flex-1 min-w-0">
                              <p className={`text-[12px] font-medium truncate ${msg.role === "user" ? "text-white" : "text-slate-700"}`}>
                                {fa.name}
                              </p>
                              <p className={`text-[10px] ${msg.role === "user" ? "text-white/60" : "text-slate-400"}`}>
                                {formatFileSize(fa.size)}
                              </p>
                            </div>
                            <ExternalLink className={`h-3 w-3 shrink-0 ${msg.role === "user" ? "text-white/40" : "text-slate-400"}`} />
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Text content */}
                    {msg.content && (
                      <div className="px-3.5 py-2.5">
                        {msg.role === "assistant" ? (
                          <div className="prose prose-sm max-w-none prose-headings:text-[#2B5797] prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-[#4472C4] prose-strong:text-slate-700 prose-p:text-[13px] prose-p:leading-relaxed prose-li:text-[13px] prose-li:leading-relaxed prose-code:text-[12px] prose-code:bg-slate-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded">
                            <Streamdown>{msg.content}</Streamdown>
                          </div>
                        ) : (
                          <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        )}
                      </div>
                    )}
                  </div>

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
                  <img src={LARRY_THINKING} alt="Larry thinking" className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 shadow-sm ring-1 ring-slate-200" />
                  <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-lg px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      {uploadingCount > 0 ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2B5797]" />
                          <span className="text-[13px] text-slate-500">
                            {uploadProgress
                              ? `Uploading ${uploadProgress.done + 1} of ${uploadProgress.total}...`
                              : `Uploading ${uploadingCount} file${uploadingCount > 1 ? "s" : ""}...`}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2B5797] animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2B5797] animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2B5797] animate-bounce" style={{ animationDelay: "300ms" }} />
                          </div>
                          <span className="text-[13px] text-slate-400">Larry is thinking...</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* PDF link card */}
              {pdfUrl && (
                <div className="mx-1 p-3 bg-emerald-50 border border-emerald-200/80 rounded-xl flex items-center gap-3">
                  <img src={LARRY_THUMBSUP} alt="Larry approves" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-emerald-800">Larry says: All set!</p>
                    <p className="text-[11px] text-emerald-600">Your PDF is ready to view</p>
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

        {/* Pending files strip */}
        {pendingFiles.length > 0 && (
          <div className="shrink-0 bg-white border-t border-slate-200/80 px-3 pt-2 pb-1.5">
            <div className="flex gap-2 overflow-x-auto max-w-3xl mx-auto scrollbar-none pb-[max(0.25rem,env(safe-area-inset-bottom))]">
              {pendingFiles.map((pf) => (
                <div key={pf.id} className="relative shrink-0 group">
                  {pf.isImage ? (
                    <img
                      src={pf.dataUri}
                      alt="Pending"
                      className="w-14 h-14 object-cover rounded-lg border border-slate-200 shadow-sm"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg border border-slate-200 shadow-sm bg-slate-50 flex flex-col items-center justify-center gap-0.5 px-1">
                      {getFileIcon(pf.file)}
                      <span className="text-[8px] text-slate-500 truncate w-full text-center leading-tight">
                        {pf.file.name.length > 8 ? pf.file.name.slice(0, 6) + "..." : pf.file.name}
                      </span>
                    </div>
                  )}
                  <button
                    onClick={() => removePendingFile(pf.id)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-slate-700 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-red-500 transition-colors"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Voice listening bar */}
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

        {/* Suggestion chips — shown only on empty state */}
        {messages.length === 0 && (
          <div className="shrink-0 bg-white border-t border-slate-200/40 px-3 pt-2 pb-1">
            <div className="flex gap-2 overflow-x-auto scrollbar-none max-w-3xl mx-auto">
              {SUGGESTION_CHIPS.map((chip, idx) => (
                <button
                  key={idx}
                  disabled={isLoading}
                  onClick={() => {
                    if (chip.navigate) {
                      navigate(chip.navigate);
                    } else if (chip.prompt) {
                      handleSend(chip.prompt);
                    }
                  }}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#E8EFF7] hover:border-[#2B5797]/30 hover:text-[#2B5797] text-slate-600 transition-all active:scale-[0.97] disabled:opacity-50 text-[12px] font-medium whitespace-nowrap"
                >
                  {chip.icon}
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input area */}
        <div className="shrink-0 bg-white border-t border-slate-200/60 px-3 pt-2 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.25rem))] shadow-[0_-2px_12px_rgba(0,0,0,0.04)]">

          {/* Hidden file inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES}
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
                  title="Attach files"
                  disabled={isLoading}
                >
                  <Paperclip className="h-[18px] w-[18px]" />
                </button>
              </div>

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={pendingFiles.length > 0 ? "Describe these files..." : "Ask Larry anything..."}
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
                  disabled={(!input.trim() && pendingFiles.length === 0) || isLoading}
                  className="h-8 w-8 flex items-center justify-center rounded-xl bg-[#2B5797] text-white hover:bg-[#1e3f6e] disabled:opacity-30 disabled:hover:bg-[#2B5797] transition-colors shadow-sm"
                >
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState, useRef, useEffect } from "react";
import {
  Plus,
  MessageSquare,
  Trash2,
  Pencil,
  Check,
  X,
  ChevronLeft,
} from "lucide-react";
import type { Conversation } from "@/lib/conversationDB";

type Props = {
  conversations: Conversation[];
  activeId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
};

function formatRelativeDate(ts: number): string {
  const now = Date.now();
  const diff = now - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function groupConversations(convos: Conversation[]): { label: string; items: Conversation[] }[] {
  const now = Date.now();
  const today: Conversation[] = [];
  const yesterday: Conversation[] = [];
  const thisWeek: Conversation[] = [];
  const older: Conversation[] = [];

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - 7);

  for (const c of convos) {
    if (c.updatedAt >= startOfToday.getTime()) today.push(c);
    else if (c.updatedAt >= startOfYesterday.getTime()) yesterday.push(c);
    else if (c.updatedAt >= startOfWeek.getTime()) thisWeek.push(c);
    else older.push(c);
  }

  const groups: { label: string; items: Conversation[] }[] = [];
  if (today.length) groups.push({ label: "Today", items: today });
  if (yesterday.length) groups.push({ label: "Yesterday", items: yesterday });
  if (thisWeek.length) groups.push({ label: "This Week", items: thisWeek });
  if (older.length) groups.push({ label: "Older", items: older });
  return groups;
}

export default function ConversationSidebar({
  conversations,
  activeId,
  isOpen,
  onClose,
  onNewChat,
  onSelect,
  onDelete,
  onRename,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const startEditing = (convo: Conversation) => {
    setEditingId(convo.id);
    setEditTitle(convo.title);
  };

  const confirmEdit = () => {
    if (editingId && editTitle.trim()) {
      onRename(editingId, editTitle.trim());
    }
    setEditingId(null);
    setEditTitle("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
  };

  const groups = groupConversations(conversations);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-[60] lg:hidden backdrop-blur-[2px]"
          onClick={onClose}
        />
      )}

      {/* Sidebar panel */}
      <div
        className={`
          fixed inset-y-0 left-0 z-[70] w-[280px] bg-[#0f2440] flex flex-col
          transform transition-transform duration-200 ease-out shadow-2xl
          lg:relative lg:translate-x-0 lg:shadow-none lg:z-auto
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Header */}
        <div className="shrink-0 px-3 pt-3 pb-2.5 border-b border-white/8">
          {/* Title row */}
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-white/50" />
              <span className="text-[13px] font-semibold text-white/80 tracking-tight">Chat History</span>
              {conversations.length > 0 && (
                <span className="text-[10px] font-bold bg-[#2B5797]/70 text-blue-200 px-1.5 py-0.5 rounded-full leading-none">
                  {conversations.length}
                </span>
              )}
            </div>
            {/* Close button — mobile only */}
            <button
              onClick={onClose}
              className="lg:hidden h-7 w-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
          {/* New Chat button */}
          <button
            onClick={onNewChat}
            className="w-full flex items-center justify-center gap-2 h-9 bg-[#2B5797] hover:bg-[#3468b0] text-white text-[13px] font-semibold rounded-xl transition-colors active:scale-[0.97]"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto py-2 px-2 space-y-3">
          {conversations.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-8 w-8 text-white/15 mx-auto mb-2" />
              <p className="text-[12px] text-white/30">No conversations yet</p>
              <p className="text-[11px] text-white/20 mt-1">Start a new chat to begin</p>
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.label}>
                <div className="px-2 py-1">
                  <span className="text-[10px] font-semibold text-white/25 uppercase tracking-wider">
                    {group.label}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {group.items.map((convo) => {
                    const isActive = convo.id === activeId;
                    const isEditing = convo.id === editingId;
                    const msgCount = convo.messages.length;
                    const lastMsg = convo.messages[convo.messages.length - 1];

                    return (
                      <div
                        key={convo.id}
                        className={`group relative rounded-xl transition-all duration-100 ${
                          isActive
                            ? "bg-white/12"
                            : "hover:bg-white/6"
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1 px-2 py-2">
                            <input
                              ref={editInputRef}
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") confirmEdit();
                                if (e.key === "Escape") cancelEdit();
                              }}
                              className="flex-1 bg-white/10 text-white text-[12px] px-2 py-1 rounded-lg border border-white/20 outline-none focus:border-[#4472C4]"
                            />
                            <button
                              onClick={confirmEdit}
                              className="h-6 w-6 flex items-center justify-center rounded-lg text-emerald-400 hover:bg-white/10"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              onClick={cancelEdit}
                              className="h-6 w-6 flex items-center justify-center rounded-lg text-white/40 hover:bg-white/10"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelect(convo.id)}
                            onKeyDown={(e) => e.key === 'Enter' && onSelect(convo.id)}
                            className="w-full text-left px-2.5 py-2 flex items-start gap-2 cursor-pointer"
                          >
                            <MessageSquare
                              className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                                isActive ? "text-white/70" : "text-white/25"
                              }`}
                            />
                            <div className="flex-1 min-w-0">
                              <p
                                className={`text-[12px] leading-tight truncate ${
                                  isActive ? "text-white font-semibold" : "text-white/60 font-medium"
                                }`}
                              >
                                {convo.title}
                              </p>
                              <p className="text-[10px] text-white/25 mt-0.5 truncate">
                                {msgCount} message{msgCount !== 1 ? "s" : ""} · {formatRelativeDate(convo.updatedAt)}
                              </p>
                            </div>

                            {/* Action buttons — visible on hover or active */}
                            <div
                              className={`shrink-0 flex items-center gap-0.5 ${
                                isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                              } transition-opacity`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startEditing(convo);
                                }}
                                className="h-6 w-6 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors"
                                title="Rename"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (confirm("Delete this conversation?")) {
                                    onDelete(convo.id);
                                  }
                                }}
                                className="h-6 w-6 flex items-center justify-center rounded-lg text-white/30 hover:text-red-400 hover:bg-white/10 transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-3 py-2.5 border-t border-white/6">
          <p className="text-[10px] text-white/20 text-center">
            {conversations.length} conversation{conversations.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>
    </>
  );
}

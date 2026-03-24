import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  FileText, Download, ExternalLink, Trash2,
  Search, Clock, User, X, Eye, Loader2, FolderOpen,
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const TYPE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  install: { label: "Install", color: "text-blue-700", bg: "bg-blue-100" },
  inspection: { label: "Inspection", color: "text-purple-700", bg: "bg-purple-100" },
  duct_cleaning: { label: "Duct Cleaning", color: "text-teal-700", bg: "bg-teal-100" },
  repair: { label: "Repair", color: "text-orange-700", bg: "bg-orange-100" },
};

function formatDate(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

export default function DocumentsPage() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: docs, isLoading, refetch } = trpc.documents.list.useQuery();
  const deleteMutation = trpc.documents.delete.useMutation({
    onSuccess: () => { refetch(); setDeleteId(null); toast.success("Document removed"); },
    onError: () => toast.error("Failed to remove document"),
  });

  const filtered = (docs || []).filter(doc => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (doc.customerName || "").toLowerCase().includes(q) ||
      (doc.label || "").toLowerCase().includes(q) ||
      (doc.estimateType || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 bg-white border-b px-4 py-3">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-lg bg-[#2B5797]/10 flex items-center justify-center">
            <FolderOpen className="h-4 w-4 text-[#2B5797]" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-800">Documents</h1>
            <p className="text-xs text-slate-400">{filtered.length} document{filtered.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer, label, type..."
            className="pl-9 h-9 text-sm"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2">
              <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
            </button>
          )}
        </div>
      </div>

      {/* Document list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-12 w-12 text-slate-300 mb-3" />
            <p className="text-sm text-slate-500 font-medium">
              {search ? "No documents match your search" : "No documents yet"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {search ? "Try a different search term" : "Documents will appear here as you create estimates"}
            </p>
          </div>
        ) : (
          filtered.map((doc) => {
            const typeConf = TYPE_CONFIG[doc.estimateType || ""] || { label: doc.estimateType || "Other", color: "text-slate-700", bg: "bg-slate-100" };
            return (
              <Card key={doc.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <div className={`shrink-0 w-10 h-10 rounded-lg ${typeConf.bg} flex items-center justify-center`}>
                      <FileText className={`h-5 w-5 ${typeConf.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-medium text-slate-800 truncate">{doc.label || "Untitled"}</span>
                        <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${typeConf.bg} ${typeConf.color}`}>
                          {typeConf.label}
                        </Badge>
                      </div>
                      {doc.customerName && (
                        <div className="flex items-center gap-1 text-xs text-slate-500 mb-0.5">
                          <User className="h-3 w-3" />
                          <span className="truncate">{doc.customerName}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        <span>{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {doc.pdfUrl && (
                        <>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-[#2B5797]"
                            onClick={() => setPreviewUrl(doc.pdfUrl)} title="Preview">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <a href={doc.pdfUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-[#2B5797]" title="Open">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </a>
                        </>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500"
                        onClick={() => setDeleteId(doc.id)} title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Preview dialog */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setPreviewUrl(null)}>
          <div className="bg-white rounded-xl w-full max-w-3xl h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-3 border-b">
              <span className="text-sm font-medium">Document Preview</span>
              <div className="flex gap-2">
                <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                    <ExternalLink className="h-3 w-3" /> Open
                  </Button>
                </a>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setPreviewUrl(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <iframe src={previewUrl} className="flex-1 w-full" title="Preview" />
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Document</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this document. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

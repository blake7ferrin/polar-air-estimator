import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft, FileText, Download, ExternalLink, Trash2,
  Search, Clock, User, X, Eye, Loader2
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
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

export default function Documents() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: docs, isLoading, refetch } = trpc.documents.list.useQuery();
  const deleteMutation = trpc.documents.delete.useMutation({
    onSuccess: () => {
      refetch();
      setDeleteId(null);
      toast.success("Document removed");
    },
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
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-[#2B5797] text-white px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <button onClick={() => navigate("/")} className="p-1 rounded-lg hover:bg-white/10">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="font-bold text-base">Documents</h1>
          <p className="text-xs text-blue-200">All generated PDFs</p>
        </div>
        {docs && (
          <Badge className="bg-white/20 text-white border-0 text-xs">
            {docs.length} {docs.length === 1 ? "doc" : "docs"}
          </Badge>
        )}
      </header>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-4 space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by customer, type, or label..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-white"
          />
          {search && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2"
              onClick={() => setSearch("")}
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Loading documents...
          </div>
        )}

        {/* Empty state */}
        {!isLoading && filtered.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="font-semibold text-sm text-muted-foreground">
                {search ? "No documents match your search" : "No documents yet"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {search ? "Try a different search term" : "Generate PDFs from any estimate to see them here"}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Document list */}
        {filtered.map(doc => {
          const typeConfig = TYPE_CONFIG[doc.estimateType] || { label: doc.estimateType, color: "text-gray-700", bg: "bg-gray-100" };
          return (
            <Card key={doc.id} className="overflow-hidden hover:shadow-md transition-shadow">
              <CardContent className="p-0">
                <div className="flex items-start gap-3 p-3">
                  <div className="p-2 rounded-lg bg-[#2B5797]/10 flex-shrink-0 mt-0.5">
                    <FileText className="h-5 w-5 text-[#2B5797]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${typeConfig.bg} ${typeConfig.color}`}>
                        {typeConfig.label}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-gray-800 mt-0.5 truncate">
                      {doc.label || "Document"}
                    </p>
                    {doc.customerName && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <User className="h-3 w-3" />
                        {doc.customerName}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Clock className="h-2.5 w-2.5" />
                      {formatDate(doc.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Action bar */}
                <div className="border-t flex divide-x">
                  <button
                    onClick={() => setPreviewUrl(doc.pdfUrl)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-[#2B5797] hover:bg-blue-50 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <a
                    href={doc.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-green-700 hover:bg-green-50 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open
                  </a>
                  <a
                    href={doc.pdfUrl}
                    download
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" /> Save
                  </a>
                  <button
                    onClick={() => setDeleteId(doc.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </main>

      {/* In-app preview modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/80" onClick={() => setPreviewUrl(null)}>
          <div className="flex items-center justify-between px-4 py-3 bg-[#2B5797] text-white" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="font-semibold text-sm">Document Preview</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={previewUrl}
                download
                className="flex items-center gap-1 text-xs bg-white/20 hover:bg-white/30 px-2.5 py-1.5 rounded-md transition-colors"
                onClick={e => e.stopPropagation()}
              >
                <Download className="h-3.5 w-3.5" /> Download
              </a>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs bg-white/20 hover:bg-white/30 px-2.5 py-1.5 rounded-md transition-colors"
                onClick={e => e.stopPropagation()}
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open
              </a>
              <button
                onClick={() => setPreviewUrl(null)}
                className="p-1.5 rounded-md hover:bg-white/20 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden" onClick={e => e.stopPropagation()}>
            <iframe src={previewUrl} className="w-full h-full border-0" title="Document Preview" />
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Document?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the document record from your history. The PDF file will remain accessible via its URL.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deleteId !== null && deleteMutation.mutate({ id: deleteId })}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

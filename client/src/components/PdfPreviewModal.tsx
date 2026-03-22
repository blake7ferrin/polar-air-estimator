import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  X, Download, ExternalLink, FileText, Loader2, Trash2,
  Clock, ChevronDown, ChevronUp, Eye
} from "lucide-react";

interface PdfPreviewModalProps {
  /** The shareId of the estimate */
  estimateId: string;
  /** Called when a new PDF is generated */
  onGenerate: () => Promise<{ url: string }>;
  /** Label for the generate button */
  generateLabel?: string;
  /** Whether generation is in progress */
  isGenerating?: boolean;
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

/** Inline PDF history + preview panel shown on estimate view pages */
export function PdfDocumentsSection({
  estimateId,
  onGenerate,
  generateLabel = "Generate PDF",
  isGenerating = false,
}: PdfPreviewModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  const { data: docs, refetch } = trpc.documents.listByEstimate.useQuery({ estimateId });
  const deleteMutation = trpc.documents.delete.useMutation({
    onSuccess: () => { refetch(); toast.success("Document removed"); },
    onError: () => toast.error("Failed to remove document"),
  });

  const handleGenerate = async () => {
    try {
      const { url } = await onGenerate();
      await refetch();
      setPreviewUrl(url);
      toast.success("PDF generated! Tap to view.", {
        action: { label: "View", onClick: () => setPreviewUrl(url) },
        duration: 6000,
      });
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  return (
    <div className="rounded-xl border border-[#2B5797]/20 bg-white overflow-hidden">
      {/* Section header */}
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-[#2B5797]/5 hover:bg-[#2B5797]/10 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#2B5797]" />
          <span className="font-semibold text-sm text-[#2B5797]">Documents</span>
          {docs && docs.length > 0 && (
            <Badge className="bg-[#2B5797] text-white text-[10px] px-1.5 py-0">{docs.length}</Badge>
          )}
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
      </button>

      {expanded && (
        <div className="p-4 space-y-3">
          {/* Generate button */}
          <Button
            className="w-full bg-[#2B5797] hover:bg-[#1e3f6e] text-white"
            onClick={handleGenerate}
            disabled={isGenerating}
          >
            {isGenerating
              ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Generating PDF...</>
              : <><FileText className="h-4 w-4 mr-2" /> {generateLabel}</>
            }
          </Button>

          {/* Document list */}
          {docs && docs.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium">Previously generated:</p>
              {docs.map(doc => (
                <div
                  key={doc.id}
                  className="flex items-center gap-2 p-2.5 rounded-lg border border-gray-100 bg-gray-50 hover:bg-blue-50 hover:border-[#4472C4]/30 transition-colors"
                >
                  <FileText className="h-4 w-4 text-[#2B5797] flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{doc.label || "Document"}</p>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {formatDate(doc.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => setPreviewUrl(doc.pdfUrl)}
                      className="p-1.5 rounded-md hover:bg-[#2B5797]/10 text-[#2B5797] transition-colors"
                      title="Preview"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={doc.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-md hover:bg-green-50 text-green-600 transition-colors"
                      title="Open in new tab"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={doc.pdfUrl}
                      download
                      className="p-1.5 rounded-md hover:bg-blue-50 text-blue-600 transition-colors"
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => deleteMutation.mutate({ id: doc.id })}
                      className="p-1.5 rounded-md hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                      title="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-center text-muted-foreground py-2">
              No documents yet. Generate a PDF to get started.
            </p>
          )}
        </div>
      )}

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
            <iframe
              src={previewUrl}
              className="w-full h-full border-0"
              title="Document Preview"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default PdfDocumentsSection;

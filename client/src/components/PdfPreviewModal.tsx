import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  X, Download, ExternalLink, FileText, Loader2, Trash2,
  Clock, ChevronDown, ChevronUp, Eye
} from "lucide-react";

interface PdfPreviewModalProps {
  estimateId: string;
  onGenerate: () => Promise<{ url: string }>;
  generateLabel?: string;
  isGenerating?: boolean;
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

/** Detect if the device is mobile/tablet */
function isMobileDevice() {
  return /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/** PDF Preview Overlay — full-screen, solid background, proper z-index */
function PdfPreviewOverlay({ url, onClose }: { url: string; onClose: () => void }) {
  const mobile = isMobileDevice();

  // Prevent body scroll while modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = "polar-air-estimate.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Fallback: open in new tab
      window.open(url, "_blank");
    }
  };

  return (
    // Portal-like overlay: fixed, full viewport, highest z-index, solid background
    <div
      style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", flexDirection: "column", background: "#111827" }}
      onClick={onClose}
    >
      {/* Header bar */}
      <div
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#1e3a5f", flexShrink: 0 }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <FileText style={{ width: 16, height: 16, color: "white" }} />
          <span style={{ color: "white", fontWeight: 600, fontSize: 14 }}>Document Preview</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <a
            href={url}
            onClick={handleDownload}
            style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "white", background: "rgba(255,255,255,0.15)", padding: "6px 10px", borderRadius: 6, textDecoration: "none" }}
          >
            <Download style={{ width: 14, height: 14 }} /> Download
          </a>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "white", background: "rgba(255,255,255,0.15)", padding: "6px 10px", borderRadius: 6, textDecoration: "none" }}
            onClick={e => e.stopPropagation()}
          >
            <ExternalLink style={{ width: 14, height: 14 }} /> Open
          </a>
          <button
            onClick={onClose}
            style={{ padding: 6, borderRadius: 6, background: "rgba(255,255,255,0.15)", border: "none", cursor: "pointer", display: "flex", alignItems: "center" }}
          >
            <X style={{ width: 16, height: 16, color: "white" }} />
          </button>
        </div>
      </div>

      {/* Content area */}
      <div
        style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}
        onClick={e => e.stopPropagation()}
      >
        {mobile ? (
          // Mobile: no iframe (unreliable) — show action buttons instead
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, padding: 32, background: "#1a2332" }}>
            <div style={{ width: 80, height: 80, borderRadius: "50%", background: "rgba(43,87,151,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <FileText style={{ width: 40, height: 40, color: "#4472C4" }} />
            </div>
            <div style={{ textAlign: "center" }}>
              <p style={{ color: "white", fontWeight: 600, fontSize: 18, marginBottom: 8 }}>PDF Ready</p>
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 14 }}>
                Open the PDF in your device's viewer or download it to your files.
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 280 }}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "14px 20px", borderRadius: 10, background: "#2B5797", color: "white", fontWeight: 600, fontSize: 15, textDecoration: "none" }}
                onClick={e => e.stopPropagation()}
              >
                <ExternalLink style={{ width: 18, height: 18 }} /> Open PDF
              </a>
              <a
                href={url}
                onClick={handleDownload}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "14px 20px", borderRadius: 10, background: "rgba(255,255,255,0.1)", color: "white", fontWeight: 600, fontSize: 15, textDecoration: "none", border: "1px solid rgba(255,255,255,0.2)" }}
              >
                <Download style={{ width: 18, height: 18 }} /> Download
              </a>
            </div>
          </div>
        ) : (
          // Desktop: iframe viewer
          <iframe
            src={previewUrlWithFragment(url)}
            style={{ width: "100%", height: "100%", border: "none", background: "white" }}
            title="Document Preview"
          />
        )}
      </div>
    </div>
  );
}

/** Add #toolbar=0 to suppress browser PDF toolbar chrome in iframe */
function previewUrlWithFragment(url: string) {
  try {
    const u = new URL(url);
    u.hash = "toolbar=0&navpanes=0";
    return u.toString();
  } catch {
    return url + "#toolbar=0&navpanes=0";
  }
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
      toast.success("PDF generated!", {
        action: { label: "View", onClick: () => setPreviewUrl(url) },
        duration: 6000,
      });
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  return (
    <>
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
                        download="polar-air-estimate.pdf"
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
      </div>

      {/* Full-screen PDF preview overlay — rendered outside the card so z-index works correctly */}
      {previewUrl && (
        <PdfPreviewOverlay url={previewUrl} onClose={() => setPreviewUrl(null)} />
      )}
    </>
  );
}

export default PdfDocumentsSection;

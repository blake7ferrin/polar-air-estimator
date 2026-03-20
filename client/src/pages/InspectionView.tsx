import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRoute, useLocation } from "wouter";
import {
  ArrowLeft, Download, Share2, Loader2, CheckCircle2, AlertTriangle,
  XCircle, Wrench, Star, User, FileText, ClipboardCopy, ExternalLink
} from "lucide-react";
import { toast } from "sonner";

import { LOGO_WHITE } from "../../../shared/logos";

const RATING_LABELS = ["", "Critical", "Poor", "Fair", "Good", "Excellent"];
const RATING_COLORS = ["", "text-red-600 bg-red-50", "text-orange-600 bg-orange-50", "text-amber-600 bg-amber-50", "text-blue-600 bg-blue-50", "text-green-600 bg-green-50"];

export default function InspectionView() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/inspection/:shareId");
  const shareId = params?.shareId || "";

  const { data: report, isLoading } = trpc.inspection.getByShareId.useQuery(
    { shareId },
    { enabled: !!shareId }
  );

  const generatePdfMut = trpc.inspection.generatePdf.useMutation();

  const handleDownloadPdf = async () => {
    if (!report) return;
    try {
      const result = await generatePdfMut.mutateAsync({ shareId });
      // Download the PDF
      const link = document.createElement("a");
      link.href = result.url;
      link.download = `Polar_Air_Inspection_${report.customerName?.replace(/\s+/g, "_") || "Report"}.pdf`;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("PDF downloaded!");
    } catch (err: any) {
      toast.error(err.message || "Failed to generate PDF");
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/inspection/${shareId}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard!");
  };

  const handleGenerateEstimate = () => {
    if (!report) return;
    // Build query params to pre-fill the estimate wizard
    const params = new URLSearchParams();
    params.set("from_inspection", "1");
    if (report.customerName) params.set("name", report.customerName);
    if (report.customerAddress) params.set("address", report.customerAddress);
    if (report.customerPhone) params.set("phone", report.customerPhone);
    if (report.customerEmail) params.set("email", report.customerEmail);
    if (report.systemBrand) params.set("brand", report.systemBrand);
    if (report.systemModel) params.set("model", report.systemModel);
    if (report.systemSerial) params.set("serial", report.systemSerial);
    if (report.systemAge) params.set("age", report.systemAge);
    if (report.systemTonnage) params.set("tonnage", report.systemTonnage);
    if (report.refrigerantType) params.set("refrigerant", report.refrigerantType);
    if (report.systemType) params.set("systemType", report.systemType);
    navigate(`/new?${params.toString()}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#E8EFF7] to-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-[#E8EFF7] to-white p-4">
        <XCircle className="h-12 w-12 text-red-400 mb-4" />
        <h2 className="text-lg font-bold text-gray-700">Report Not Found</h2>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Dashboard
        </Button>
      </div>
    );
  }

  const conditionRatings = (report.conditionRatings || {}) as Record<string, number>;
  const ratingValues = Object.values(conditionRatings).filter(v => v > 0);
  const avgRating = ratingValues.length > 0
    ? (ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length).toFixed(1)
    : "N/A";

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white px-4 py-3 flex items-center gap-3 shadow-md sticky top-0 z-50">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => navigate("/")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <img src={LOGO_WHITE} alt="Polar Air" className="h-7" />
        <h1 className="font-bold text-sm flex-1">Inspection Report</h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {/* Actions */}
        <div className="flex gap-2">
          <Button className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e]" onClick={handleDownloadPdf} disabled={generatePdfMut.isPending}>
            {generatePdfMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
            Download PDF
          </Button>
          <Button variant="outline" className="flex-1" onClick={handleShare}>
            <Share2 className="h-4 w-4 mr-2" /> Share Link
          </Button>
        </div>

        {/* Generate Estimate CTA */}
        <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white border-0">
          <CardContent className="p-4 text-center">
            <Wrench className="h-6 w-6 mx-auto mb-2 opacity-80" />
            <h3 className="font-bold text-sm mb-1">Ready to Build a Replacement Estimate?</h3>
            <p className="text-xs opacity-80 mb-3">Customer info and system data will carry over automatically</p>
            <Button className="bg-white text-[#2B5797] hover:bg-gray-100" onClick={handleGenerateEstimate}>
              <FileText className="h-4 w-4 mr-2" /> Generate Replacement Estimate
            </Button>
          </CardContent>
        </Card>

        {/* Customer Info */}
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
              <User className="h-4 w-4" /> Customer Information
            </h3>
            <div className="text-sm space-y-1">
              {report.customerName && <p><strong>{report.customerName}</strong></p>}
              {report.customerAddress && <p className="text-muted-foreground">{report.customerAddress}</p>}
              {report.customerPhone && <p className="text-muted-foreground">{report.customerPhone}</p>}
              {report.customerEmail && <p className="text-muted-foreground">{report.customerEmail}</p>}
            </div>
          </CardContent>
        </Card>

        {/* System Info */}
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
              <Wrench className="h-4 w-4" /> System Information
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {report.systemBrand && <><span className="text-muted-foreground">Brand:</span><span className="font-medium">{report.systemBrand}</span></>}
              {report.systemModel && <><span className="text-muted-foreground">Model:</span><span className="font-medium">{report.systemModel}</span></>}
              {report.systemSerial && <><span className="text-muted-foreground">Serial:</span><span className="font-medium">{report.systemSerial}</span></>}
              {report.systemAge && <><span className="text-muted-foreground">Age:</span><span className="font-medium">{report.systemAge}</span></>}
              {report.systemTonnage && <><span className="text-muted-foreground">Tonnage:</span><span className="font-medium">{report.systemTonnage} tons</span></>}
              {report.refrigerantType && <><span className="text-muted-foreground">Refrigerant:</span><span className="font-medium">{report.refrigerantType}</span></>}
              {report.systemType && <><span className="text-muted-foreground">Type:</span><span className="font-medium">{report.systemType}</span></>}
              {report.systemLocation && <><span className="text-muted-foreground">Location:</span><span className="font-medium">{report.systemLocation}</span></>}
            </div>
          </CardContent>
        </Card>

        {/* Condition Ratings */}
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
              <Star className="h-4 w-4" /> Condition Assessment
            </h3>

            {/* Overall */}
            <div className="text-center mb-4 p-3 rounded-lg bg-[#E8EFF7]">
              <span className={`text-3xl font-extrabold ${
                report.overallRating === "good" ? "text-green-600" :
                report.overallRating === "fair" ? "text-amber-600" :
                report.overallRating === "poor" ? "text-red-600" : "text-gray-400"
              }`}>{avgRating}/5</span>
              <span className={`ml-2 text-sm font-bold px-2 py-0.5 rounded ${
                report.overallRating === "good" ? "bg-green-100 text-green-700" :
                report.overallRating === "fair" ? "bg-amber-100 text-amber-700" :
                report.overallRating === "poor" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"
              }`}>{report.overallRating ? report.overallRating.charAt(0).toUpperCase() + report.overallRating.slice(1) : "Not rated"}</span>
            </div>

            {/* Individual ratings */}
            <div className="space-y-2">
              {Object.entries(conditionRatings).filter(([_, v]) => v > 0).map(([key, val]) => (
                <div key={key} className="flex items-center gap-2 text-xs">
                  <span className="flex-1 text-muted-foreground capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</span>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map(i => (
                      <div key={i} className={`w-3 h-3 rounded-full ${i <= val ? (val >= 4 ? "bg-green-500" : val >= 3 ? "bg-amber-500" : "bg-red-500") : "bg-gray-200"}`} />
                    ))}
                  </div>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${RATING_COLORS[val]}`}>
                    {RATING_LABELS[val]}
                  </span>
                </div>
              ))}
            </div>

            {report.overallNotes && (
              <div className="mt-3 p-2 bg-gray-50 rounded text-xs text-muted-foreground">
                <strong>Notes:</strong> {report.overallNotes}
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI Analysis */}
        {report.aiAnalysis && (
          <Card className="border-[#2B5797]/20">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-[#2B5797] mb-2">Professional Analysis</h3>
              <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">{report.aiAnalysis}</p>
            </CardContent>
          </Card>
        )}

        {report.aiRecommendations && (
          <Card className="border-green-200 bg-green-50/50">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-green-700 mb-2">Recommendations</h3>
              <p className="text-xs text-green-800 leading-relaxed whitespace-pre-wrap">{report.aiRecommendations}</p>
            </CardContent>
          </Card>
        )}

        {/* Date */}
        <p className="text-xs text-center text-muted-foreground">
          Report created: {new Date(report.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
        </p>

        {/* Bottom CTA */}
        <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white border-0">
          <CardContent className="p-4 text-center">
            <h3 className="font-bold text-sm mb-2">Generate Replacement Estimate</h3>
            <Button className="bg-white text-[#2B5797] hover:bg-gray-100" onClick={handleGenerateEstimate}>
              <FileText className="h-4 w-4 mr-2" /> Start Estimate
            </Button>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="bg-[#2B5797] text-white/70 text-center text-xs py-4 mt-8">
        <p>Polar Air | ROC #359982 | (480) 788-1624</p>
      </footer>
    </div>
  );
}

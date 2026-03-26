import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRoute, useLocation } from "wouter";
import { useState, useMemo } from "react";
import {
  ArrowLeft, Download, Share2, Loader2, CheckCircle2, AlertTriangle,
  XCircle, Wrench, Star, User, FileText, ClipboardCopy, ExternalLink,
  Pencil, X, Save, ShieldAlert, Eye, ChevronDown, ChevronUp,
  Hammer, TrendingUp
} from "lucide-react";
import { LARRY_AVATAR } from "../../../shared/larry";
import { toast } from "sonner";

import { LOGO_WHITE } from "../../../shared/logos";
import PdfDocumentsSection from "@/components/PdfPreviewModal";

const RATING_LABELS = ["", "Critical", "Poor", "Fair", "Good", "Excellent"];
const RATING_COLORS = ["", "text-red-600 bg-red-50", "text-orange-600 bg-orange-50", "text-amber-600 bg-amber-50", "text-blue-600 bg-blue-50", "text-green-600 bg-green-50"];

// Helper to parse enriched JSON or return null for legacy plain text
function parseEnriched(text: string | null): any | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    // Must be an object (not a string/number)
    if (typeof parsed === "object" && parsed !== null) return parsed;
    return null;
  } catch {
    return null;
  }
}

export default function InspectionView() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/inspection/:shareId");
  const shareId = params?.shareId || "";

  const { data: report, isLoading } = trpc.inspection.getByShareId.useQuery(
    { shareId },
    { enabled: !!shareId }
  );

  const utils = trpc.useUtils();
  const generatePdfMut = trpc.inspection.generatePdf.useMutation();

  const [isEditing, setIsEditing] = useState(false);
  const [editFields, setEditFields] = useState<{
    customerName: string; customerAddress: string; customerPhone: string; customerEmail: string;
    systemBrand: string; systemModel: string; systemSerial: string; systemAge: string;
    systemTonnage: string; refrigerantType: string; systemType: string; systemLocation: string;
    overallNotes: string;
  } | null>(null);

  const updateMutation = trpc.inspection.update.useMutation({
    onSuccess: () => {
      utils.inspection.getByShareId.invalidate({ shareId });
      setIsEditing(false);
      toast.success("Inspection report saved!");
    },
    onError: () => toast.error("Failed to save changes"),
  });

  // Parse enriched data
  const enrichedAnalysis = useMemo(() => report ? parseEnriched(report.aiAnalysis) : null, [report?.aiAnalysis]);
  const enrichedRecs = useMemo(() => report ? parseEnriched(report.aiRecommendations) : null, [report?.aiRecommendations]);

  const handleStartEdit = () => {
    if (!report) return;
    setEditFields({
      customerName: report.customerName || "",
      customerAddress: report.customerAddress || "",
      customerPhone: report.customerPhone || "",
      customerEmail: report.customerEmail || "",
      systemBrand: report.systemBrand || "",
      systemModel: report.systemModel || "",
      systemSerial: report.systemSerial || "",
      systemAge: report.systemAge || "",
      systemTonnage: report.systemTonnage || "",
      refrigerantType: report.refrigerantType || "",
      systemType: report.systemType || "",
      systemLocation: report.systemLocation || "",
      overallNotes: report.overallNotes || "",
    });
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!report || !editFields) return;
    updateMutation.mutate({
      shareId,
      data: editFields,
    });
  };

  const handleGeneratePdf = async () => {
    if (!report) throw new Error("No report");
    const result = await generatePdfMut.mutateAsync({ shareId });
    return { url: result.url };
  };

  const handleShare = () => {
    const url = `${window.location.origin}/inspection/${shareId}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard!");
  };

  const handleGenerateEstimate = () => {
    if (!report) return;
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

  const handleCreateRepairEstimate = () => {
    if (!report) return;
    const p = new URLSearchParams();
    p.set("from_inspection", "1");
    if (report.customerName) p.set("name", report.customerName);
    if (report.customerAddress) p.set("address", report.customerAddress);
    if (report.customerPhone) p.set("phone", report.customerPhone);
    if (report.customerEmail) p.set("email", report.customerEmail);
    // Build context from primary issues and observations for the AI repair wizard
    const issuesContext = [
      enrichedAnalysis?.primaryIssues?.map((issue: { title: string; evidence: string[] }) =>
        `${issue.title}: ${(issue.evidence || []).join("; ")}`
      ).join("\n"),
      enrichedAnalysis?.physicalObservations?.join("\n"),
      report.overallNotes,
    ].filter(Boolean).join("\n").slice(0, 600);
    if (issuesContext) p.set("context", issuesContext);
    if (report.systemBrand) p.set("brand", report.systemBrand);
    if (report.systemModel) p.set("model", report.systemModel);
    if (report.systemAge) p.set("age", report.systemAge);
    navigate(`/repair/ai?${p.toString()}`);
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

  // Get plain text versions for legacy or enriched
  const analysisText = enrichedAnalysis?.analysis || report.aiAnalysis || "";
  const recommendationsText = enrichedRecs?.recommendations || report.aiRecommendations || "";

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white px-4 py-3 flex items-center gap-3 shadow-md sticky top-0 z-50">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => navigate("/")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <img src={LOGO_WHITE} alt="Polar Air" className="h-7" />
        <h1 className="font-bold text-sm flex-1">Inspection Report</h1>
        {!isEditing ? (
          <button onClick={handleStartEdit} className="p-1.5 hover:bg-white/20 rounded">
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex gap-1">
            <button onClick={handleSaveEdit} disabled={updateMutation.isPending} className="p-1.5 hover:bg-white/20 rounded">
              {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            </button>
            <button onClick={() => setIsEditing(false)} className="p-1.5 hover:bg-white/20 rounded">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {/* Actions */}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={handleShare}>
            <Share2 className="h-4 w-4 mr-2" /> Share Link
          </Button>
        </div>

        {/* PDF Documents Section */}
        <PdfDocumentsSection
          estimateId={shareId}
          onGenerate={handleGeneratePdf}
          generateLabel="Generate Inspection PDF"
          isGenerating={generatePdfMut.isPending}
        />

        {/* Cross-link CTAs: Repair Estimate + Replacement Estimate */}
        <div className="grid grid-cols-1 gap-3">
          {/* Repair Estimate CTA */}
          <Card className="bg-gradient-to-r from-[#7c3a00] to-[#b45309] text-white border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Hammer className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-sm mb-0.5">Issues Found? Build a Repair Estimate</h3>
                  <p className="text-xs text-white/75 mb-3 leading-relaxed">
                    Inspection findings and customer info carry over to the AI repair wizard automatically.
                  </p>
                  <Button
                    className="w-full bg-white text-[#b45309] hover:bg-orange-50 font-semibold text-sm h-10"
                    onClick={handleCreateRepairEstimate}
                  >
                    <Hammer className="h-4 w-4 mr-2" />
                    Create Repair Estimate
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Replacement Estimate CTA */}
          <Card className="bg-gradient-to-r from-[#1a3a6b] to-[#2B5797] text-white border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <TrendingUp className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-sm mb-0.5">System Near End of Life? Build a Replacement Estimate</h3>
                  <p className="text-xs text-white/75 mb-3 leading-relaxed">
                    Customer info and system specs carry over — jump straight to Good/Better/Best pricing.
                  </p>
                  <Button
                    className="w-full bg-white text-[#2B5797] hover:bg-gray-100 font-semibold text-sm h-10"
                    onClick={handleGenerateEstimate}
                  >
                    <TrendingUp className="h-4 w-4 mr-2" />
                    Create Replacement Estimate
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ===== OVERALL ASSESSMENT (enriched) ===== */}
        {enrichedAnalysis?.overallAssessment && (
          <Card className="border-[#2B5797] border-2">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                <img src={LARRY_AVATAR} alt="Larry" className="w-4 h-4 rounded-full object-cover" /> Larry's Overall Assessment
              </h3>
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{enrichedAnalysis.overallAssessment}</p>
            </CardContent>
          </Card>
        )}

        {/* Customer Info */}
        <Card className={isEditing ? "border-[#2B5797] border-2" : ""}>
          <CardContent className="p-4">
            <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
              <User className="h-4 w-4" /> Customer Information
              {isEditing && <span className="ml-auto text-xs text-[#2B5797] font-medium">Editing</span>}
            </h3>
            {isEditing && editFields ? (
              <div className="space-y-2">
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Customer Name" value={editFields.customerName} onChange={e => setEditFields(f => f ? {...f, customerName: e.target.value} : f)} />
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Address" value={editFields.customerAddress} onChange={e => setEditFields(f => f ? {...f, customerAddress: e.target.value} : f)} />
                <div className="grid grid-cols-2 gap-2">
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Phone" value={editFields.customerPhone} onChange={e => setEditFields(f => f ? {...f, customerPhone: e.target.value} : f)} />
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Email" value={editFields.customerEmail} onChange={e => setEditFields(f => f ? {...f, customerEmail: e.target.value} : f)} />
                </div>
              </div>
            ) : (
              <div className="text-sm space-y-1">
                {report.customerName && <p><strong>{report.customerName}</strong></p>}
                {report.customerAddress && <p className="text-muted-foreground">{report.customerAddress}</p>}
                {report.customerPhone && <p className="text-muted-foreground">{report.customerPhone}</p>}
                {report.customerEmail && <p className="text-muted-foreground">{report.customerEmail}</p>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* System Info */}
        <Card className={isEditing ? "border-[#2B5797] border-2" : ""}>
          <CardContent className="p-4">
            <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
              <Wrench className="h-4 w-4" /> Equipment Information
              {isEditing && <span className="ml-auto text-xs text-[#2B5797] font-medium">Editing</span>}
            </h3>
            {isEditing && editFields ? (
              <div className="grid grid-cols-2 gap-2">
                <div><label className="text-xs text-muted-foreground">Brand</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemBrand} onChange={e => setEditFields(f => f ? {...f, systemBrand: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Model</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemModel} onChange={e => setEditFields(f => f ? {...f, systemModel: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Serial</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemSerial} onChange={e => setEditFields(f => f ? {...f, systemSerial: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Age</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemAge} onChange={e => setEditFields(f => f ? {...f, systemAge: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Tonnage</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemTonnage} onChange={e => setEditFields(f => f ? {...f, systemTonnage: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Refrigerant</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.refrigerantType} onChange={e => setEditFields(f => f ? {...f, refrigerantType: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Type</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemType} onChange={e => setEditFields(f => f ? {...f, systemType: e.target.value} : f)} /></div>
                <div><label className="text-xs text-muted-foreground">Location</label><input className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.systemLocation} onChange={e => setEditFields(f => f ? {...f, systemLocation: e.target.value} : f)} /></div>
                <div className="col-span-2"><label className="text-xs text-muted-foreground">Notes</label><textarea className="w-full border rounded-lg px-3 py-2 text-sm" rows={3} value={editFields.overallNotes} onChange={e => setEditFields(f => f ? {...f, overallNotes: e.target.value} : f)} /></div>
              </div>
            ) : (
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
            )}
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

        {/* ===== PHYSICAL CONDITION OBSERVATIONS (enriched) ===== */}
        {enrichedAnalysis?.physicalObservations?.length > 0 && (
          <Card>
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                <Eye className="h-4 w-4" /> Physical Condition Observations
              </h3>
              <ul className="space-y-1.5">
                {enrichedAnalysis.physicalObservations.map((obs: string, i: number) => (
                  <li key={i} className="flex gap-2 text-xs text-gray-700">
                    <span className="text-[#4472C4] font-bold mt-0.5">•</span>
                    <span className="leading-relaxed">{obs}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* ===== PRIMARY ISSUES IDENTIFIED (enriched) ===== */}
        {enrichedAnalysis?.primaryIssues?.length > 0 && (
          <Card className="border-red-200">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-red-700 mb-3 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4" /> Primary Issues Identified
              </h3>
              <div className="space-y-3">
                {enrichedAnalysis.primaryIssues.map((issue: { title: string; evidence: string[] }, i: number) => (
                  <div key={i} className="bg-red-50 rounded-lg p-3">
                    <h4 className="text-xs font-bold text-red-800 mb-1">{i + 1}. {issue.title}</h4>
                    {issue.evidence?.length > 0 && (
                      <ul className="space-y-0.5 ml-3">
                        {issue.evidence.map((ev: string, j: number) => (
                          <li key={j} className="text-[11px] text-red-700 flex gap-1.5">
                            <span className="text-red-400">–</span>
                            <span>{ev}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== PERFORMANCE ANALYSIS (enriched) ===== */}
        {enrichedAnalysis?.performanceAnalysis && (
          <Card className="border-[#2B5797]/20">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                <img src={LARRY_AVATAR} alt="Larry" className="w-4 h-4 rounded-full object-cover" /> Larry's Performance Analysis
              </h3>
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{enrichedAnalysis.performanceAnalysis}</p>
            </CardContent>
          </Card>
        )}

        {/* ===== PROFESSIONAL ANALYSIS (legacy or enriched.analysis) ===== */}
        {analysisText && (
          <Card className="border-[#2B5797]/20">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-[#2B5797] mb-2">Professional Analysis</h3>
              <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">{analysisText}</p>
            </CardContent>
          </Card>
        )}

        {/* ===== RECOMMENDATIONS (enriched with priority tiers) ===== */}
        {enrichedRecs ? (
          <Card className="border-green-200 bg-green-50/50">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-green-700 mb-2">Recommendations</h3>
              <p className="text-xs text-green-800 leading-relaxed whitespace-pre-wrap mb-3">{enrichedRecs.recommendations}</p>

              {/* Replacement Recommendation */}
              {enrichedRecs.replacementRecommended && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-3">
                  <h4 className="text-xs font-bold text-amber-800 mb-1 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" /> System Replacement Recommended
                  </h4>
                  {enrichedRecs.replacementReasons?.length > 0 && (
                    <ul className="space-y-0.5 mb-2">
                      {enrichedRecs.replacementReasons.map((reason: string, i: number) => (
                        <li key={i} className="text-[11px] text-amber-700 flex gap-1.5">
                          <span className="text-amber-500 font-bold">•</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {enrichedRecs.replacementSummary && (
                    <p className="text-[11px] text-amber-800 leading-relaxed">{enrichedRecs.replacementSummary}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ) : recommendationsText ? (
          <Card className="border-green-200 bg-green-50/50">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold text-green-700 mb-2">Recommendations</h3>
              <p className="text-xs text-green-800 leading-relaxed whitespace-pre-wrap">{recommendationsText}</p>
            </CardContent>
          </Card>
        ) : null}

        {/* Date */}
        <p className="text-xs text-center text-muted-foreground">
          Report created: {new Date(report.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
        </p>


      </main>

      {/* Footer */}
      <footer className="bg-[#2B5797] text-white/70 text-center text-xs py-4 mt-8">
        <p>Polar Air | ROC #359982 | (480) 788-1624</p>
      </footer>
    </div>
  );
}

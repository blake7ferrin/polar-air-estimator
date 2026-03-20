import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { toast } from "sonner";
import { useState } from "react";
import {
  ArrowLeft, Loader2, Share2, FileText, Copy, ExternalLink,
  Leaf, CreditCard, User, Wrench, BarChart3, DollarSign, Check
} from "lucide-react";
import { calculateMonthlyPayment, type EstimateOption } from "../../../shared/pricing";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

export default function EstimateView() {
  const { shareId } = useParams<{ shareId: string }>();
  const [, navigate] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const { data: estimate, isLoading } = trpc.estimates.getByShareId.useQuery(
    { shareId: shareId || "" },
    { enabled: !!shareId }
  );

  const generatePdfMutation = trpc.estimates.generatePdf.useMutation();

  const handleGeneratePdf = async () => {
    if (!shareId) return;
    setGeneratingPdf(true);
    try {
      const result = await generatePdfMutation.mutateAsync({ shareId });
      window.open(result.url, "_blank");
      toast.success("Estimate PDF generated!");
    } catch {
      toast.error("Failed to generate PDF");
    }
    setGeneratingPdf(false);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/e/${shareId}`;
    navigator.clipboard.writeText(url);
    toast.success("Customer link copied to clipboard!");
  };

  const handleShareLink = () => {
    const url = `${window.location.origin}/e/${shareId}`;
    if (navigator.share) {
      navigator.share({
        title: `HVAC Estimate - ${estimate?.customerName || "Polar Air"}`,
        text: "View your HVAC system estimate from Polar Air",
        url,
      }).catch(() => {});
    } else {
      handleCopyLink();
    }
  };

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!estimate) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <h2 className="text-lg font-bold mb-2">Estimate Not Found</h2>
        <p className="text-muted-foreground text-sm mb-4">This estimate may have been deleted or the link is invalid.</p>
        <Button onClick={() => navigate("/")} variant="outline">Go Home</Button>
      </div>
    );
  }

  const selectedOpt = estimate.selectedOption || "better";
  const optionData = (selectedOpt === "good" ? estimate.goodOption : selectedOpt === "best" ? estimate.bestOption : estimate.betterOption) as EstimateOption | null;
  const allOptions = [
    estimate.goodOption ? { ...(estimate.goodOption as EstimateOption), label: "Good" } : null,
    estimate.betterOption ? { ...(estimate.betterOption as EstimateOption), label: "Better" } : null,
    estimate.bestOption ? { ...(estimate.bestOption as EstimateOption), label: "Best" } : null,
  ].filter(Boolean) as (EstimateOption & { label: string })[];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1 hover:bg-white/10 rounded">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_URL} alt="Polar Air" className="h-7 w-auto brightness-0 invert" />
          <span className="font-semibold text-sm flex-1">Estimate Details</span>
        </div>
      </header>

      <main className="container py-4 flex-1 space-y-4">
        {/* Customer Info */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <User className="h-4 w-4 text-[#2B5797]" />
              <h3 className="font-semibold text-sm text-[#2B5797]">Customer</h3>
            </div>
            <h2 className="text-lg font-bold">{estimate.customerName || "Unnamed Customer"}</h2>
            {estimate.customerAddress && <p className="text-sm text-muted-foreground">{estimate.customerAddress}</p>}
            <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
              {estimate.customerPhone && <span>{estimate.customerPhone}</span>}
              {estimate.customerEmail && <span>{estimate.customerEmail}</span>}
            </div>
          </CardContent>
        </Card>

        {/* Existing System */}
        {estimate.existingBrand && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Wrench className="h-4 w-4 text-[#2B5797]" />
                <h3 className="font-semibold text-sm text-[#2B5797]">Existing System</h3>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Brand:</span> {estimate.existingBrand}</div>
                <div><span className="text-muted-foreground">Model:</span> {estimate.existingModel || "N/A"}</div>
                <div><span className="text-muted-foreground">Tonnage:</span> {estimate.existingTonnage || "N/A"}</div>
                <div><span className="text-muted-foreground">Refrigerant:</span> {estimate.existingRefrigerant || "N/A"}</div>
                <div><span className="text-muted-foreground">Age:</span> {estimate.existingAge || "N/A"}</div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pricing Options */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-[#2B5797]" />
            <h3 className="font-semibold text-sm text-[#2B5797]">Pricing Options</h3>
          </div>
          <div className="grid gap-3">
            {allOptions.map((opt) => {
              const isSelected = (opt.tierClass === "entry" && selectedOpt === "good") ||
                                 (opt.tierClass === "mid" && selectedOpt === "better") ||
                                 (opt.tierClass === "premium" && selectedOpt === "best");
              const monthlyPayment = calculateMonthlyPayment(opt.pricing.customerPrice);
              return (
                <Card key={opt.tierClass} className={`${isSelected ? "border-[#2B5797] border-2 shadow-md" : ""}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          opt.label === "Good" ? "bg-gray-100 text-gray-700" :
                          opt.label === "Better" ? "bg-[#E8EFF7] text-[#2B5797]" :
                          "bg-amber-50 text-amber-700"
                        }`}>{opt.label}{isSelected ? " ✓" : ""}</span>
                        <p className="text-sm font-semibold mt-1">{opt.equipment.seer2} SEER2 &middot; {opt.equipment.staging}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-extrabold text-[#2B5797]">${opt.pricing.customerPrice.toLocaleString()}</div>
                        <div className="text-xs text-[#4472C4]">${monthlyPayment.toFixed(0)}/mo</div>
                      </div>
                    </div>
                    {opt.is25cEligible && (
                      <div className="flex items-center gap-1.5 text-xs text-green-700 bg-green-50 rounded px-2 py-1 mt-2">
                        <Leaf className="h-3 w-3" />
                        Up to $2,000 Federal Tax Credit (25C)
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Button
            className="bg-[#2B5797] hover:bg-[#1e3f6e] gap-2 h-12"
            onClick={handleGeneratePdf}
            disabled={generatingPdf}
          >
            {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            PDF
          </Button>
          <Button
            variant="outline"
            className="gap-2 h-12 border-[#2B5797] text-[#2B5797]"
            onClick={handleShareLink}
          >
            <Share2 className="h-4 w-4" />
            Share
          </Button>
        </div>

        <Button
          variant="outline"
          className="w-full gap-2"
          onClick={handleCopyLink}
        >
          <Copy className="h-4 w-4" />
          Copy Customer Link
        </Button>

        {/* Financing CTA */}
        <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white">
          <CardContent className="p-4 flex items-center gap-3">
            <CreditCard className="h-8 w-8 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="font-semibold text-sm">Explore Financing Options</h3>
              <p className="text-xs text-blue-100">Help your customer find the right payment plan.</p>
            </div>
            <Button variant="outline" size="sm" className="border-white text-white hover:bg-white/20 bg-transparent" onClick={() => toast.info("Financing link coming soon!")}>
              <ExternalLink className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { toast } from "sonner";
import { useState } from "react";
import {
  ArrowLeft, Loader2, Share2, FileText, Copy, ExternalLink,
  Leaf, CreditCard, User, Wrench, BarChart3, Check, Shield
} from "lucide-react";
import { calculateMonthlyPayment, type EstimateOption } from "../../../shared/pricing";
import { getEquipmentDescription } from "../../../shared/equipmentDescriptions";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

export default function EstimateView() {
  const { shareId } = useParams<{ shareId: string }>();
  const [, navigate] = useLocation();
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

  if (isLoading) {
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
  const allOptions = [
    estimate.goodOption ? { ...(estimate.goodOption as EstimateOption), label: "Good", badge: "GOOD", letter: "A" } : null,
    estimate.betterOption ? { ...(estimate.betterOption as EstimateOption), label: "Better", badge: "BETTER", letter: "B" } : null,
    estimate.bestOption ? { ...(estimate.bestOption as EstimateOption), label: "Best", badge: "BEST", letter: "C" } : null,
  ].filter(Boolean) as (EstimateOption & { label: string; badge: string; letter: string })[];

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

      <main className="container py-4 flex-1 space-y-4 max-w-2xl">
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

        {/* Actions - top */}
        <div className="grid grid-cols-2 gap-3">
          <Button
            className="bg-[#2B5797] hover:bg-[#1e3f6e] gap-2 h-12"
            onClick={handleGeneratePdf}
            disabled={generatingPdf}
          >
            {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Download PDF
          </Button>
          <Button
            variant="outline"
            className="gap-2 h-12 border-[#2B5797] text-[#2B5797]"
            onClick={handleShareLink}
          >
            <Share2 className="h-4 w-4" />
            Share with Customer
          </Button>
        </div>

        <Button variant="outline" className="w-full gap-2" onClick={handleCopyLink}>
          <Copy className="h-4 w-4" />
          Copy Customer Link
        </Button>

        {/* System Options */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-[#2B5797]" />
            <h3 className="font-semibold text-[#2B5797]">System Options</h3>
          </div>
        </div>

        {allOptions.map((opt) => {
          const desc = getEquipmentDescription(opt.equipment, opt.tierClass);
          const monthlyPayment = calculateMonthlyPayment(opt.pricing.customerPrice);
          const equip = opt.equipment;
          const isSelected = (opt.tierClass === "entry" && selectedOpt === "good") ||
                             (opt.tierClass === "mid" && selectedOpt === "better") ||
                             (opt.tierClass === "premium" && selectedOpt === "best");
          const isPopular = opt.label === "Better";

          return (
            <Card key={opt.tierClass} className={`overflow-hidden ${isSelected ? "border-[#2B5797] border-2 shadow-md" : ""}`}>
              {/* Option Header */}
              <div className={`px-4 py-3 flex items-center gap-2 ${isPopular ? "bg-[#2B5797]/5" : "bg-gray-50"} border-b`}>
                <h3 className="font-bold text-sm flex-1">Option {opt.letter}: {desc.headline}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  opt.badge === "GOOD" ? "bg-gray-200 text-gray-700" :
                  opt.badge === "BETTER" ? "bg-[#E8EFF7] text-[#2B5797]" :
                  "bg-amber-100 text-amber-700"
                }`}>{opt.badge}</span>
                {isPopular && <span className="text-[9px] font-bold bg-[#2B5797] text-white px-2 py-0.5 rounded">REC</span>}
              </div>

              <CardContent className="p-4 space-y-3">
                <p className="text-sm text-muted-foreground leading-relaxed">{desc.comfortBenefits}</p>

                {opt.is25cEligible && (
                  <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-2.5 text-xs">
                    <Leaf className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="font-semibold text-green-700">Qualifies for up to $2,000 Federal Tax Credit (25C)</span>
                  </div>
                )}

                {/* Component Detail Table */}
                <div className="border rounded-lg overflow-hidden text-sm">
                  <div className="bg-[#4472C4] text-white px-3 py-2 text-xs font-semibold flex">
                    <span className="w-28 flex-shrink-0">COMPONENT</span>
                    <span>DETAILS</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    <DetailRow label="System Type" value={equip.systemType} />
                    {equip.condenserModel && <DetailRow label="Outdoor Unit" value={equip.condenserModel} />}
                    {equip.airHandler && <DetailRow label="Indoor Unit" value={equip.airHandler} />}
                    {equip.evapCoil && <DetailRow label="Evap Coil" value={equip.evapCoil} />}
                    {equip.furnaceModel && <DetailRow label="Furnace" value={equip.furnaceModel} />}
                    <DetailRow label="Capacity" value={`${(equip.tonnage * 12000).toLocaleString()} BTU`} />
                    <DetailRow label="Efficiency" value={`${equip.seer2} SEER2${equip.eer2 ? ` | ${equip.eer2} EER2` : ""}${equip.hspf2 ? ` | ${equip.hspf2} HSPF2` : ""}`} bold />
                    <DetailRow label="Operation" value={equip.staging} />
                  </div>
                </div>

                {/* Price */}
                <div className="bg-[#E8EFF7] rounded-xl p-4 text-center">
                  <div className="text-3xl font-extrabold text-[#2B5797]">
                    ${opt.pricing.customerPrice.toLocaleString()}
                  </div>
                  <div className="text-sm text-[#4472C4] font-medium mt-1">
                    As low as ${monthlyPayment.toFixed(0)}/mo
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">12-year financing at 9.9% APR</div>
                </div>

                {/* Selling points */}
                <div className="space-y-1">
                  {desc.sellingPoints.slice(0, 4).map((point, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-xs">
                      <Check className="h-3 w-3 text-green-600 flex-shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{point}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}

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

function DetailRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex px-3 py-2">
      <span className="w-28 flex-shrink-0 text-muted-foreground font-medium text-xs">{label}</span>
      <span className={`text-xs ${bold ? "font-bold text-[#2B5797]" : ""}`}>{value}</span>
    </div>
  );
}

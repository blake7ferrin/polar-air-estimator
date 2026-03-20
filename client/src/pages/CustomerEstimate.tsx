import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useParams } from "wouter";
import { Loader2, Leaf, CreditCard, Phone, Shield, Award, Star } from "lucide-react";
import { calculateMonthlyPayment, type EstimateOption } from "../../../shared/pricing";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

export default function CustomerEstimate() {
  const { shareId } = useParams<{ shareId: string }>();

  const { data: estimate, isLoading } = trpc.estimates.getByShareId.useQuery(
    { shareId: shareId || "" },
    { enabled: !!shareId }
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8EFF7]">
        <Loader2 className="h-8 w-8 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  if (!estimate) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#E8EFF7]">
        <img src={LOGO_URL} alt="Polar Air" className="h-16 mb-6" />
        <h2 className="text-xl font-bold text-[#2B5797] mb-2">Estimate Not Found</h2>
        <p className="text-muted-foreground text-sm text-center">This estimate may have expired or the link is invalid. Please contact Polar Air for assistance.</p>
        <a href="tel:4807881624" className="mt-4 text-[#2B5797] font-semibold">(480) 788-1624</a>
      </div>
    );
  }

  const allOptions = [
    estimate.goodOption ? { ...(estimate.goodOption as EstimateOption), label: "Good" } : null,
    estimate.betterOption ? { ...(estimate.betterOption as EstimateOption), label: "Better" } : null,
    estimate.bestOption ? { ...(estimate.bestOption as EstimateOption), label: "Best" } : null,
  ].filter(Boolean) as (EstimateOption & { label: string })[];

  const selectedOpt = estimate.selectedOption || "better";

  return (
    <div className="min-h-screen bg-[#E8EFF7]">
      {/* Header */}
      <div className="bg-gradient-to-br from-[#2B5797] to-[#4472C4] text-white">
        <div className="max-w-lg mx-auto px-4 py-8 text-center">
          <img src={LOGO_URL} alt="Polar Air" className="h-14 mx-auto mb-4 brightness-0 invert" />
          <h1 className="text-2xl font-extrabold tracking-tight mb-1">Your HVAC Estimate</h1>
          <p className="text-blue-100 text-sm">
            Prepared for {estimate.customerName || "Valued Customer"}
          </p>
          <p className="text-blue-200 text-xs mt-1">
            {new Date(estimate.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 -mt-4 pb-8 space-y-4">
        {/* Existing System Info */}
        {estimate.existingBrand && (
          <Card>
            <CardContent className="p-4">
              <h3 className="text-sm font-semibold text-[#2B5797] mb-2">Your Current System</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Brand:</span> {estimate.existingBrand}</div>
                {estimate.existingTonnage && <div><span className="text-muted-foreground">Size:</span> {estimate.existingTonnage} Ton</div>}
                {estimate.existingRefrigerant && <div><span className="text-muted-foreground">Refrigerant:</span> {estimate.existingRefrigerant}</div>}
                {estimate.existingAge && <div><span className="text-muted-foreground">Age:</span> {estimate.existingAge}</div>}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pricing Options */}
        <h2 className="text-lg font-bold text-[#2B5797] pt-2">Your Options</h2>

        {allOptions.map((opt) => {
          const isRecommended = (opt.tierClass === "entry" && selectedOpt === "good") ||
                               (opt.tierClass === "mid" && selectedOpt === "better") ||
                               (opt.tierClass === "premium" && selectedOpt === "best");
          const isPremium = opt.label === "Best";
          const isPopular = opt.label === "Better";
          const monthlyPayment = calculateMonthlyPayment(opt.pricing.customerPrice);

          return (
            <Card key={opt.tierClass} className={`relative overflow-hidden ${
              isPopular ? "border-[#2B5797] border-2 shadow-lg" : ""
            }`}>
              {isPopular && (
                <div className="bg-[#2B5797] text-white text-xs font-semibold text-center py-1 flex items-center justify-center gap-1">
                  <Star className="h-3 w-3" /> MOST POPULAR
                </div>
              )}
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-lg font-bold text-foreground">{opt.label}</h3>
                    <p className="text-sm text-muted-foreground">{opt.equipment.seer2} SEER2 &middot; {opt.equipment.staging}</p>
                  </div>
                  {isRecommended && (
                    <span className="text-xs font-semibold bg-[#E8EFF7] text-[#2B5797] px-2 py-1 rounded-full">
                      Recommended
                    </span>
                  )}
                </div>

                <div className="bg-[#E8EFF7] rounded-xl p-4 text-center mb-3">
                  <div className="text-3xl font-extrabold text-[#2B5797]">
                    ${opt.pricing.customerPrice.toLocaleString()}
                  </div>
                  <div className="text-sm text-[#4472C4] font-medium mt-1">
                    As low as ${monthlyPayment.toFixed(0)}/mo
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    12-year financing available
                  </div>
                </div>

                {opt.is25cEligible && (
                  <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
                    <Leaf className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-green-700">Qualifies for up to $2,000 Federal Tax Credit</p>
                      <p className="text-xs text-green-600">25C Energy Efficiency Tax Credit</p>
                    </div>
                  </div>
                )}

                <div className="text-xs text-muted-foreground space-y-1">
                  <p>&#10003; Professional installation by licensed technicians</p>
                  <p>&#10003; All materials included</p>
                  <p>&#10003; Manufacturer warranty</p>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Financing CTA */}
        <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white overflow-hidden">
          <CardContent className="p-5 text-center">
            <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-90" />
            <h3 className="text-lg font-bold mb-1">Flexible Financing Available</h3>
            <p className="text-sm text-blue-100 mb-4">
              Make your new HVAC system affordable with convenient monthly payments.
            </p>
            <Button className="bg-white text-[#2B5797] hover:bg-blue-50 font-semibold" onClick={() => {}}>
              Explore Financing Options
            </Button>
          </CardContent>
        </Card>

        {/* Trust Signals */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: <Shield className="h-6 w-6" />, label: "Licensed & Insured" },
            { icon: <Award className="h-6 w-6" />, label: "ROC# 359982" },
            { icon: <Star className="h-6 w-6" />, label: "5-Star Rated" },
          ].map((t) => (
            <Card key={t.label}>
              <CardContent className="p-3 text-center">
                <div className="text-[#2B5797] flex justify-center mb-1">{t.icon}</div>
                <p className="text-xs font-medium text-muted-foreground">{t.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Contact */}
        <Card>
          <CardContent className="p-4 text-center">
            <h3 className="font-semibold text-foreground mb-2">Ready to Get Started?</h3>
            <p className="text-sm text-muted-foreground mb-3">
              Contact us to schedule your installation or ask any questions.
            </p>
            <a href="tel:4807881624">
              <Button className="bg-[#2B5797] hover:bg-[#1e3f6e] gap-2 w-full">
                <Phone className="h-4 w-4" />
                Call (480) 788-1624
              </Button>
            </a>
          </CardContent>
        </Card>

        {/* Terms */}
        <div className="text-xs text-muted-foreground text-center space-y-1 pt-4">
          <p>This estimate is valid for 30 days. Pricing subject to site conditions.</p>
          <p>Polar Air LLC &middot; ROC# 359982 &middot; Licensed, Bonded & Insured</p>
        </div>
      </div>
    </div>
  );
}
